const { Op } = require('sequelize');
const {
    sequelize,
    StockMutation,
    StockMutationItem,
    StockBatch,
    Stapel,
    WarehouseZone,
    WarehouseUnit,
    WarehouseComplex,
    Commodity,
    PackagingType,
    User
} = require('../models');

const ALLOWED_MUTATION_TYPES = ['STAPEL_TO_STAPEL', 'ZONE_TRANSFER', 'FUMIGATION_MOVE', 'QC_MOVE'];
const ALLOWED_STATUSES = ['DRAFT', 'POSTED', 'CANCELLED'];
const ALLOWED_APPROVAL_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'];
const ALLOWED_SORT_FIELDS = [
    'doc_number',
    'mutation_type',
    'mutation_date',
    'processed_at',
    'approved_at',
    'posted_at',
    'status',
    'approval_status',
    'created_at',
    'updated_at'
];

const createError = (message, statusCode = 400) => {
    const err = new Error(message);
    err.statusCode = statusCode;
    return err;
};

const parseDateOnly = (value, fieldLabel, allowNull = false) => {
    if (value === undefined || value === null || value === '') {
        if (allowNull) return null;
        throw createError(`${fieldLabel} wajib diisi.`, 400);
    }
    const str = String(value).trim().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) {
        throw createError(`Format ${fieldLabel} harus YYYY-MM-DD.`, 400);
    }
    const parsed = new Date(`${str}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime())) {
        throw createError(`Nilai ${fieldLabel} tidak valid.`, 400);
    }
    return str;
};

const parseDateTime = (value, fieldLabel, allowNull = false) => {
    if (value === undefined || value === null || value === '') {
        if (allowNull) return null;
        throw createError(`${fieldLabel} wajib diisi.`, 400);
    }
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
        throw createError(`Format ${fieldLabel} tidak valid.`, 400);
    }
    return parsed;
};

const parsePositiveInt = (value, fieldLabel) => {
    if (value === undefined || value === null || value === '') {
        throw createError(`${fieldLabel} wajib diisi.`, 400);
    }
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed <= 0) {
        throw createError(`Nilai ${fieldLabel} harus berupa bilangan bulat > 0.`, 400);
    }
    return parsed;
};

const parsePositiveDecimal = (value, fieldLabel) => {
    if (value === undefined || value === null || value === '') {
        throw createError(`${fieldLabel} wajib diisi.`, 400);
    }
    const parsed = Number(value);
    if (Number.isNaN(parsed) || parsed <= 0) {
        throw createError(`Nilai ${fieldLabel} harus berupa angka > 0.`, 400);
    }
    return parsed;
};

const toPublicDocUrl = (file) => {
    if (!file || !file.path) return null;
    const normalized = String(file.path).replace(/\\/g, '/');
    const idx = normalized.indexOf('/public/uploads/');
    if (idx !== -1) {
        return normalized.slice(idx + '/public'.length);
    }
    const uIdx = normalized.indexOf('/uploads/');
    if (uIdx !== -1) {
        return normalized.slice(uIdx);
    }
    return `/uploads/stock-mutations/${file.filename}`;
};

const computeStapelStatus = (stapel, nextKg, nextBags) => {
    if (stapel.status === 'LOCKED' || stapel.status === 'FUMIGATION') {
        return stapel.status;
    }
    if (nextKg <= 0 && nextBags <= 0) {
        return 'EMPTY';
    }
    const maxKg = Number(stapel.max_capacity_kg || 0);
    const maxBags = stapel.max_capacity_bags !== null && stapel.max_capacity_bags !== undefined
        ? Number(stapel.max_capacity_bags)
        : null;

    if ((maxKg > 0 && nextKg >= maxKg) || (maxBags !== null && maxBags > 0 && nextBags >= maxBags)) {
        return 'FULL';
    }
    return 'PARTIAL';
};

const generateMutationDocNumber = () => {
    const now = new Date();
    const ym = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}`;
    const rand = String(Math.floor(1000 + Math.random() * 9000));
    return `MUT/PP-BULOG/${ym}/${rand}`;
};

const validateHeaderForeignKeys = async ({
    complex_id,
    warehouse_unit_id,
    processed_by
}, transaction = null) => {
    const opts = transaction ? { transaction } : {};

    const complex = await WarehouseComplex.findByPk(complex_id, opts);
    if (!complex) throw createError('Kompleks pergudangan (complex_id) tidak ditemukan.', 400);

    const unit = await WarehouseUnit.findByPk(warehouse_unit_id, opts);
    if (!unit) throw createError('Unit gudang (warehouse_unit_id) tidak ditemukan.', 400);

    if (unit.complex_id !== complex.id) {
        throw createError('Unit gudang tidak termasuk dalam kompleks yang dipilih.', 400);
    }

    const processor = await User.findByPk(processed_by, opts);
    if (!processor) throw createError('Petugas pemroses (processed_by) tidak ditemukan.', 400);
};

const normalizeAndValidateItems = async (items, warehouseUnitId, transaction = null) => {
    if (!Array.isArray(items) || items.length === 0) {
        throw createError('Minimal harus ada 1 item barang (items) pada transaksi Mutasi Stok.', 400);
    }

    const opts = transaction ? { transaction } : {};
    const normalized = [];

    for (let i = 0; i < items.length; i += 1) {
        const raw = items[i] || {};
        const rowNum = i + 1;

        if (!raw.source_batch_id) throw createError(`Item ke-${rowNum}: batch asal (source_batch_id) wajib diisi.`, 400);
        if (!raw.source_stapel_id) throw createError(`Item ke-${rowNum}: stapel asal (source_stapel_id) wajib diisi.`, 400);
        if (!raw.target_stapel_id) throw createError(`Item ke-${rowNum}: stapel tujuan (target_stapel_id) wajib diisi.`, 400);
        if (!raw.commodity_id) throw createError(`Item ke-${rowNum}: komoditi (commodity_id) wajib diisi.`, 400);
        if (!raw.packaging_type_id) throw createError(`Item ke-${rowNum}: jenis kemasan (packaging_type_id) wajib diisi.`, 400);

        if (raw.source_stapel_id === raw.target_stapel_id) {
            throw createError(`Item ke-${rowNum}: stapel asal dan stapel tujuan tidak boleh sama.`, 400);
        }

        const [sourceBatch, sourceStapel, targetStapel, commodity, packagingType] = await Promise.all([
            StockBatch.findByPk(raw.source_batch_id, opts),
            Stapel.findByPk(raw.source_stapel_id, {
                ...opts,
                include: [{ model: WarehouseZone, as: 'zone', attributes: ['id', 'warehouse_unit_id'] }]
            }),
            Stapel.findByPk(raw.target_stapel_id, {
                ...opts,
                include: [{ model: WarehouseZone, as: 'zone', attributes: ['id', 'warehouse_unit_id'] }]
            }),
            Commodity.findByPk(raw.commodity_id, opts),
            PackagingType.findByPk(raw.packaging_type_id, opts)
        ]);

        if (!sourceBatch) throw createError(`Item ke-${rowNum}: batch stok asal (source_batch_id) tidak ditemukan.`, 400);
        if (!sourceStapel) throw createError(`Item ke-${rowNum}: stapel asal (source_stapel_id) tidak ditemukan.`, 400);
        if (!targetStapel) throw createError(`Item ke-${rowNum}: stapel tujuan (target_stapel_id) tidak ditemukan.`, 400);
        if (!commodity) throw createError(`Item ke-${rowNum}: komoditi (commodity_id) tidak ditemukan.`, 400);
        if (!packagingType) throw createError(`Item ke-${rowNum}: jenis kemasan (packaging_type_id) tidak ditemukan.`, 400);

        if (sourceBatch.stapel_id !== raw.source_stapel_id) {
            throw createError(`Item ke-${rowNum}: batch asal tidak berada pada stapel asal yang dipilih.`, 400);
        }

        if (sourceBatch.commodity_id !== raw.commodity_id || sourceBatch.packaging_type_id !== raw.packaging_type_id) {
            throw createError(`Item ke-${rowNum}: komoditi atau jenis kemasan tidak sesuai dengan batch asal.`, 400);
        }

        if (
            sourceStapel.zone?.warehouse_unit_id !== warehouseUnitId ||
            targetStapel.zone?.warehouse_unit_id !== warehouseUnitId
        ) {
            throw createError(`Item ke-${rowNum}: stapel asal dan tujuan harus berada di dalam unit gudang yang dipilih.`, 400);
        }

        const qtyBags = parsePositiveInt(raw.qty_bags, `Item ke-${rowNum}: jumlah kemasan (qty_bags)`);
        const netWeightKg = parsePositiveDecimal(raw.net_weight_kg, `Item ke-${rowNum}: berat bersih (net_weight_kg)`);

        if (Number(sourceBatch.qty_bags) < qtyBags || Number(sourceBatch.qty_kg) < netWeightKg) {
            throw createError(
                `Item ke-${rowNum}: stok batch "${sourceBatch.batch_code}" tidak mencukupi (tersedia ${sourceBatch.qty_kg} kg / ${sourceBatch.qty_bags} kemasan).`,
                400
            );
        }

        const targetBatchCode = raw.target_batch_code && String(raw.target_batch_code).trim() !== ''
            ? String(raw.target_batch_code).trim().toUpperCase()
            : sourceBatch.batch_code;

        normalized.push({
            source_batch_id: raw.source_batch_id,
            source_stapel_id: raw.source_stapel_id,
            target_stapel_id: raw.target_stapel_id,
            commodity_id: raw.commodity_id,
            packaging_type_id: raw.packaging_type_id,
            target_batch_code: targetBatchCode,
            qty_bags: qtyBags,
            net_weight_kg: netWeightKg,
            remarks: raw.remarks !== undefined && raw.remarks !== null && String(raw.remarks).trim() !== ''
                ? String(raw.remarks).trim()
                : null
        });
    }

    return normalized;
};

const getMutationIncludeOptions = ({
    sourceStapelId = null,
    targetStapelId = null,
    stapelId = null,
    sourceBatchId = null,
    commodityId = null
} = {}) => {
    const itemInclude = {
        model: StockMutationItem,
        as: 'items',
        include: [
            {
                model: StockBatch,
                as: 'sourceBatch',
                attributes: ['id', 'batch_code', 'received_date', 'expired_date', 'qty_bags', 'qty_kg', 'status']
            },
            {
                model: Stapel,
                as: 'sourceStapel',
                attributes: ['id', 'code', 'name', 'zone_id', 'status', 'current_stock_kg', 'current_stock_bags']
            },
            {
                model: Stapel,
                as: 'targetStapel',
                attributes: ['id', 'code', 'name', 'zone_id', 'status', 'current_stock_kg', 'current_stock_bags']
            },
            {
                model: Commodity,
                as: 'commodity',
                attributes: ['id', 'code', 'name', 'category', 'base_unit']
            },
            {
                model: PackagingType,
                as: 'packagingType',
                attributes: ['id', 'code', 'name', 'weight_kg']
            }
        ]
    };

    const itemWhere = {};
    if (sourceStapelId) itemWhere.source_stapel_id = sourceStapelId;
    if (targetStapelId) itemWhere.target_stapel_id = targetStapelId;
    if (sourceBatchId) itemWhere.source_batch_id = sourceBatchId;
    if (commodityId) itemWhere.commodity_id = commodityId;

    if (stapelId) {
        itemWhere[Op.or] = [
            { source_stapel_id: stapelId },
            { target_stapel_id: stapelId }
        ];
    }

    if (Object.keys(itemWhere).length > 0 || itemWhere[Op.or]) {
        itemInclude.where = itemWhere;
        itemInclude.required = true;
    }

    return [
        {
            model: WarehouseComplex,
            as: 'complex',
            attributes: ['id', 'code', 'name', 'status']
        },
        {
            model: WarehouseUnit,
            as: 'warehouseUnit',
            attributes: ['id', 'code', 'name', 'complex_id', 'max_capacity_kg', 'current_stock_kg', 'status']
        },
        {
            model: User,
            as: 'processor',
            attributes: ['id', 'name', 'username', 'email', 'role']
        },
        {
            model: User,
            as: 'approver',
            attributes: ['id', 'name', 'username', 'email', 'role']
        },
        {
            model: User,
            as: 'docUploader',
            attributes: ['id', 'name', 'username', 'email', 'role']
        },
        {
            model: User,
            as: 'poster',
            attributes: ['id', 'name', 'username', 'email', 'role']
        },
        itemInclude
    ];
};

const executeStockMutationPosting = async (mutation, actorId, transaction) => {
    const items = await StockMutationItem.findAll({
        where: { stock_mutation_id: mutation.id },
        transaction
    });

    if (!items || items.length === 0) {
        throw createError('Dokumen mutasi tidak memiliki item barang untuk diposting.', 400);
    }

    for (const item of items) {
        const moveBags = Number(item.qty_bags);
        const moveKg = Number(item.net_weight_kg);

        const sourceBatch = await StockBatch.findByPk(item.source_batch_id, {
            transaction,
            lock: transaction.LOCK.UPDATE
        });
        if (!sourceBatch) {
            throw createError(`Batch stok asal pada item "${item.id}" tidak ditemukan.`, 400);
        }

        if (sourceBatch.status === 'LOCKED') {
            throw createError(`Batch stok asal "${sourceBatch.batch_code}" sedang dikunci (LOCKED).`, 400);
        }

        const curSrcBatchKg = Number(sourceBatch.qty_kg || 0);
        const curSrcBatchBags = Number(sourceBatch.qty_bags || 0);
        if (curSrcBatchKg < moveKg || curSrcBatchBags < moveBags) {
            throw createError(
                `Stok batch asal "${sourceBatch.batch_code}" tidak mencukupi untuk mutasi (tersedia ${curSrcBatchKg} kg / ${curSrcBatchBags} kemasan).`,
                400
            );
        }

        const [sourceStapel, targetStapel] = await Promise.all([
            Stapel.findByPk(item.source_stapel_id, { transaction, lock: transaction.LOCK.UPDATE }),
            Stapel.findByPk(item.target_stapel_id, { transaction, lock: transaction.LOCK.UPDATE })
        ]);

        if (!sourceStapel || !targetStapel) {
            throw createError('Stapel asal atau stapel tujuan tidak ditemukan saat posting mutasi.', 400);
        }

        if (sourceStapel.status === 'LOCKED') {
            throw createError(`Stapel asal "${sourceStapel.code}" sedang dikunci (LOCKED).`, 400);
        }
        if (targetStapel.status === 'LOCKED') {
            throw createError(`Stapel tujuan "${targetStapel.code}" sedang dikunci (LOCKED).`, 400);
        }

        const curSrcStapelKg = Number(sourceStapel.current_stock_kg || 0);
        const curSrcStapelBags = Number(sourceStapel.current_stock_bags || 0);
        if (curSrcStapelKg < moveKg || curSrcStapelBags < moveBags) {
            throw createError(`Stok stapel asal "${sourceStapel.code}" tidak mencukupi.`, 400);
        }

        // 1. Kurangi batch stok asal
        const nextSrcBatchKg = Number((curSrcBatchKg - moveKg).toFixed(2));
        const nextSrcBatchBags = curSrcBatchBags - moveBags;
        await sourceBatch.update(
            {
                qty_kg: nextSrcBatchKg,
                qty_bags: nextSrcBatchBags,
                status: nextSrcBatchKg <= 0 && nextSrcBatchBags <= 0 ? 'DEPLETED' : sourceBatch.status
            },
            { transaction, auditCtx: { actorId } }
        );

        // 2. Tambah atau buat batch stok di stapel tujuan
        const targetCode = (item.target_batch_code || sourceBatch.batch_code).trim().toUpperCase();
        let targetBatch = await StockBatch.findOne({
            where: {
                batch_code: targetCode,
                stapel_id: item.target_stapel_id,
                commodity_id: item.commodity_id,
                packaging_type_id: item.packaging_type_id
            },
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        if (targetBatch) {
            await targetBatch.update(
                {
                    qty_bags: Number(targetBatch.qty_bags) + moveBags,
                    qty_kg: Number((Number(targetBatch.qty_kg) + moveKg).toFixed(2)),
                    status: targetBatch.status === 'DEPLETED' ? 'AVAILABLE' : targetBatch.status
                },
                { transaction, auditCtx: { actorId } }
            );
        } else {
            await StockBatch.create(
                {
                    batch_code: targetCode,
                    stapel_id: item.target_stapel_id,
                    commodity_id: item.commodity_id,
                    packaging_type_id: item.packaging_type_id,
                    counterparty_id: sourceBatch.counterparty_id,
                    received_date: sourceBatch.received_date,
                    expired_date: sourceBatch.expired_date,
                    qty_bags: moveBags,
                    qty_kg: moveKg,
                    quality_status: sourceBatch.quality_status,
                    status: 'AVAILABLE'
                },
                { transaction, auditCtx: { actorId } }
            );
        }

        // 3. Kurangi stok stapel asal
        const nextSrcStapelKg = Number((curSrcStapelKg - moveKg).toFixed(2));
        const nextSrcStapelBags = curSrcStapelBags - moveBags;
        await sourceStapel.update(
            {
                current_stock_kg: nextSrcStapelKg,
                current_stock_bags: nextSrcStapelBags,
                status: computeStapelStatus(sourceStapel, nextSrcStapelKg, nextSrcStapelBags)
            },
            { transaction, auditCtx: { actorId } }
        );

        // 4. Tambah stok stapel tujuan
        const nextTgtStapelKg = Number((Number(targetStapel.current_stock_kg || 0) + moveKg).toFixed(2));
        const nextTgtStapelBags = Number(targetStapel.current_stock_bags || 0) + moveBags;
        await targetStapel.update(
            {
                current_stock_kg: nextTgtStapelKg,
                current_stock_bags: nextTgtStapelBags,
                status: computeStapelStatus(targetStapel, nextTgtStapelKg, nextTgtStapelBags)
            },
            { transaction, auditCtx: { actorId } }
        );
    }

    // 5. Update header mutasi jadi POSTED (current_stock_kg di warehouse_units tetap sama / net zero)
    await mutation.update(
        {
            status: 'POSTED',
            posted_at: new Date(),
            posted_by: actorId || mutation.approved_by || mutation.processed_by
        },
        { transaction, auditCtx: { actorId } }
    );
};

const createStockMutationService = async (payload, auditCtx = {}) => {
    const docNumber = payload.doc_number && String(payload.doc_number).trim() !== ''
        ? String(payload.doc_number).trim().toUpperCase()
        : generateMutationDocNumber();
    const mutationType = String(payload.mutation_type || '').trim().toUpperCase();

    if (!ALLOWED_MUTATION_TYPES.includes(mutationType)) {
        throw createError(
            `Jenis mutasi (mutation_type) wajib diisi dan harus salah satu dari: ${ALLOWED_MUTATION_TYPES.join(', ')}.`,
            400
        );
    }
    if (!payload.complex_id) throw createError('Kompleks pergudangan (complex_id) wajib diisi.', 400);
    if (!payload.warehouse_unit_id) throw createError('Unit gudang (warehouse_unit_id) wajib diisi.', 400);

    const processedBy = payload.processed_by || auditCtx.actorId;
    if (!processedBy) {
        throw createError('Petugas pemroses (processed_by) wajib diisi.', 400);
    }

    const mutationDate = parseDateOnly(payload.mutation_date, 'tanggal mutasi (mutation_date)');
    const processedAt = parseDateTime(payload.processed_at, 'waktu proses (processed_at)', true) || new Date();

    const existingDoc = await StockMutation.findOne({ where: { doc_number: docNumber } });
    if (existingDoc) {
        throw createError(`Nomor dokumen mutasi "${docNumber}" sudah digunakan.`, 400);
    }

    const createdId = await sequelize.transaction(async (transaction) => {
        await validateHeaderForeignKeys(
            {
                complex_id: payload.complex_id,
                warehouse_unit_id: payload.warehouse_unit_id,
                processed_by: processedBy
            },
            transaction
        );

        const validatedItems = await normalizeAndValidateItems(
            payload.items,
            payload.warehouse_unit_id,
            transaction
        );

        const mutation = await StockMutation.create(
            {
                doc_number: docNumber,
                complex_id: payload.complex_id,
                warehouse_unit_id: payload.warehouse_unit_id,
                mutation_type: mutationType,
                mutation_date: mutationDate,
                reason: payload.reason !== undefined && payload.reason !== null && String(payload.reason).trim() !== ''
                    ? String(payload.reason).trim()
                    : null,
                processed_by: processedBy,
                processed_at: processedAt,
                approval_status: 'PENDING',
                status: 'DRAFT',
                created_by: auditCtx.actorId || processedBy
            },
            { transaction, auditCtx }
        );

        const itemRows = validatedItems.map((it) => ({
            ...it,
            stock_mutation_id: mutation.id,
            created_by: auditCtx.actorId || processedBy
        }));

        await StockMutationItem.bulkCreate(itemRows, {
            transaction,
            auditCtx,
            individualHooks: true
        });

        return mutation.id;
    });

    return getStockMutationByIdService(createdId);
};

const getAllStockMutationsService = async (query = {}) => {
    const page = Math.max(parseInt(query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 100);
    const offset = (page - 1) * limit;

    const where = {};
    const andConditions = [];

    const keyword = query.search ? String(query.search).trim() : '';
    if (keyword) {
        andConditions.push({
            [Op.or]: [
                { doc_number: { [Op.like]: `%${keyword}%` } },
                { reason: { [Op.like]: `%${keyword}%` } }
            ]
        });
    }

    if (query.doc_number) {
        where.doc_number = String(query.doc_number).trim().toUpperCase();
    }

    if (query.mutation_type) {
        const types = String(query.mutation_type)
            .split(',')
            .map((s) => s.trim().toUpperCase())
            .filter(Boolean);

        const invalid = types.filter((s) => !ALLOWED_MUTATION_TYPES.includes(s));
        if (invalid.length > 0) {
            throw createError(`Filter mutation_type tidak valid: ${invalid.join(', ')}`, 400);
        }
        where.mutation_type = types.length > 1 ? { [Op.in]: types } : types[0];
    }

    if (query.status) {
        const statuses = String(query.status)
            .split(',')
            .map((s) => s.trim().toUpperCase())
            .filter(Boolean);

        const invalid = statuses.filter((s) => !ALLOWED_STATUSES.includes(s));
        if (invalid.length > 0) {
            throw createError(`Filter status tidak valid: ${invalid.join(', ')}`, 400);
        }
        where.status = statuses.length > 1 ? { [Op.in]: statuses } : statuses[0];
    }

    if (query.approval_status) {
        const appStatuses = String(query.approval_status)
            .split(',')
            .map((s) => s.trim().toUpperCase())
            .filter(Boolean);

        const invalidApp = appStatuses.filter((s) => !ALLOWED_APPROVAL_STATUSES.includes(s));
        if (invalidApp.length > 0) {
            throw createError(`Filter approval_status tidak valid: ${invalidApp.join(', ')}`, 400);
        }
        where.approval_status = appStatuses.length > 1 ? { [Op.in]: appStatuses } : appStatuses[0];
    }

    if (query.has_approved_doc !== undefined && query.has_approved_doc !== '') {
        const hasDoc = query.has_approved_doc === 'true' || query.has_approved_doc === '1';
        where.approved_doc_url = hasDoc
            ? { [Op.and]: [{ [Op.ne]: null }, { [Op.ne]: '' }] }
            : { [Op.or]: [{ [Op.is]: null }, { [Op.eq]: '' }] };
    }

    if (query.complex_id) where.complex_id = query.complex_id;
    if (query.warehouse_unit_id) where.warehouse_unit_id = query.warehouse_unit_id;
    if (query.processed_by) where.processed_by = query.processed_by;
    if (query.approved_by) where.approved_by = query.approved_by;
    if (query.posted_by) where.posted_by = query.posted_by;

    if (query.mutation_from || query.mutation_to) {
        where.mutation_date = {};
        if (query.mutation_from) {
            where.mutation_date[Op.gte] = parseDateOnly(query.mutation_from, 'mutation_from');
        }
        if (query.mutation_to) {
            where.mutation_date[Op.lte] = parseDateOnly(query.mutation_to, 'mutation_to');
        }
    }

    if (query.posted_from || query.posted_to) {
        where.posted_at = {};
        if (query.posted_from) {
            where.posted_at[Op.gte] = parseDateTime(query.posted_from, 'posted_from');
        }
        if (query.posted_to) {
            where.posted_at[Op.lte] = parseDateTime(query.posted_to, 'posted_to');
        }
    }

    if (query.start_date || query.end_date) {
        where.created_at = {};
        if (query.start_date) {
            where.created_at[Op.gte] = new Date(`${query.start_date}T00:00:00.000+07:00`);
        }
        if (query.end_date) {
            where.created_at[Op.lte] = new Date(`${query.end_date}T23:59:59.999+07:00`);
        }
    }

    if (andConditions.length > 0) {
        where[Op.and] = andConditions;
    }

    const sortBy = ALLOWED_SORT_FIELDS.includes(query.sort_by) ? query.sort_by : 'created_at';
    const sortOrder = String(query.sort_order).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const { count, rows } = await StockMutation.findAndCountAll({
        where,
        include: getMutationIncludeOptions({
            sourceStapelId: query.source_stapel_id || null,
            targetStapelId: query.target_stapel_id || null,
            stapelId: query.stapel_id || null,
            sourceBatchId: query.source_batch_id || null,
            commodityId: query.commodity_id || null
        }),
        order: [[sortBy, sortOrder]],
        limit,
        offset,
        distinct: true
    });

    return {
        data: rows,
        totalData: count,
        totalPages: Math.ceil(count / limit),
        currentPage: page
    };
};

const getStockMutationByIdService = async (id) => {
    const mutation = await StockMutation.findByPk(id, {
        include: getMutationIncludeOptions()
    });

    if (!mutation) {
        throw createError('Data transaksi Mutasi Stok tidak ditemukan.', 404);
    }

    return mutation;
};

const updateStockMutationService = async (id, payload, auditCtx = {}) => {
    const existing = await StockMutation.findByPk(id);
    if (!existing) {
        throw createError('Data transaksi Mutasi Stok tidak ditemukan.', 404);
    }

    if (existing.status === 'POSTED') {
        throw createError('Transaksi Mutasi Stok yang sudah POSTED tidak dapat diubah.', 400);
    }

    if (existing.status === 'CANCELLED') {
        throw createError('Transaksi Mutasi Stok yang sudah CANCELLED tidak dapat diubah.', 400);
    }

    const nextDocNumber = payload.doc_number !== undefined
        ? String(payload.doc_number).trim().toUpperCase()
        : existing.doc_number;

    if (!nextDocNumber) {
        throw createError('Nomor dokumen mutasi (doc_number) tidak boleh kosong.', 400);
    }

    if (nextDocNumber !== existing.doc_number) {
        const dup = await StockMutation.findOne({
            where: { doc_number: nextDocNumber, id: { [Op.ne]: id } }
        });
        if (dup) {
            throw createError(`Nomor dokumen mutasi "${nextDocNumber}" sudah digunakan.`, 400);
        }
    }

    const nextMutationType = payload.mutation_type !== undefined
        ? String(payload.mutation_type).trim().toUpperCase()
        : existing.mutation_type;

    if (!ALLOWED_MUTATION_TYPES.includes(nextMutationType)) {
        throw createError(`Jenis mutasi "${nextMutationType}" tidak valid.`, 400);
    }

    const nextComplexId = payload.complex_id !== undefined ? payload.complex_id : existing.complex_id;
    const nextUnitId = payload.warehouse_unit_id !== undefined ? payload.warehouse_unit_id : existing.warehouse_unit_id;
    const nextProcessedBy = payload.processed_by !== undefined ? payload.processed_by : existing.processed_by;
    const nextMutationDate = payload.mutation_date !== undefined
        ? parseDateOnly(payload.mutation_date, 'tanggal mutasi (mutation_date)')
        : existing.mutation_date;

    await sequelize.transaction(async (transaction) => {
        await validateHeaderForeignKeys(
            {
                complex_id: nextComplexId,
                warehouse_unit_id: nextUnitId,
                processed_by: nextProcessedBy
            },
            transaction
        );

        await existing.update(
            {
                doc_number: nextDocNumber,
                complex_id: nextComplexId,
                warehouse_unit_id: nextUnitId,
                mutation_type: nextMutationType,
                mutation_date: nextMutationDate,
                reason: payload.reason !== undefined
                    ? (payload.reason && String(payload.reason).trim() !== '' ? String(payload.reason).trim() : null)
                    : existing.reason,
                processed_by: nextProcessedBy,
                approval_status: existing.approval_status === 'REJECTED' ? 'PENDING' : existing.approval_status
            },
            { transaction, auditCtx }
        );

        if (Array.isArray(payload.items)) {
            const validatedItems = await normalizeAndValidateItems(payload.items, nextUnitId, transaction);

            await StockMutationItem.destroy({
                where: { stock_mutation_id: existing.id },
                transaction,
                auditCtx,
                individualHooks: true
            });

            await StockMutationItem.bulkCreate(
                validatedItems.map((it) => ({
                    ...it,
                    stock_mutation_id: existing.id,
                    created_by: auditCtx.actorId || nextProcessedBy
                })),
                { transaction, auditCtx, individualHooks: true }
            );
        }
    });

    return getStockMutationByIdService(id);
};

const approveStockMutationService = async (id, payload = {}, file = null, auditCtx = {}) => {
    const approvalStatus = String(payload.approval_status || '').trim().toUpperCase();
    if (!['APPROVED', 'REJECTED'].includes(approvalStatus)) {
        throw createError('Status persetujuan (approval_status) harus APPROVED atau REJECTED.', 400);
    }

    const approverId = payload.approved_by || auditCtx.actorId;
    if (!approverId) {
        throw createError('User Kagud yang meng-ACC (approved_by) wajib diisi.', 400);
    }

    const approver = await User.findByPk(approverId);
    if (!approver) {
        throw createError('User Kagud (approved_by) tidak ditemukan.', 400);
    }

    const approvedAt = parseDateTime(payload.approved_at, 'waktu persetujuan (approved_at)', true) || new Date();
    const postImmediately = payload.post_immediately === true || payload.post_immediately === 'true';

    const docUrl = file ? toPublicDocUrl(file) : null;
    const docName = file ? file.originalname : null;
    const docUploadedAt = file ? new Date() : null;
    const docUploadedBy = file ? (auditCtx.actorId || approverId) : null;

    await sequelize.transaction(async (transaction) => {
        const mutation = await StockMutation.findByPk(id, {
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        if (!mutation) {
            throw createError('Data transaksi Mutasi Stok tidak ditemukan.', 404);
        }

        if (mutation.status === 'POSTED') {
            throw createError('Transaksi Mutasi Stok yang sudah POSTED tidak dapat diubah status ACC-nya.', 400);
        }

        if (mutation.status === 'CANCELLED') {
            throw createError('Transaksi Mutasi Stok yang sudah CANCELLED tidak dapat di-ACC.', 400);
        }

        const updatePayload = {
            approval_status: approvalStatus,
            approved_by: approverId,
            approved_at: approvedAt,
            approval_notes: payload.approval_notes !== undefined && payload.approval_notes !== null && String(payload.approval_notes).trim() !== ''
                ? String(payload.approval_notes).trim()
                : mutation.approval_notes
        };

        if (docUrl) {
            updatePayload.approved_doc_url = docUrl;
            updatePayload.approved_doc_name = docName;
            updatePayload.approved_doc_uploaded_at = docUploadedAt;
            updatePayload.approved_doc_uploaded_by = docUploadedBy;
        }

        await mutation.update(updatePayload, { transaction, auditCtx });

        if (approvalStatus === 'APPROVED' && postImmediately) {
            await executeStockMutationPosting(mutation, auditCtx.actorId || approverId, transaction);
        }
    });

    return getStockMutationByIdService(id);
};

const uploadStockMutationApprovedDocService = async (id, file, auditCtx = {}) => {
    if (!file) {
        throw createError('File bukti dokumen mutasi (document_file) wajib diunggah.', 400);
    }

    const mutation = await StockMutation.findByPk(id);
    if (!mutation) {
        throw createError('Data transaksi Mutasi Stok tidak ditemukan.', 404);
    }

    const uploaderId = auditCtx.actorId || mutation.approved_by || mutation.processed_by || null;

    await mutation.update(
        {
            approved_doc_url: toPublicDocUrl(file),
            approved_doc_name: file.originalname,
            approved_doc_uploaded_at: new Date(),
            approved_doc_uploaded_by: uploaderId
        },
        { auditCtx }
    );

    return getStockMutationByIdService(id);
};

const postStockMutationService = async (id, payload = {}, auditCtx = {}) => {
    const posterId = payload.posted_by || auditCtx.actorId;
    if (!posterId) {
        throw createError('User yang melakukan posting stok (posted_by) wajib diisi.', 400);
    }

    const poster = await User.findByPk(posterId);
    if (!poster) {
        throw createError('User (posted_by) tidak ditemukan.', 400);
    }

    const requireDoc = payload.require_doc === true || payload.require_doc === 'true';

    await sequelize.transaction(async (transaction) => {
        const mutation = await StockMutation.findByPk(id, {
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        if (!mutation) {
            throw createError('Data transaksi Mutasi Stok tidak ditemukan.', 404);
        }

        if (mutation.status === 'POSTED') {
            throw createError('Transaksi Mutasi Stok ini sudah diposting sebelumnya.', 400);
        }

        if (mutation.status === 'CANCELLED') {
            throw createError('Transaksi Mutasi Stok yang sudah CANCELLED tidak dapat diposting.', 400);
        }

        if (mutation.approval_status !== 'APPROVED') {
            throw createError('Transaksi Mutasi Stok belum di-ACC Kagud (approval_status harus APPROVED) sebelum diposting.', 400);
        }

        if (requireDoc && !mutation.approved_doc_url) {
            throw createError('Bukti dokumen mutasi bertanda tangan/stempel (approved_doc_url) wajib diunggah sebelum posting.', 400);
        }

        await executeStockMutationPosting(mutation, posterId, transaction);
    });

    return getStockMutationByIdService(id);
};

const cancelStockMutationService = async (id, payload = {}, auditCtx = {}) => {
    const mutation = await StockMutation.findByPk(id);
    if (!mutation) {
        throw createError('Data transaksi Mutasi Stok tidak ditemukan.', 404);
    }

    if (mutation.status === 'POSTED') {
        throw createError('Transaksi Mutasi Stok yang sudah POSTED tidak dapat dibatalkan begitu saja.', 400);
    }

    await mutation.update(
        {
            status: 'CANCELLED',
            approval_notes: payload.reason || payload.approval_notes || mutation.approval_notes
        },
        { auditCtx }
    );

    return getStockMutationByIdService(id);
};

const deleteStockMutationService = async (id, auditCtx = {}) => {
    const mutation = await StockMutation.findByPk(id);
    if (!mutation) {
        throw createError('Data transaksi Mutasi Stok tidak ditemukan.', 404);
    }

    if (mutation.status === 'POSTED') {
        throw createError('Transaksi Mutasi Stok yang sudah POSTED tidak dapat dihapus.', 400);
    }

    await sequelize.transaction(async (transaction) => {
        await StockMutationItem.destroy({
            where: { stock_mutation_id: mutation.id },
            transaction,
            auditCtx,
            individualHooks: true
        });
        await mutation.destroy({ transaction, auditCtx });
    });

    return {
        message: 'Data transaksi Mutasi Stok berhasil dihapus'
    };
};

module.exports = {
    createStockMutationService,
    getAllStockMutationsService,
    getStockMutationByIdService,
    updateStockMutationService,
    approveStockMutationService,
    uploadStockMutationApprovedDocService,
    postStockMutationService,
    cancelStockMutationService,
    deleteStockMutationService
};
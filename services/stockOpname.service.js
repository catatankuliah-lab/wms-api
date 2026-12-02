const { Op } = require('sequelize');
const {
    sequelize,
    StockOpname,
    StockOpnameItem,
    StockBatch,
    Stapel,
    WarehouseZone,
    WarehouseUnit,
    WarehouseComplex,
    BulogBranch,
    Commodity,
    PackagingType,
    User
} = require('../models');

const ALLOWED_STATUSES = ['DRAFT', 'POSTED', 'CANCELLED'];
const ALLOWED_APPROVAL_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'];
const ALLOWED_SORT_FIELDS = [
    'doc_number',
    'opname_date',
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

const parseNonNegativeInt = (value, fieldLabel) => {
    if (value === undefined || value === null || value === '') {
        throw createError(`${fieldLabel} wajib diisi.`, 400);
    }
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 0) {
        throw createError(`Nilai ${fieldLabel} harus berupa bilangan bulat >= 0.`, 400);
    }
    return parsed;
};

const parseNonNegativeDecimal = (value, fieldLabel) => {
    if (value === undefined || value === null || value === '') {
        throw createError(`${fieldLabel} wajib diisi.`, 400);
    }
    const parsed = Number(value);
    if (Number.isNaN(parsed) || parsed < 0) {
        throw createError(`Nilai ${fieldLabel} harus berupa angka >= 0.`, 400);
    }
    return Number(parsed.toFixed(2));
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
    return `/uploads/stock-opnames/${file.filename}`;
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

const generateOpnameDocNumber = () => {
    const now = new Date();
    const ym = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}`;
    const rand = String(Math.floor(1000 + Math.random() * 9000));
    return `SO/PP-BULOG/${ym}/${rand}`;
};

const validateHeaderForeignKeys = async ({
    bulog_branch_id,
    complex_id,
    warehouse_unit_id,
    processed_by
}, transaction = null) => {
    const opts = transaction ? { transaction } : {};

    const branch = await BulogBranch.findByPk(bulog_branch_id, opts);
    if (!branch) throw createError('Kancab BULOG (bulog_branch_id) tidak ditemukan.', 400);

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
        throw createError('Minimal harus ada 1 item batch stok (items) pada dokumen Stock Opname.', 400);
    }

    const opts = transaction ? { transaction } : {};
    const seenBatchIds = new Set();
    const normalized = [];

    for (let i = 0; i < items.length; i += 1) {
        const raw = items[i] || {};
        const rowNum = i + 1;

        if (!raw.stock_batch_id) throw createError(`Item ke-${rowNum}: batch stok (stock_batch_id) wajib diisi.`, 400);
        if (!raw.stapel_id) throw createError(`Item ke-${rowNum}: stapel (stapel_id) wajib diisi.`, 400);
        if (!raw.commodity_id) throw createError(`Item ke-${rowNum}: komoditi (commodity_id) wajib diisi.`, 400);
        if (!raw.packaging_type_id) throw createError(`Item ke-${rowNum}: jenis kemasan (packaging_type_id) wajib diisi.`, 400);

        if (seenBatchIds.has(raw.stock_batch_id)) {
            throw createError(`Item ke-${rowNum}: stock_batch_id duplikat di dalam satu dokumen opname.`, 400);
        }
        seenBatchIds.add(raw.stock_batch_id);

        const [batch, stapel, commodity, packagingType] = await Promise.all([
            StockBatch.findByPk(raw.stock_batch_id, opts),
            Stapel.findByPk(raw.stapel_id, {
                ...opts,
                include: [{ model: WarehouseZone, as: 'zone', attributes: ['id', 'warehouse_unit_id'] }]
            }),
            Commodity.findByPk(raw.commodity_id, opts),
            PackagingType.findByPk(raw.packaging_type_id, opts)
        ]);

        if (!batch) throw createError(`Item ke-${rowNum}: batch stok (stock_batch_id) tidak ditemukan.`, 400);
        if (!stapel) throw createError(`Item ke-${rowNum}: stapel (stapel_id) tidak ditemukan.`, 400);
        if (!commodity) throw createError(`Item ke-${rowNum}: komoditi (commodity_id) tidak ditemukan.`, 400);
        if (!packagingType) throw createError(`Item ke-${rowNum}: jenis kemasan (packaging_type_id) tidak ditemukan.`, 400);

        if (batch.stapel_id !== raw.stapel_id) {
            throw createError(`Item ke-${rowNum}: batch stok tidak berada pada stapel yang dipilih.`, 400);
        }

        if (batch.commodity_id !== raw.commodity_id || batch.packaging_type_id !== raw.packaging_type_id) {
            throw createError(`Item ke-${rowNum}: komoditi atau jenis kemasan tidak sesuai dengan batch stok.`, 400);
        }

        if (stapel.zone?.warehouse_unit_id !== warehouseUnitId) {
            throw createError(`Item ke-${rowNum}: stapel harus berada di dalam unit gudang yang diopname.`, 400);
        }

        const systemQtyBags = raw.system_qty_bags !== undefined && raw.system_qty_bags !== null && raw.system_qty_bags !== ''
            ? parseNonNegativeInt(raw.system_qty_bags, `Item ke-${rowNum}: saldo karung sistem (system_qty_bags)`)
            : Number(batch.qty_bags || 0);

        const systemQtyKg = raw.system_qty_kg !== undefined && raw.system_qty_kg !== null && raw.system_qty_kg !== ''
            ? parseNonNegativeDecimal(raw.system_qty_kg, `Item ke-${rowNum}: berat bersih sistem (system_qty_kg)`)
            : Number(Number(batch.qty_kg || 0).toFixed(2));

        const physicalQtyBags = parseNonNegativeInt(
            raw.physical_qty_bags,
            `Item ke-${rowNum}: hasil hitung karung fisik (physical_qty_bags)`
        );
        const physicalQtyKg = parseNonNegativeDecimal(
            raw.physical_qty_kg,
            `Item ke-${rowNum}: hasil hitung berat fisik (physical_qty_kg)`
        );

        const diffQtyBags = physicalQtyBags - systemQtyBags;
        const diffQtyKg = Number((physicalQtyKg - systemQtyKg).toFixed(2));

        normalized.push({
            stock_batch_id: raw.stock_batch_id,
            stapel_id: raw.stapel_id,
            commodity_id: raw.commodity_id,
            packaging_type_id: raw.packaging_type_id,
            system_qty_bags: systemQtyBags,
            physical_qty_bags: physicalQtyBags,
            diff_qty_bags: diffQtyBags,
            system_qty_kg: systemQtyKg,
            physical_qty_kg: physicalQtyKg,
            diff_qty_kg: diffQtyKg,
            adjustment_reason: raw.adjustment_reason !== undefined && raw.adjustment_reason !== null && String(raw.adjustment_reason).trim() !== ''
                ? String(raw.adjustment_reason).trim()
                : null
        });
    }

    return normalized;
};

const getOpnameIncludeOptions = ({
    stapelId = null,
    stockBatchId = null,
    commodityId = null,
    hasDiscrepancy = null
} = {}) => {
    const itemInclude = {
        model: StockOpnameItem,
        as: 'items',
        include: [
            {
                model: StockBatch,
                as: 'stockBatch',
                attributes: ['id', 'batch_code', 'received_date', 'expired_date', 'qty_bags', 'qty_kg', 'status']
            },
            {
                model: Stapel,
                as: 'stapel',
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
    if (stapelId) itemWhere.stapel_id = stapelId;
    if (stockBatchId) itemWhere.stock_batch_id = stockBatchId;
    if (commodityId) itemWhere.commodity_id = commodityId;

    if (hasDiscrepancy === true) {
        itemWhere[Op.or] = [
            { diff_qty_bags: { [Op.ne]: 0 } },
            { diff_qty_kg: { [Op.ne]: 0 } }
        ];
    } else if (hasDiscrepancy === false) {
        itemWhere.diff_qty_bags = 0;
        itemWhere.diff_qty_kg = 0;
    }

    if (Object.keys(itemWhere).length > 0 || itemWhere[Op.or]) {
        itemInclude.where = itemWhere;
        itemInclude.required = true;
    }

    return [
        {
            model: BulogBranch,
            as: 'bulogBranch',
            attributes: ['id', 'code', 'name', 'region_id']
        },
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

const executeStockOpnamePosting = async (opname, actorId, transaction) => {
    const items = await StockOpnameItem.findAll({
        where: { stock_opname_id: opname.id },
        transaction
    });

    if (!items || items.length === 0) {
        throw createError('Dokumen Stock Opname tidak memiliki item untuk diposting.', 400);
    }

    let totalUnitDiffKg = 0;

    for (const item of items) {
        const batch = await StockBatch.findByPk(item.stock_batch_id, {
            transaction,
            lock: transaction.LOCK.UPDATE
        });
        if (!batch) {
            throw createError(`Batch stok pada item "${item.id}" tidak ditemukan.`, 400);
        }

        if (batch.status === 'LOCKED') {
            throw createError(`Batch stok "${batch.batch_code}" sedang dikunci (LOCKED) dan tidak dapat disesuaikan.`, 400);
        }

        const stapel = await Stapel.findByPk(item.stapel_id, {
            transaction,
            lock: transaction.LOCK.UPDATE
        });
        if (!stapel) {
            throw createError(`Stapel pada item "${item.id}" tidak ditemukan.`, 400);
        }

        if (stapel.status === 'LOCKED') {
            throw createError(`Stapel "${stapel.code}" sedang dikunci (LOCKED) dan tidak dapat disesuaikan.`, 400);
        }

        const physicalBags = Number(item.physical_qty_bags);
        const physicalKg = Number(Number(item.physical_qty_kg).toFixed(2));

        // Hitung selisih riil terhadap saldo batch saat posting agar tetap akurat jika ada jeda waktu
        const actualDiffBags = physicalBags - Number(batch.qty_bags || 0);
        const actualDiffKg = Number((physicalKg - Number(batch.qty_kg || 0)).toFixed(2));

        if (actualDiffBags !== Number(item.diff_qty_bags) || actualDiffKg !== Number(item.diff_qty_kg)) {
            await item.update(
                {
                    system_qty_bags: Number(batch.qty_bags || 0),
                    system_qty_kg: Number(Number(batch.qty_kg || 0).toFixed(2)),
                    diff_qty_bags: actualDiffBags,
                    diff_qty_kg: actualDiffKg
                },
                { transaction, auditCtx: { actorId } }
            );
        }

        // 1. Sesuaikan stok batch ke hasil hitung fisik
        let nextBatchStatus = batch.status;
        if (physicalBags <= 0 && physicalKg <= 0) {
            nextBatchStatus = 'DEPLETED';
        } else if (batch.status === 'DEPLETED') {
            nextBatchStatus = 'AVAILABLE';
        }

        await batch.update(
            {
                qty_bags: physicalBags,
                qty_kg: physicalKg,
                status: nextBatchStatus
            },
            { transaction, auditCtx: { actorId } }
        );

        // 2. Sesuaikan stok stapel berdasarkan selisih
        const nextStapelBags = Math.max(0, Number(stapel.current_stock_bags || 0) + actualDiffBags);
        const nextStapelKg = Math.max(0, Number((Number(stapel.current_stock_kg || 0) + actualDiffKg).toFixed(2)));

        await stapel.update(
            {
                current_stock_bags: nextStapelBags,
                current_stock_kg: nextStapelKg,
                status: computeStapelStatus(stapel, nextStapelKg, nextStapelBags)
            },
            { transaction, auditCtx: { actorId } }
        );

        totalUnitDiffKg = Number((totalUnitDiffKg + actualDiffKg).toFixed(2));
    }

    // 3. Sesuaikan akumulasi stok pada warehouse_units berdasarkan selisih
    const unit = await WarehouseUnit.findByPk(opname.warehouse_unit_id, {
        transaction,
        lock: transaction.LOCK.UPDATE
    });
    if (!unit) {
        throw createError('Unit gudang tidak ditemukan saat posting Stock Opname.', 400);
    }

    const nextUnitKg = Math.max(0, Number((Number(unit.current_stock_kg || 0) + totalUnitDiffKg).toFixed(2)));
    await unit.update(
        {
            current_stock_kg: nextUnitKg
        },
        { transaction, auditCtx: { actorId } }
    );

    // 4. Ubah status stock_opnames jadi POSTED
    await opname.update(
        {
            status: 'POSTED',
            posted_at: new Date(),
            posted_by: actorId || opname.approved_by || opname.processed_by
        },
        { transaction, auditCtx: { actorId } }
    );
};

const createStockOpnameService = async (payload, auditCtx = {}) => {
    const docNumber = payload.doc_number && String(payload.doc_number).trim() !== ''
        ? String(payload.doc_number).trim().toUpperCase()
        : generateOpnameDocNumber();

    if (!payload.bulog_branch_id) throw createError('Kancab BULOG (bulog_branch_id) wajib diisi.', 400);
    if (!payload.complex_id) throw createError('Kompleks pergudangan (complex_id) wajib diisi.', 400);
    if (!payload.warehouse_unit_id) throw createError('Unit gudang (warehouse_unit_id) wajib diisi.', 400);

    const processedBy = payload.processed_by || auditCtx.actorId;
    if (!processedBy) {
        throw createError('Petugas pelaksana opname (processed_by) wajib diisi.', 400);
    }

    const opnameDate = parseDateOnly(payload.opname_date, 'tanggal opname (opname_date)');
    const processedAt = parseDateTime(payload.processed_at, 'waktu proses (processed_at)', true) || new Date();

    const existingDoc = await StockOpname.findOne({ where: { doc_number: docNumber } });
    if (existingDoc) {
        throw createError(`Nomor dokumen Stock Opname "${docNumber}" sudah digunakan.`, 400);
    }

    const createdId = await sequelize.transaction(async (transaction) => {
        await validateHeaderForeignKeys(
            {
                bulog_branch_id: payload.bulog_branch_id,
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

        const opname = await StockOpname.create(
            {
                doc_number: docNumber,
                bulog_branch_id: payload.bulog_branch_id,
                complex_id: payload.complex_id,
                warehouse_unit_id: payload.warehouse_unit_id,
                opname_date: opnameDate,
                notes: payload.notes !== undefined && payload.notes !== null && String(payload.notes).trim() !== ''
                    ? String(payload.notes).trim()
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
            stock_opname_id: opname.id,
            created_by: auditCtx.actorId || processedBy
        }));

        await StockOpnameItem.bulkCreate(itemRows, {
            transaction,
            auditCtx,
            individualHooks: true
        });

        return opname.id;
    });

    return getStockOpnameByIdService(createdId);
};

const getAllStockOpnamesService = async (query = {}) => {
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
                { notes: { [Op.like]: `%${keyword}%` } }
            ]
        });
    }

    if (query.doc_number) {
        where.doc_number = String(query.doc_number).trim().toUpperCase();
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

    if (query.bulog_branch_id) where.bulog_branch_id = query.bulog_branch_id;
    if (query.complex_id) where.complex_id = query.complex_id;
    if (query.warehouse_unit_id) where.warehouse_unit_id = query.warehouse_unit_id;
    if (query.processed_by) where.processed_by = query.processed_by;
    if (query.approved_by) where.approved_by = query.approved_by;
    if (query.posted_by) where.posted_by = query.posted_by;

    if (query.opname_from || query.opname_to) {
        where.opname_date = {};
        if (query.opname_from) {
            where.opname_date[Op.gte] = parseDateOnly(query.opname_from, 'opname_from');
        }
        if (query.opname_to) {
            where.opname_date[Op.lte] = parseDateOnly(query.opname_to, 'opname_to');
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

    let hasDiscrepancy = null;
    if (query.has_discrepancy !== undefined && query.has_discrepancy !== '') {
        hasDiscrepancy = query.has_discrepancy === 'true' || query.has_discrepancy === '1';
    }

    const sortBy = ALLOWED_SORT_FIELDS.includes(query.sort_by) ? query.sort_by : 'created_at';
    const sortOrder = String(query.sort_order).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const { count, rows } = await StockOpname.findAndCountAll({
        where,
        include: getOpnameIncludeOptions({
            stapelId: query.stapel_id || null,
            stockBatchId: query.stock_batch_id || null,
            commodityId: query.commodity_id || null,
            hasDiscrepancy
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

const getStockOpnameByIdService = async (id) => {
    const opname = await StockOpname.findByPk(id, {
        include: getOpnameIncludeOptions()
    });

    if (!opname) {
        throw createError('Data Stock Opname tidak ditemukan.', 404);
    }

    return opname;
};

const updateStockOpnameService = async (id, payload, auditCtx = {}) => {
    const existing = await StockOpname.findByPk(id);
    if (!existing) {
        throw createError('Data Stock Opname tidak ditemukan.', 404);
    }

    if (existing.status === 'POSTED') {
        throw createError('Dokumen Stock Opname yang sudah POSTED tidak dapat diubah.', 400);
    }

    if (existing.status === 'CANCELLED') {
        throw createError('Dokumen Stock Opname yang sudah CANCELLED tidak dapat diubah.', 400);
    }

    const nextDocNumber = payload.doc_number !== undefined
        ? String(payload.doc_number).trim().toUpperCase()
        : existing.doc_number;

    if (!nextDocNumber) {
        throw createError('Nomor dokumen opname (doc_number) tidak boleh kosong.', 400);
    }

    if (nextDocNumber !== existing.doc_number) {
        const dup = await StockOpname.findOne({
            where: { doc_number: nextDocNumber, id: { [Op.ne]: id } }
        });
        if (dup) {
            throw createError(`Nomor dokumen Stock Opname "${nextDocNumber}" sudah digunakan.`, 400);
        }
    }

    const nextBranchId = payload.bulog_branch_id !== undefined ? payload.bulog_branch_id : existing.bulog_branch_id;
    const nextComplexId = payload.complex_id !== undefined ? payload.complex_id : existing.complex_id;
    const nextUnitId = payload.warehouse_unit_id !== undefined ? payload.warehouse_unit_id : existing.warehouse_unit_id;
    const nextProcessedBy = payload.processed_by !== undefined ? payload.processed_by : existing.processed_by;
    const nextOpnameDate = payload.opname_date !== undefined
        ? parseDateOnly(payload.opname_date, 'tanggal opname (opname_date)')
        : existing.opname_date;

    await sequelize.transaction(async (transaction) => {
        await validateHeaderForeignKeys(
            {
                bulog_branch_id: nextBranchId,
                complex_id: nextComplexId,
                warehouse_unit_id: nextUnitId,
                processed_by: nextProcessedBy
            },
            transaction
        );

        await existing.update(
            {
                doc_number: nextDocNumber,
                bulog_branch_id: nextBranchId,
                complex_id: nextComplexId,
                warehouse_unit_id: nextUnitId,
                opname_date: nextOpnameDate,
                notes: payload.notes !== undefined
                    ? (payload.notes && String(payload.notes).trim() !== '' ? String(payload.notes).trim() : null)
                    : existing.notes,
                processed_by: nextProcessedBy,
                approval_status: existing.approval_status === 'REJECTED' ? 'PENDING' : existing.approval_status
            },
            { transaction, auditCtx }
        );

        if (Array.isArray(payload.items)) {
            const validatedItems = await normalizeAndValidateItems(payload.items, nextUnitId, transaction);

            await StockOpnameItem.destroy({
                where: { stock_opname_id: existing.id },
                transaction,
                auditCtx,
                individualHooks: true
            });

            await StockOpnameItem.bulkCreate(
                validatedItems.map((it) => ({
                    ...it,
                    stock_opname_id: existing.id,
                    created_by: auditCtx.actorId || nextProcessedBy
                })),
                { transaction, auditCtx, individualHooks: true }
            );
        }
    });

    return getStockOpnameByIdService(id);
};

const approveStockOpnameService = async (id, payload = {}, file = null, auditCtx = {}) => {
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
        const opname = await StockOpname.findByPk(id, {
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        if (!opname) {
            throw createError('Data Stock Opname tidak ditemukan.', 404);
        }

        if (opname.status === 'POSTED') {
            throw createError('Dokumen Stock Opname yang sudah POSTED tidak dapat diubah status ACC-nya.', 400);
        }

        if (opname.status === 'CANCELLED') {
            throw createError('Dokumen Stock Opname yang sudah CANCELLED tidak dapat di-ACC.', 400);
        }

        const updatePayload = {
            approval_status: approvalStatus,
            approved_by: approverId,
            approved_at: approvedAt,
            approval_notes: payload.approval_notes !== undefined && payload.approval_notes !== null && String(payload.approval_notes).trim() !== ''
                ? String(payload.approval_notes).trim()
                : opname.approval_notes
        };

        if (docUrl) {
            updatePayload.approved_doc_url = docUrl;
            updatePayload.approved_doc_name = docName;
            updatePayload.approved_doc_uploaded_at = docUploadedAt;
            updatePayload.approved_doc_uploaded_by = docUploadedBy;
        }

        await opname.update(updatePayload, { transaction, auditCtx });

        if (approvalStatus === 'APPROVED' && postImmediately) {
            await executeStockOpnamePosting(opname, auditCtx.actorId || approverId, transaction);
        }
    });

    return getStockOpnameByIdService(id);
};

const uploadStockOpnameApprovedDocService = async (id, file, auditCtx = {}) => {
    if (!file) {
        throw createError('File berita acara opname (document_file) wajib diunggah.', 400);
    }

    const opname = await StockOpname.findByPk(id);
    if (!opname) {
        throw createError('Data Stock Opname tidak ditemukan.', 404);
    }

    const uploaderId = auditCtx.actorId || opname.approved_by || opname.processed_by || null;

    await opname.update(
        {
            approved_doc_url: toPublicDocUrl(file),
            approved_doc_name: file.originalname,
            approved_doc_uploaded_at: new Date(),
            approved_doc_uploaded_by: uploaderId
        },
        { auditCtx }
    );

    return getStockOpnameByIdService(id);
};

const postStockOpnameService = async (id, payload = {}, auditCtx = {}) => {
    const posterId = payload.posted_by || auditCtx.actorId;
    if (!posterId) {
        throw createError('User yang melakukan posting penyesuaian stok (posted_by) wajib diisi.', 400);
    }

    const poster = await User.findByPk(posterId);
    if (!poster) {
        throw createError('User (posted_by) tidak ditemukan.', 400);
    }

    const requireDoc = payload.require_doc === true || payload.require_doc === 'true';

    await sequelize.transaction(async (transaction) => {
        const opname = await StockOpname.findByPk(id, {
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        if (!opname) {
            throw createError('Data Stock Opname tidak ditemukan.', 404);
        }

        if (opname.status === 'POSTED') {
            throw createError('Dokumen Stock Opname ini sudah diposting sebelumnya.', 400);
        }

        if (opname.status === 'CANCELLED') {
            throw createError('Dokumen Stock Opname yang sudah CANCELLED tidak dapat diposting.', 400);
        }

        if (opname.approval_status !== 'APPROVED') {
            throw createError('Dokumen Stock Opname belum di-ACC Kagud (approval_status harus APPROVED) sebelum diposting.', 400);
        }

        if (requireDoc && !opname.approved_doc_url) {
            throw createError('Scan Berita Acara Opname bertanda tangan (approved_doc_url) wajib diunggah sebelum posting.', 400);
        }

        await executeStockOpnamePosting(opname, posterId, transaction);
    });

    return getStockOpnameByIdService(id);
};

const cancelStockOpnameService = async (id, payload = {}, auditCtx = {}) => {
    const opname = await StockOpname.findByPk(id);
    if (!opname) {
        throw createError('Data Stock Opname tidak ditemukan.', 404);
    }

    if (opname.status === 'POSTED') {
        throw createError('Dokumen Stock Opname yang sudah POSTED tidak dapat dibatalkan.', 400);
    }

    await opname.update(
        {
            status: 'CANCELLED',
            approval_notes: payload.reason || payload.approval_notes || opname.approval_notes
        },
        { auditCtx }
    );

    return getStockOpnameByIdService(id);
};

const deleteStockOpnameService = async (id, auditCtx = {}) => {
    const opname = await StockOpname.findByPk(id);
    if (!opname) {
        throw createError('Data Stock Opname tidak ditemukan.', 404);
    }

    if (opname.status === 'POSTED') {
        throw createError('Dokumen Stock Opname yang sudah POSTED tidak dapat dihapus.', 400);
    }

    await sequelize.transaction(async (transaction) => {
        await StockOpnameItem.destroy({
            where: { stock_opname_id: opname.id },
            transaction,
            auditCtx,
            individualHooks: true
        });
        await opname.destroy({ transaction, auditCtx });
    });

    return {
        message: 'Data Stock Opname berhasil dihapus'
    };
};

module.exports = {
    createStockOpnameService,
    getAllStockOpnamesService,
    getStockOpnameByIdService,
    updateStockOpnameService,
    approveStockOpnameService,
    uploadStockOpnameApprovedDocService,
    postStockOpnameService,
    cancelStockOpnameService,
    deleteStockOpnameService
};
const { Op } = require('sequelize');
const {
    sequelize,
    InboundOrder,
    InboundItem,
    StockBatch,
    Stapel,
    WarehouseUnit,
    BulogBranch,
    WarehouseComplex,
    Counterparty,
    Commodity,
    PackagingType,
    User
} = require('../models');

const ALLOWED_STATUSES = ['DRAFT', 'POSTED', 'CANCELLED'];
const ALLOWED_APPROVAL_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'];
const ALLOWED_SORT_FIELDS = [
    'doc_number',
    'received_at',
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

const parseDateOnly = (value, fieldLabel, allowNull = true) => {
    if (value === undefined || value === null || value === '') {
        if (allowNull) return null;
        throw createError(`${fieldLabel} wajib diisi.`, 400);
    }
    const str = String(value).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) {
        throw createError(`Format ${fieldLabel} harus YYYY-MM-DD.`, 400);
    }
    const parsed = new Date(`${str}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime())) {
        throw createError(`Nilai ${fieldLabel} tidak valid.`, 400);
    }
    return str;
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

const parseNonNegativeDecimal = (value, fieldLabel, { allowNull = false, minZero = true } = {}) => {
    if (value === undefined || value === null || value === '') {
        if (allowNull) return null;
        throw createError(`${fieldLabel} wajib diisi.`, 400);
    }
    const parsed = Number(value);
    if (Number.isNaN(parsed) || (minZero ? parsed < 0 : parsed <= 0)) {
        throw createError(
            `Nilai ${fieldLabel} harus berupa angka ${minZero ? '>= 0' : '> 0'}.`,
            400
        );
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
    return `/uploads/inbound/${file.filename}`;
};

const computeStapelStatusAfterAdd = (stapel, nextKg, nextBags) => {
    if (stapel.status === 'LOCKED' || stapel.status === 'FUMIGATION') {
        return stapel.status;
    }
    const maxKg = Number(stapel.max_capacity_kg || 0);
    const maxBags = stapel.max_capacity_bags !== null && stapel.max_capacity_bags !== undefined
        ? Number(stapel.max_capacity_bags)
        : null;

    if (nextKg <= 0 && nextBags <= 0) {
        return 'EMPTY';
    }
    if ((maxKg > 0 && nextKg >= maxKg) || (maxBags !== null && maxBags > 0 && nextBags >= maxBags)) {
        return 'FULL';
    }
    return 'PARTIAL';
};

const validateHeaderForeignKeys = async ({
    bulog_branch_id,
    complex_id,
    warehouse_unit_id,
    counterparty_id,
    processed_by
}, transaction = null) => {
    const opts = transaction ? { transaction } : {};

    const branch = await BulogBranch.findByPk(bulog_branch_id, opts);
    if (!branch) throw createError('Kancab BULOG (bulog_branch_id) tidak ditemukan.', 400);

    const complex = await WarehouseComplex.findByPk(complex_id, opts);
    if (!complex) throw createError('Kompleks pergudangan (complex_id) tidak ditemukan.', 400);

    const unit = await WarehouseUnit.findByPk(warehouse_unit_id, opts);
    if (!unit) throw createError('Unit gudang penerima (warehouse_unit_id) tidak ditemukan.', 400);

    if (unit.complex_id !== complex.id) {
        throw createError('Unit gudang penerima tidak termasuk dalam kompleks tujuan yang dipilih.', 400);
    }

    const counterparty = await Counterparty.findByPk(counterparty_id, opts);
    if (!counterparty) throw createError('Rekanan pemasok (counterparty_id) tidak ditemukan.', 400);

    if (counterparty.type === 'RECEIVER') {
        throw createError('Rekanan bertipe RECEIVER tidak dapat digunakan sebagai pemasok Inbound.', 400);
    }

    const processor = await User.findByPk(processed_by, opts);
    if (!processor) throw createError('Petugas pemroses (processed_by) tidak ditemukan.', 400);
};

const normalizeAndValidateItems = async (items, transaction = null) => {
    if (!Array.isArray(items) || items.length === 0) {
        throw createError('Minimal harus ada 1 item barang (items) pada transaksi Inbound.', 400);
    }

    const opts = transaction ? { transaction } : {};
    const normalized = [];

    for (let i = 0; i < items.length; i += 1) {
        const raw = items[i] || {};
        const rowNum = i + 1;

        if (!raw.stapel_id) {
            throw createError(`Item ke-${rowNum}: stapel tujuan (stapel_id) wajib diisi.`, 400);
        }
        if (!raw.commodity_id) {
            throw createError(`Item ke-${rowNum}: komoditi (commodity_id) wajib diisi.`, 400);
        }
        if (!raw.packaging_type_id) {
            throw createError(`Item ke-${rowNum}: jenis kemasan (packaging_type_id) wajib diisi.`, 400);
        }

        const [stapel, commodity, packagingType] = await Promise.all([
            Stapel.findByPk(raw.stapel_id, opts),
            Commodity.findByPk(raw.commodity_id, opts),
            PackagingType.findByPk(raw.packaging_type_id, opts)
        ]);

        if (!stapel) {
            throw createError(`Item ke-${rowNum}: stapel (stapel_id) tidak ditemukan.`, 400);
        }
        if (!commodity) {
            throw createError(`Item ke-${rowNum}: komoditi (commodity_id) tidak ditemukan.`, 400);
        }
        if (!packagingType) {
            throw createError(`Item ke-${rowNum}: jenis kemasan (packaging_type_id) tidak ditemukan.`, 400);
        }

        const qtyBags = parsePositiveInt(raw.qty_bags, `Item ke-${rowNum}: jumlah kemasan (qty_bags)`);
        const grossWeightKg = parseNonNegativeDecimal(
            raw.gross_weight_kg,
            `Item ke-${rowNum}: berat kotor (gross_weight_kg)`,
            { minZero: true }
        );
        const tareWeightKg = parseNonNegativeDecimal(
            raw.tare_weight_kg,
            `Item ke-${rowNum}: berat tara (tare_weight_kg)`,
            { minZero: true }
        );

        let netWeightKg;
        if (raw.net_weight_kg !== undefined && raw.net_weight_kg !== null && raw.net_weight_kg !== '') {
            netWeightKg = parseNonNegativeDecimal(
                raw.net_weight_kg,
                `Item ke-${rowNum}: berat bersih (net_weight_kg)`,
                { minZero: false }
            );
        } else {
            netWeightKg = Number((grossWeightKg - tareWeightKg).toFixed(2));
            if (netWeightKg <= 0) {
                throw createError(`Item ke-${rowNum}: berat bersih hasil hitung harus > 0.`, 400);
            }
        }

        const batchCode = raw.batch_code && String(raw.batch_code).trim() !== ''
            ? String(raw.batch_code).trim().toUpperCase()
            : `BATCH-${Date.now()}-${rowNum}`;

        const expiredDate = parseDateOnly(
            raw.expired_date,
            `Item ke-${rowNum}: tanggal kadaluarsa (expired_date)`,
            true
        );

        normalized.push({
            stapel_id: raw.stapel_id,
            commodity_id: raw.commodity_id,
            packaging_type_id: raw.packaging_type_id,
            batch_code: batchCode,
            expired_date: expiredDate,
            qty_bags: qtyBags,
            gross_weight_kg: grossWeightKg,
            tare_weight_kg: tareWeightKg,
            net_weight_kg: netWeightKg,
            remarks: raw.remarks !== undefined && raw.remarks !== null && String(raw.remarks).trim() !== ''
                ? String(raw.remarks).trim()
                : null
        });
    }

    return normalized;
};

const getInboundIncludeOptions = ({ stapelId = null, commodityId = null } = {}) => {
    const itemInclude = {
        model: InboundItem,
        as: 'items',
        include: [
            {
                model: Stapel,
                as: 'stapel',
                attributes: ['id', 'code', 'name', 'zone_id', 'status', 'current_stock_kg', 'current_stock_bags']
            },
            {
                model: Commodity,
                as: 'commodity',
                attributes: ['id', 'code', 'name', 'category', 'base_unit', 'shelf_life_days']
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
    if (commodityId) itemWhere.commodity_id = commodityId;

    if (Object.keys(itemWhere).length > 0) {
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
            model: Counterparty,
            as: 'counterparty',
            attributes: ['id', 'code', 'name', 'type', 'npwp']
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

const executeInboundStockPosting = async (order, actorId, transaction) => {
    const items = await InboundItem.findAll({
        where: { inbound_order_id: order.id },
        transaction
    });

    if (!items || items.length === 0) {
        throw createError('Transaksi Inbound tidak memiliki item barang untuk diposting.', 400);
    }

    const receivedDateStr = new Date(order.received_at).toISOString().slice(0, 10);
    let totalAddedUnitKg = 0;

    for (const item of items) {
        const stapel = await Stapel.findByPk(item.stapel_id, {
            transaction,
            lock: transaction.LOCK.UPDATE
        });
        if (!stapel) {
            throw createError(`Stapel pada item "${item.batch_code}" tidak ditemukan.`, 400);
        }

        if (stapel.status === 'LOCKED') {
            throw createError(`Stapel "${stapel.code}" sedang dikunci (LOCKED) dan tidak dapat menerima stok.`, 400);
        }

        const itemBags = Number(item.qty_bags);
        const itemKg = Number(item.net_weight_kg);

        // 1. Cari atau buat record stock_batches
        let batch = await StockBatch.findOne({
            where: {
                batch_code: item.batch_code,
                stapel_id: item.stapel_id,
                commodity_id: item.commodity_id,
                packaging_type_id: item.packaging_type_id
            },
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        if (batch) {
            const nextBatchBags = Number(batch.qty_bags) + itemBags;
            const nextBatchKg = Number((Number(batch.qty_kg) + itemKg).toFixed(2));
            await batch.update(
                {
                    qty_bags: nextBatchBags,
                    qty_kg: nextBatchKg,
                    expired_date: item.expired_date || batch.expired_date,
                    status: batch.status === 'DEPLETED' ? 'AVAILABLE' : batch.status
                },
                {
                    transaction,
                    auditCtx: { actorId }
                }
            );
        } else {
            batch = await StockBatch.create(
                {
                    batch_code: item.batch_code,
                    stapel_id: item.stapel_id,
                    commodity_id: item.commodity_id,
                    packaging_type_id: item.packaging_type_id,
                    counterparty_id: order.counterparty_id,
                    received_date: receivedDateStr,
                    expired_date: item.expired_date || null,
                    qty_bags: itemBags,
                    qty_kg: itemKg,
                    quality_status: 'PASSED',
                    status: 'AVAILABLE'
                },
                {
                    transaction,
                    auditCtx: { actorId }
                }
            );
        }

        // 2. Update stok & status stapel
        const nextStapelBags = Number(stapel.current_stock_bags || 0) + itemBags;
        const nextStapelKg = Number((Number(stapel.current_stock_kg || 0) + itemKg).toFixed(2));
        const nextStapelStatus = computeStapelStatusAfterAdd(stapel, nextStapelKg, nextStapelBags);

        await stapel.update(
            {
                current_stock_bags: nextStapelBags,
                current_stock_kg: nextStapelKg,
                status: nextStapelStatus
            },
            {
                transaction,
                auditCtx: { actorId }
            }
        );

        totalAddedUnitKg = Number((totalAddedUnitKg + itemKg).toFixed(2));
    }

    // 3. Update stok unit gudang penerima
    const unit = await WarehouseUnit.findByPk(order.warehouse_unit_id, {
        transaction,
        lock: transaction.LOCK.UPDATE
    });
    if (!unit) {
        throw createError('Unit gudang penerima tidak ditemukan saat posting stok.', 400);
    }

    const nextUnitKg = Number((Number(unit.current_stock_kg || 0) + totalAddedUnitKg).toFixed(2));
    await unit.update(
        {
            current_stock_kg: nextUnitKg
        },
        {
            transaction,
            auditCtx: { actorId }
        }
    );

    // 4. Ubah status inbound_orders jadi POSTED
    const now = new Date();
    await order.update(
        {
            status: 'POSTED',
            posted_at: now,
            posted_by: actorId || order.approved_by || order.processed_by
        },
        {
            transaction,
            auditCtx: { actorId }
        }
    );
};

const createInboundOrderService = async (payload, auditCtx = {}) => {
    const docNumber = String(payload.doc_number || '').trim().toUpperCase();
    const vehiclePlate = String(payload.vehicle_plate || '').trim().toUpperCase();
    const driverName = String(payload.driver_name || '').trim();

    if (!docNumber) throw createError('Nomor dokumen penerimaan (doc_number) wajib diisi.', 400);
    if (!payload.bulog_branch_id) throw createError('Kancab BULOG (bulog_branch_id) wajib diisi.', 400);
    if (!payload.complex_id) throw createError('Kompleks tujuan (complex_id) wajib diisi.', 400);
    if (!payload.warehouse_unit_id) throw createError('Unit gudang penerima (warehouse_unit_id) wajib diisi.', 400);
    if (!payload.counterparty_id) throw createError('Rekanan pemasok (counterparty_id) wajib diisi.', 400);
    if (!vehiclePlate) throw createError('Nomor polisi armada (vehicle_plate) wajib diisi.', 400);
    if (!driverName) throw createError('Nama sopir (driver_name) wajib diisi.', 400);

    const processedBy = payload.processed_by || auditCtx.actorId;
    if (!processedBy) {
        throw createError('Petugas pemroses (processed_by) wajib diisi.', 400);
    }

    const receivedAt = parseDateTime(payload.received_at, 'waktu kedatangan (received_at)');
    const processedAt = parseDateTime(payload.processed_at, 'waktu proses (processed_at)', true) || new Date();

    const existingDoc = await InboundOrder.findOne({ where: { doc_number: docNumber } });
    if (existingDoc) {
        throw createError(`Nomor dokumen Inbound "${docNumber}" sudah digunakan.`, 400);
    }

    const createdId = await sequelize.transaction(async (transaction) => {
        await validateHeaderForeignKeys(
            {
                bulog_branch_id: payload.bulog_branch_id,
                complex_id: payload.complex_id,
                warehouse_unit_id: payload.warehouse_unit_id,
                counterparty_id: payload.counterparty_id,
                processed_by: processedBy
            },
            transaction
        );

        const validatedItems = await normalizeAndValidateItems(payload.items, transaction);

        const order = await InboundOrder.create(
            {
                doc_number: docNumber,
                bulog_branch_id: payload.bulog_branch_id,
                complex_id: payload.complex_id,
                warehouse_unit_id: payload.warehouse_unit_id,
                counterparty_id: payload.counterparty_id,
                vehicle_plate: vehiclePlate,
                driver_name: driverName,
                received_at: receivedAt,
                qc_notes: payload.qc_notes !== undefined && payload.qc_notes !== null && String(payload.qc_notes).trim() !== ''
                    ? String(payload.qc_notes).trim()
                    : null,
                processed_by: processedBy,
                processed_at: processedAt,
                approval_status: 'PENDING',
                status: 'DRAFT'
            },
            { transaction, auditCtx }
        );

        const itemRows = validatedItems.map((it) => ({
            ...it,
            inbound_order_id: order.id
        }));

        await InboundItem.bulkCreate(itemRows, {
            transaction,
            auditCtx
        });

        return order.id;
    });

    return getInboundOrderByIdService(createdId);
};

const getAllInboundOrdersService = async (query = {}) => {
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
                { vehicle_plate: { [Op.like]: `%${keyword}%` } },
                { driver_name: { [Op.like]: `%${keyword}%` } },
                { qc_notes: { [Op.like]: `%${keyword}%` } }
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
    if (query.counterparty_id) where.counterparty_id = query.counterparty_id;
    if (query.processed_by) where.processed_by = query.processed_by;
    if (query.approved_by) where.approved_by = query.approved_by;
    if (query.posted_by) where.posted_by = query.posted_by;

    if (query.received_from || query.received_to) {
        where.received_at = {};
        if (query.received_from) {
            where.received_at[Op.gte] = parseDateTime(query.received_from, 'received_from');
        }
        if (query.received_to) {
            where.received_at[Op.lte] = parseDateTime(query.received_to, 'received_to');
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

    const { count, rows } = await InboundOrder.findAndCountAll({
        where,
        include: getInboundIncludeOptions({
            stapelId: query.stapel_id || null,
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

const getInboundOrderByIdService = async (id) => {
    const order = await InboundOrder.findByPk(id, {
        include: getInboundIncludeOptions()
    });

    if (!order) {
        throw createError('Data transaksi Inbound tidak ditemukan.', 404);
    }

    return order;
};

const updateInboundOrderService = async (id, payload, auditCtx = {}) => {
    const existing = await InboundOrder.findByPk(id);
    if (!existing) {
        throw createError('Data transaksi Inbound tidak ditemukan.', 404);
    }

    if (existing.status === 'POSTED') {
        throw createError('Transaksi Inbound yang sudah POSTED tidak dapat diubah.', 400);
    }

    if (existing.status === 'CANCELLED') {
        throw createError('Transaksi Inbound yang sudah CANCELLED tidak dapat diubah.', 400);
    }

    const nextDocNumber = payload.doc_number !== undefined
        ? String(payload.doc_number).trim().toUpperCase()
        : existing.doc_number;

    if (!nextDocNumber) {
        throw createError('Nomor dokumen (doc_number) tidak boleh kosong.', 400);
    }

    if (nextDocNumber !== existing.doc_number) {
        const dup = await InboundOrder.findOne({
            where: { doc_number: nextDocNumber, id: { [Op.ne]: id } }
        });
        if (dup) {
            throw createError(`Nomor dokumen Inbound "${nextDocNumber}" sudah digunakan.`, 400);
        }
    }

    const nextBranchId = payload.bulog_branch_id !== undefined ? payload.bulog_branch_id : existing.bulog_branch_id;
    const nextComplexId = payload.complex_id !== undefined ? payload.complex_id : existing.complex_id;
    const nextUnitId = payload.warehouse_unit_id !== undefined ? payload.warehouse_unit_id : existing.warehouse_unit_id;
    const nextCounterpartyId = payload.counterparty_id !== undefined ? payload.counterparty_id : existing.counterparty_id;
    const nextProcessedBy = payload.processed_by !== undefined ? payload.processed_by : existing.processed_by;

    const nextVehiclePlate = payload.vehicle_plate !== undefined
        ? String(payload.vehicle_plate).trim().toUpperCase()
        : existing.vehicle_plate;
    const nextDriverName = payload.driver_name !== undefined
        ? String(payload.driver_name).trim()
        : existing.driver_name;
    const nextReceivedAt = payload.received_at !== undefined
        ? parseDateTime(payload.received_at, 'waktu kedatangan (received_at)')
        : existing.received_at;

    if (!nextVehiclePlate) throw createError('Nomor polisi armada (vehicle_plate) tidak boleh kosong.', 400);
    if (!nextDriverName) throw createError('Nama sopir (driver_name) tidak boleh kosong.', 400);

    await sequelize.transaction(async (transaction) => {
        await validateHeaderForeignKeys(
            {
                bulog_branch_id: nextBranchId,
                complex_id: nextComplexId,
                warehouse_unit_id: nextUnitId,
                counterparty_id: nextCounterpartyId,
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
                counterparty_id: nextCounterpartyId,
                vehicle_plate: nextVehiclePlate,
                driver_name: nextDriverName,
                received_at: nextReceivedAt,
                qc_notes: payload.qc_notes !== undefined
                    ? (payload.qc_notes && String(payload.qc_notes).trim() !== '' ? String(payload.qc_notes).trim() : null)
                    : existing.qc_notes,
                processed_by: nextProcessedBy,
                approval_status: existing.approval_status === 'REJECTED' ? 'PENDING' : existing.approval_status
            },
            { transaction, auditCtx }
        );

        if (Array.isArray(payload.items)) {
            const validatedItems = await normalizeAndValidateItems(payload.items, transaction);

            await InboundItem.destroy({
                where: { inbound_order_id: existing.id },
                transaction,
                auditCtx
            });

            await InboundItem.bulkCreate(
                validatedItems.map((it) => ({
                    ...it,
                    inbound_order_id: existing.id
                })),
                { transaction, auditCtx }
            );
        }
    });

    return getInboundOrderByIdService(id);
};

const approveInboundOrderService = async (id, payload = {}, file = null, auditCtx = {}) => {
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
        const order = await InboundOrder.findByPk(id, {
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        if (!order) {
            throw createError('Data transaksi Inbound tidak ditemukan.', 404);
        }

        if (order.status === 'POSTED') {
            throw createError('Transaksi Inbound yang sudah POSTED tidak dapat diubah status ACC-nya.', 400);
        }

        if (order.status === 'CANCELLED') {
            throw createError('Transaksi Inbound yang sudah CANCELLED tidak dapat di-ACC.', 400);
        }

        const updatePayload = {
            approval_status: approvalStatus,
            approved_by: approverId,
            approved_at: approvedAt,
            approval_notes: payload.approval_notes !== undefined && payload.approval_notes !== null && String(payload.approval_notes).trim() !== ''
                ? String(payload.approval_notes).trim()
                : order.approval_notes
        };

        if (docUrl) {
            updatePayload.approved_doc_url = docUrl;
            updatePayload.approved_doc_name = docName;
            updatePayload.approved_doc_uploaded_at = docUploadedAt;
            updatePayload.approved_doc_uploaded_by = docUploadedBy;
        }

        await order.update(updatePayload, { transaction, auditCtx });

        if (approvalStatus === 'APPROVED' && postImmediately) {
            await executeInboundStockPosting(order, auditCtx.actorId || approverId, transaction);
        }
    });

    return getInboundOrderByIdService(id);
};

const uploadInboundApprovedDocService = async (id, file, auditCtx = {}) => {
    if (!file) {
        throw createError('File bukti dokumen (document_file) wajib diunggah.', 400);
    }

    const order = await InboundOrder.findByPk(id);
    if (!order) {
        throw createError('Data transaksi Inbound tidak ditemukan.', 404);
    }

    const uploaderId = auditCtx.actorId || order.approved_by || order.processed_by || null;

    await order.update(
        {
            approved_doc_url: toPublicDocUrl(file),
            approved_doc_name: file.originalname,
            approved_doc_uploaded_at: new Date(),
            approved_doc_uploaded_by: uploaderId
        },
        { auditCtx }
    );

    return getInboundOrderByIdService(id);
};

const postInboundOrderService = async (id, payload = {}, auditCtx = {}) => {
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
        const order = await InboundOrder.findByPk(id, {
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        if (!order) {
            throw createError('Data transaksi Inbound tidak ditemukan.', 404);
        }

        if (order.status === 'POSTED') {
            throw createError('Transaksi Inbound ini sudah diposting ke stok sebelumnya.', 400);
        }

        if (order.status === 'CANCELLED') {
            throw createError('Transaksi Inbound yang sudah CANCELLED tidak dapat diposting.', 400);
        }

        if (order.approval_status !== 'APPROVED') {
            throw createError('Transaksi Inbound belum di-ACC Kagud (approval_status harus APPROVED) sebelum diposting ke stok.', 400);
        }

        if (requireDoc && !order.approved_doc_url) {
            throw createError('Bukti dokumen bertanda tangan/stempel (approved_doc_url) wajib diunggah sebelum posting stok.', 400);
        }

        await executeInboundStockPosting(order, posterId, transaction);
    });

    return getInboundOrderByIdService(id);
};

const cancelInboundOrderService = async (id, payload = {}, auditCtx = {}) => {
    const order = await InboundOrder.findByPk(id);
    if (!order) {
        throw createError('Data transaksi Inbound tidak ditemukan.', 404);
    }

    if (order.status === 'POSTED') {
        throw createError('Transaksi Inbound yang sudah POSTED tidak dapat dibatalkan begitu saja.', 400);
    }

    await order.update(
        {
            status: 'CANCELLED',
            approval_notes: payload.reason || payload.approval_notes || order.approval_notes
        },
        { auditCtx }
    );

    return getInboundOrderByIdService(id);
};

const deleteInboundOrderService = async (id, auditCtx = {}) => {
    const order = await InboundOrder.findByPk(id);
    if (!order) {
        throw createError('Data transaksi Inbound tidak ditemukan.', 404);
    }

    if (order.status === 'POSTED') {
        throw createError('Transaksi Inbound yang sudah POSTED tidak dapat dihapus.', 400);
    }

    await sequelize.transaction(async (transaction) => {
        await InboundItem.destroy({
            where: { inbound_order_id: order.id },
            transaction,
            auditCtx
        });
        await order.destroy({ transaction, auditCtx });
    });

    return {
        message: 'Data transaksi Inbound berhasil dihapus'
    };
};

module.exports = {
    createInboundOrderService,
    getAllInboundOrdersService,
    getInboundOrderByIdService,
    updateInboundOrderService,
    approveInboundOrderService,
    uploadInboundApprovedDocService,
    postInboundOrderService,
    cancelInboundOrderService,
    deleteInboundOrderService
};
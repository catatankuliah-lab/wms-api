const { Op } = require('sequelize');
const {
    StockBatch,
    Stapel,
    WarehouseZone,
    WarehouseUnit,
    Commodity,
    PackagingType,
    Counterparty
} = require('../models');

const ALLOWED_QUALITY_STATUSES = ['PASSED', 'HOLD', 'REJECTED'];
const ALLOWED_STATUSES = ['AVAILABLE', 'RESERVED', 'DEPLETED', 'LOCKED'];
const ALLOWED_SORT_FIELDS = [
    'batch_code',
    'received_date',
    'expired_date',
    'qty_bags',
    'qty_kg',
    'quality_status',
    'status',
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

const parseNonNegativeInt = (value, fieldLabel, allowNull = false) => {
    if (value === undefined || value === null || value === '') {
        if (allowNull) return null;
        throw createError(`${fieldLabel} wajib diisi.`, 400);
    }
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 0) {
        throw createError(`Nilai ${fieldLabel} harus berupa bilangan bulat >= 0.`, 400);
    }
    return parsed;
};

const parseNonNegativeDecimal = (value, fieldLabel, allowNull = false) => {
    if (value === undefined || value === null || value === '') {
        if (allowNull) return null;
        throw createError(`${fieldLabel} wajib diisi.`, 400);
    }
    const parsed = Number(value);
    if (Number.isNaN(parsed) || parsed < 0) {
        throw createError(`Nilai ${fieldLabel} harus berupa angka >= 0.`, 400);
    }
    return parsed;
};

const validateForeignKeys = async ({
    stapel_id,
    commodity_id,
    packaging_type_id,
    counterparty_id
}) => {
    if (stapel_id !== undefined) {
        if (!stapel_id) throw createError('Stapel (stapel_id) wajib diisi.', 400);
        const stapel = await Stapel.findByPk(stapel_id);
        if (!stapel) throw createError('Stapel (stapel_id) tidak ditemukan.', 400);
    }

    if (commodity_id !== undefined) {
        if (!commodity_id) throw createError('Komoditi (commodity_id) wajib diisi.', 400);
        const commodity = await Commodity.findByPk(commodity_id);
        if (!commodity) throw createError('Komoditi (commodity_id) tidak ditemukan.', 400);
    }

    if (packaging_type_id !== undefined) {
        if (!packaging_type_id) throw createError('Jenis kemasan (packaging_type_id) wajib diisi.', 400);
        const packaging = await PackagingType.findByPk(packaging_type_id);
        if (!packaging) throw createError('Jenis kemasan (packaging_type_id) tidak ditemukan.', 400);
    }

    if (counterparty_id !== undefined) {
        if (!counterparty_id) throw createError('Rekanan pemasok (counterparty_id) wajib diisi.', 400);
        const counterparty = await Counterparty.findByPk(counterparty_id);
        if (!counterparty) throw createError('Rekanan (counterparty_id) tidak ditemukan.', 400);
    }
};

const getBatchIncludeOptions = ({ zoneId = null, warehouseUnitId = null } = {}) => {
    const unitInclude = {
        model: WarehouseUnit,
        as: 'warehouseUnit',
        attributes: ['id', 'code', 'name', 'complex_id', 'status']
    };

    const zoneInclude = {
        model: WarehouseZone,
        as: 'zone',
        attributes: ['id', 'code', 'name', 'purpose', 'warehouse_unit_id'],
        include: [unitInclude]
    };

    if (warehouseUnitId) {
        zoneInclude.where = { warehouse_unit_id: warehouseUnitId };
        zoneInclude.required = true;
    }

    const stapelInclude = {
        model: Stapel,
        as: 'stapel',
        attributes: ['id', 'code', 'name', 'zone_id', 'grid_row', 'grid_col', 'status'],
        include: [zoneInclude]
    };

    if (zoneId || warehouseUnitId) {
        if (zoneId) {
            stapelInclude.where = { zone_id: zoneId };
        }
        stapelInclude.required = true;
    }

    return [
        stapelInclude,
        {
            model: Commodity,
            as: 'commodity',
            attributes: ['id', 'code', 'name', 'category', 'base_unit', 'shelf_life_days']
        },
        {
            model: PackagingType,
            as: 'packagingType',
            attributes: ['id', 'code', 'name', 'weight_kg']
        },
        {
            model: Counterparty,
            as: 'counterparty',
            attributes: ['id', 'code', 'name', 'type']
        }
    ];
};

const createStockBatchService = async (payload, auditCtx = {}) => {
    const batchCode = String(payload.batch_code || '').trim().toUpperCase();
    const qualityStatus = payload.quality_status !== undefined && String(payload.quality_status).trim() !== ''
        ? String(payload.quality_status).trim().toUpperCase()
        : 'PASSED';
    const status = payload.status !== undefined && String(payload.status).trim() !== ''
        ? String(payload.status).trim().toUpperCase()
        : 'AVAILABLE';

    if (!batchCode) {
        throw createError('Kode batch (batch_code) wajib diisi.', 400);
    }

    if (!ALLOWED_QUALITY_STATUSES.includes(qualityStatus)) {
        throw createError(
            `Status mutu (quality_status) "${qualityStatus}" tidak valid. Gunakan: ${ALLOWED_QUALITY_STATUSES.join(', ')}.`,
            400
        );
    }

    if (!ALLOWED_STATUSES.includes(status)) {
        throw createError(
            `Status batch "${status}" tidak valid. Gunakan: ${ALLOWED_STATUSES.join(', ')}.`,
            400
        );
    }

    await validateForeignKeys({
        stapel_id: payload.stapel_id,
        commodity_id: payload.commodity_id,
        packaging_type_id: payload.packaging_type_id,
        counterparty_id: payload.counterparty_id
    });

    const receivedDate = parseDateOnly(payload.received_date, 'tanggal masuk (received_date)');
    const expiredDate = parseDateOnly(payload.expired_date, 'tanggal kadaluarsa (expired_date)', true);

    if (expiredDate && expiredDate < receivedDate) {
        throw createError('Tanggal kadaluarsa (expired_date) tidak boleh lebih awal dari tanggal masuk (received_date).', 400);
    }

    const qtyBags = payload.qty_bags !== undefined && payload.qty_bags !== ''
        ? parseNonNegativeInt(payload.qty_bags, 'jumlah kemasan (qty_bags)')
        : 0;

    const qtyKg = payload.qty_kg !== undefined && payload.qty_kg !== ''
        ? parseNonNegativeDecimal(payload.qty_kg, 'berat bersih (qty_kg)')
        : 0;

    const created = await StockBatch.create(
        {
            batch_code: batchCode,
            stapel_id: payload.stapel_id,
            commodity_id: payload.commodity_id,
            packaging_type_id: payload.packaging_type_id,
            counterparty_id: payload.counterparty_id,
            received_date: receivedDate,
            expired_date: expiredDate,
            qty_bags: qtyBags,
            qty_kg: qtyKg,
            quality_status: qualityStatus,
            status
        },
        { auditCtx }
    );

    return getStockBatchByIdService(created.id);
};

const getAllStockBatchesService = async (query = {}) => {
    const page = Math.max(parseInt(query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 200);
    const offset = (page - 1) * limit;

    const where = {};
    const andConditions = [];

    // 1. Pencarian bebas (batch_code)
    const keyword = query.search ? String(query.search).trim() : '';
    if (keyword) {
        where.batch_code = { [Op.like]: `%${keyword}%` };
    }

    // 2. Filter kode batch spesifik
    if (query.batch_code) {
        where.batch_code = String(query.batch_code).trim().toUpperCase();
    }

    // 3. Filter relasi langsung
    if (query.stapel_id) {
        where.stapel_id = query.stapel_id;
    }

    if (query.commodity_id) {
        where.commodity_id = query.commodity_id;
    }

    if (query.packaging_type_id) {
        where.packaging_type_id = query.packaging_type_id;
    }

    if (query.counterparty_id) {
        where.counterparty_id = query.counterparty_id;
    }

    // 4. Filter shortcut stok siap keluar (FIFO / FEFO picking)
    if (query.available_only === 'true' || query.available_only === '1') {
        where.status = 'AVAILABLE';
        where.quality_status = 'PASSED';
        andConditions.push({
            qty_kg: { [Op.gt]: 0 },
            qty_bags: { [Op.gt]: 0 }
        });
    } else {
        if (query.quality_status) {
            const qStatuses = String(query.quality_status)
                .split(',')
                .map((s) => s.trim().toUpperCase())
                .filter(Boolean);

            const invalidQ = qStatuses.filter((s) => !ALLOWED_QUALITY_STATUSES.includes(s));
            if (invalidQ.length > 0) {
                throw createError(`Filter quality_status tidak valid: ${invalidQ.join(', ')}`, 400);
            }

            where.quality_status = qStatuses.length > 1 ? { [Op.in]: qStatuses } : qStatuses[0];
        }

        if (query.status) {
            const statuses = String(query.status)
                .split(',')
                .map((s) => s.trim().toUpperCase())
                .filter(Boolean);

            const invalidS = statuses.filter((s) => !ALLOWED_STATUSES.includes(s));
            if (invalidS.length > 0) {
                throw createError(`Filter status tidak valid: ${invalidS.join(', ')}`, 400);
            }

            where.status = statuses.length > 1 ? { [Op.in]: statuses } : statuses[0];
        }

        if (query.has_stock !== undefined && query.has_stock !== '') {
            const hasStock = query.has_stock === 'true' || query.has_stock === '1';
            if (hasStock) {
                andConditions.push({
                    [Op.or]: [
                        { qty_kg: { [Op.gt]: 0 } },
                        { qty_bags: { [Op.gt]: 0 } }
                    ]
                });
            } else {
                andConditions.push({
                    qty_kg: { [Op.lte]: 0 },
                    qty_bags: { [Op.lte]: 0 }
                });
            }
        }
    }

    // 5. Filter rentang tanggal masuk (received_date — FIFO)
    if (query.received_from || query.received_to) {
        where.received_date = {};
        if (query.received_from) {
            where.received_date[Op.gte] = parseDateOnly(query.received_from, 'received_from');
        }
        if (query.received_to) {
            where.received_date[Op.lte] = parseDateOnly(query.received_to, 'received_to');
        }
    }

    // 6. Filter rentang tanggal kadaluarsa (expired_date — FEFO) & expiring_in_days
    if (query.expiring_in_days !== undefined && query.expiring_in_days !== '') {
        const days = parseInt(query.expiring_in_days, 10);
        if (Number.isNaN(days) || days < 0) {
            throw createError('Nilai expiring_in_days harus berupa angka >= 0.', 400);
        }
        const today = new Date();
        const target = new Date();
        target.setDate(today.getDate() + days);

        const formatYmd = (d) => d.toISOString().slice(0, 10);
        where.expired_date = {
            [Op.ne]: null,
            [Op.gte]: formatYmd(today),
            [Op.lte]: formatYmd(target)
        };
    } else if (query.expired_from || query.expired_to) {
        where.expired_date = {};
        if (query.expired_from) {
            where.expired_date[Op.gte] = parseDateOnly(query.expired_from, 'expired_from');
        }
        if (query.expired_to) {
            where.expired_date[Op.lte] = parseDateOnly(query.expired_to, 'expired_to');
        }
    }

    // 7. Filter rentang berat bersih (qty_kg)
    if (
        (query.min_qty_kg !== undefined && query.min_qty_kg !== '') ||
        (query.max_qty_kg !== undefined && query.max_qty_kg !== '')
    ) {
        where.qty_kg = {};
        if (query.min_qty_kg !== undefined && query.min_qty_kg !== '') {
            const minKg = Number(query.min_qty_kg);
            if (!Number.isNaN(minKg)) {
                where.qty_kg[Op.gte] = minKg;
            }
        }
        if (query.max_qty_kg !== undefined && query.max_qty_kg !== '') {
            const maxKg = Number(query.max_qty_kg);
            if (!Number.isNaN(maxKg)) {
                where.qty_kg[Op.lte] = maxKg;
            }
        }
    }

    if (andConditions.length > 0) {
        where[Op.and] = andConditions;
    }

    // 8. Sorting (mendukung mode FIFO / FEFO atau kolom dinamis)
    let order;
    const allocationMethod = query.allocation_method
        ? String(query.allocation_method).trim().toUpperCase()
        : '';

    if (allocationMethod === 'FIFO') {
        order = [['received_date', 'ASC'], ['created_at', 'ASC']];
    } else if (allocationMethod === 'FEFO') {
        order = [['expired_date', 'ASC'], ['received_date', 'ASC'], ['created_at', 'ASC']];
    } else {
        const sortBy = ALLOWED_SORT_FIELDS.includes(query.sort_by) ? query.sort_by : 'received_date';
        const sortOrder = String(query.sort_order).toUpperCase() === 'DESC' ? 'DESC' : 'ASC';
        order = [[sortBy, sortOrder]];
    }

    const { count, rows } = await StockBatch.findAndCountAll({
        where,
        include: getBatchIncludeOptions({
            zoneId: query.zone_id || null,
            warehouseUnitId: query.warehouse_unit_id || null
        }),
        order,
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

const getStockBatchByIdService = async (id) => {
    const batch = await StockBatch.findByPk(id, {
        include: getBatchIncludeOptions()
    });

    if (!batch) {
        throw createError('Data batch stok tidak ditemukan.', 404);
    }

    return batch;
};

const updateStockBatchService = async (id, payload, auditCtx = {}) => {
    const batch = await StockBatch.findByPk(id);
    if (!batch) {
        throw createError('Data batch stok tidak ditemukan.', 404);
    }

    const nextBatchCode = payload.batch_code !== undefined
        ? String(payload.batch_code).trim().toUpperCase()
        : batch.batch_code;

    const nextQualityStatus = payload.quality_status !== undefined
        ? String(payload.quality_status).trim().toUpperCase()
        : batch.quality_status;

    const nextStatus = payload.status !== undefined
        ? String(payload.status).trim().toUpperCase()
        : batch.status;

    if (!nextBatchCode) {
        throw createError('Kode batch (batch_code) tidak boleh kosong.', 400);
    }

    if (!ALLOWED_QUALITY_STATUSES.includes(nextQualityStatus)) {
        throw createError(
            `Status mutu (quality_status) "${nextQualityStatus}" tidak valid. Gunakan: ${ALLOWED_QUALITY_STATUSES.join(', ')}.`,
            400
        );
    }

    if (!ALLOWED_STATUSES.includes(nextStatus)) {
        throw createError(
            `Status batch "${nextStatus}" tidak valid. Gunakan: ${ALLOWED_STATUSES.join(', ')}.`,
            400
        );
    }

    const nextStapelId = payload.stapel_id !== undefined ? payload.stapel_id : batch.stapel_id;
    const nextCommodityId = payload.commodity_id !== undefined ? payload.commodity_id : batch.commodity_id;
    const nextPackagingTypeId = payload.packaging_type_id !== undefined ? payload.packaging_type_id : batch.packaging_type_id;
    const nextCounterpartyId = payload.counterparty_id !== undefined ? payload.counterparty_id : batch.counterparty_id;

    await validateForeignKeys({
        stapel_id: nextStapelId,
        commodity_id: nextCommodityId,
        packaging_type_id: nextPackagingTypeId,
        counterparty_id: nextCounterpartyId
    });

    const nextReceivedDate = payload.received_date !== undefined
        ? parseDateOnly(payload.received_date, 'tanggal masuk (received_date)')
        : batch.received_date;

    const nextExpiredDate = payload.expired_date !== undefined
        ? parseDateOnly(payload.expired_date, 'tanggal kadaluarsa (expired_date)', true)
        : batch.expired_date;

    if (nextExpiredDate && nextExpiredDate < nextReceivedDate) {
        throw createError('Tanggal kadaluarsa (expired_date) tidak boleh lebih awal dari tanggal masuk (received_date).', 400);
    }

    const nextQtyBags = payload.qty_bags !== undefined
        ? parseNonNegativeInt(payload.qty_bags, 'jumlah kemasan (qty_bags)')
        : batch.qty_bags;

    const nextQtyKg = payload.qty_kg !== undefined
        ? parseNonNegativeDecimal(payload.qty_kg, 'berat bersih (qty_kg)')
        : Number(batch.qty_kg);

    await batch.update(
        {
            batch_code: nextBatchCode,
            stapel_id: nextStapelId,
            commodity_id: nextCommodityId,
            packaging_type_id: nextPackagingTypeId,
            counterparty_id: nextCounterpartyId,
            received_date: nextReceivedDate,
            expired_date: nextExpiredDate,
            qty_bags: nextQtyBags,
            qty_kg: nextQtyKg,
            quality_status: nextQualityStatus,
            status: nextStatus
        },
        { auditCtx }
    );

    return getStockBatchByIdService(id);
};

const deleteStockBatchService = async (id, auditCtx = {}) => {
    const batch = await StockBatch.findByPk(id);
    if (!batch) {
        throw createError('Data batch stok tidak ditemukan.', 404);
    }

    if (Number(batch.qty_kg) > 0 || Number(batch.qty_bags) > 0) {
        throw createError('Tidak dapat menghapus batch stok yang masih memiliki sisa kuantitas aktif.', 400);
    }

    await batch.destroy({ auditCtx });

    return {
        message: 'Data batch stok berhasil dihapus'
    };
};

module.exports = {
    createStockBatchService,
    getAllStockBatchesService,
    getStockBatchByIdService,
    updateStockBatchService,
    deleteStockBatchService
};
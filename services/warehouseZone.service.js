const { Op } = require('sequelize');
const { WarehouseZone, WarehouseUnit } = require('../models');

const ALLOWED_PURPOSES = ['STORAGE', 'QC_QUARANTINE', 'FUMIGATION', 'DISPATCH'];
const ALLOWED_STATUSES = ['ACTIVE', 'MAINTENANCE', 'INACTIVE'];
const ALLOWED_SORT_FIELDS = [
    'code',
    'name',
    'purpose',
    'status',
    'max_capacity_kg',
    'created_at',
    'updated_at'
];

const createError = (message, statusCode = 400) => {
    const err = new Error(message);
    err.statusCode = statusCode;
    return err;
};

const parseNullableCapacity = (value) => {
    if (value === undefined || value === null || value === '') {
        return null;
    }
    const parsed = Number(value);
    if (Number.isNaN(parsed) || parsed < 0) {
        throw createError('Kapasitas zona (max_capacity_kg) harus berupa angka >= 0.', 400);
    }
    return parsed;
};

const validateWarehouseUnit = async (warehouseUnitId) => {
    if (!warehouseUnitId) {
        throw createError('Unit gudang induk (warehouse_unit_id) wajib diisi.', 400);
    }
    const unit = await WarehouseUnit.findByPk(warehouseUnitId);
    if (!unit) {
        throw createError('Unit gudang induk (warehouse_unit_id) tidak ditemukan.', 400);
    }
    return unit;
};

const checkDuplicateZoneCode = async (warehouseUnitId, code, excludeId = null) => {
    const where = {
        warehouse_unit_id: warehouseUnitId,
        code
    };
    if (excludeId) {
        where.id = { [Op.ne]: excludeId };
    }

    const existing = await WarehouseZone.findOne({ where });
    if (existing) {
        throw createError(`Kode zona "${code}" sudah digunakan pada unit gudang ini.`, 400);
    }
};

const getZoneIncludeOptions = () => ([
    {
        model: WarehouseUnit,
        as: 'warehouseUnit',
        attributes: ['id', 'code', 'name', 'complex_id', 'max_capacity_kg', 'status']
    }
]);

const createWarehouseZoneService = async (payload, auditCtx = {}) => {
    const code = String(payload.code || '').trim().toUpperCase();
    const name = String(payload.name || '').trim();
    const purpose = payload.purpose !== undefined && String(payload.purpose).trim() !== ''
        ? String(payload.purpose).trim().toUpperCase()
        : 'STORAGE';
    const status = payload.status !== undefined && String(payload.status).trim() !== ''
        ? String(payload.status).trim().toUpperCase()
        : 'ACTIVE';

    if (!payload.warehouse_unit_id) {
        throw createError('Unit gudang induk (warehouse_unit_id) wajib diisi.', 400);
    }

    if (!code) {
        throw createError('Kode zona (code) wajib diisi.', 400);
    }

    if (!name) {
        throw createError('Nama zona (name) wajib diisi.', 400);
    }

    if (!ALLOWED_PURPOSES.includes(purpose)) {
        throw createError(`Fungsi zona (purpose) "${purpose}" tidak valid. Gunakan: ${ALLOWED_PURPOSES.join(', ')}.`, 400);
    }

    if (!ALLOWED_STATUSES.includes(status)) {
        throw createError(`Status zona "${status}" tidak valid. Gunakan: ${ALLOWED_STATUSES.join(', ')}.`, 400);
    }

    await validateWarehouseUnit(payload.warehouse_unit_id);
    await checkDuplicateZoneCode(payload.warehouse_unit_id, code);

    const maxCapacityKg = parseNullableCapacity(payload.max_capacity_kg);

    const created = await WarehouseZone.create(
        {
            warehouse_unit_id: payload.warehouse_unit_id,
            code,
            name,
            purpose,
            max_capacity_kg: maxCapacityKg,
            status
        },
        { auditCtx }
    );

    return getWarehouseZoneByIdService(created.id);
};

const getAllWarehouseZonesService = async (query = {}) => {
    const page = Math.max(parseInt(query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 100);
    const offset = (page - 1) * limit;

    const where = {};

    // 1. Pencarian kata kunci (code, name)
    const keyword = query.search ? String(query.search).trim() : '';
    if (keyword) {
        where[Op.or] = [
            { code: { [Op.like]: `%${keyword}%` } },
            { name: { [Op.like]: `%${keyword}%` } }
        ];
    }

    // 2. Filter kode zona spesifik
    if (query.code) {
        where.code = String(query.code).trim().toUpperCase();
    }

    // 3. Filter unit gudang induk
    if (query.warehouse_unit_id) {
        where.warehouse_unit_id = query.warehouse_unit_id;
    }

    // 4. Filter fungsi zona (1 atau multi nilai dipisah koma)
    if (query.purpose) {
        const purposes = String(query.purpose)
            .split(',')
            .map((p) => p.trim().toUpperCase())
            .filter(Boolean);

        const invalidPurposes = purposes.filter((p) => !ALLOWED_PURPOSES.includes(p));
        if (invalidPurposes.length > 0) {
            throw createError(`Filter purpose tidak valid: ${invalidPurposes.join(', ')}`, 400);
        }

        where.purpose = purposes.length > 1 ? { [Op.in]: purposes } : purposes[0];
    }

    // 5. Filter status zona (1 atau multi nilai dipisah koma)
    if (query.status) {
        const statuses = String(query.status)
            .split(',')
            .map((s) => s.trim().toUpperCase())
            .filter(Boolean);

        const invalidStatuses = statuses.filter((s) => !ALLOWED_STATUSES.includes(s));
        if (invalidStatuses.length > 0) {
            throw createError(`Filter status tidak valid: ${invalidStatuses.join(', ')}`, 400);
        }

        where.status = statuses.length > 1 ? { [Op.in]: statuses } : statuses[0];
    }

    // 6. Filter ketersediaan & rentang kapasitas zona (kg)
    if (query.has_capacity_limit !== undefined && query.has_capacity_limit !== '') {
        const hasCap = query.has_capacity_limit === 'true' || query.has_capacity_limit === '1';
        where.max_capacity_kg = hasCap ? { [Op.ne]: null } : { [Op.is]: null };
    }

    if (
        (query.min_capacity_kg !== undefined && query.min_capacity_kg !== '') ||
        (query.max_capacity_kg !== undefined && query.max_capacity_kg !== '')
    ) {
        where.max_capacity_kg = {
            ...(typeof where.max_capacity_kg === 'object' ? where.max_capacity_kg : {})
        };
        if (query.min_capacity_kg !== undefined && query.min_capacity_kg !== '') {
            const minCap = Number(query.min_capacity_kg);
            if (!Number.isNaN(minCap)) {
                where.max_capacity_kg[Op.gte] = minCap;
            }
        }
        if (query.max_capacity_kg !== undefined && query.max_capacity_kg !== '') {
            const maxCap = Number(query.max_capacity_kg);
            if (!Number.isNaN(maxCap)) {
                where.max_capacity_kg[Op.lte] = maxCap;
            }
        }
    }

    // 7. Filter rentang tanggal pembuatan (created_at)
    if (query.start_date || query.end_date) {
        where.created_at = {};
        if (query.start_date) {
            where.created_at[Op.gte] = new Date(`${query.start_date}T00:00:00.000+07:00`);
        }
        if (query.end_date) {
            where.created_at[Op.lte] = new Date(`${query.end_date}T23:59:59.999+07:00`);
        }
    }

    const sortBy = ALLOWED_SORT_FIELDS.includes(query.sort_by) ? query.sort_by : 'created_at';
    const sortOrder = String(query.sort_order).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const { count, rows } = await WarehouseZone.findAndCountAll({
        where,
        include: getZoneIncludeOptions(),
        order: [[sortBy, sortOrder]],
        limit,
        offset
    });

    return {
        data: rows,
        totalData: count,
        totalPages: Math.ceil(count / limit),
        currentPage: page
    };
};

const getWarehouseZoneByIdService = async (id) => {
    const zone = await WarehouseZone.findByPk(id, {
        include: getZoneIncludeOptions()
    });

    if (!zone) {
        throw createError('Data zona gudang tidak ditemukan.', 404);
    }

    return zone;
};

const updateWarehouseZoneService = async (id, payload, auditCtx = {}) => {
    const zone = await WarehouseZone.findByPk(id);
    if (!zone) {
        throw createError('Data zona gudang tidak ditemukan.', 404);
    }

    const nextUnitId = payload.warehouse_unit_id !== undefined
        ? payload.warehouse_unit_id
        : zone.warehouse_unit_id;

    const nextCode = payload.code !== undefined
        ? String(payload.code).trim().toUpperCase()
        : zone.code;

    const nextName = payload.name !== undefined
        ? String(payload.name).trim()
        : zone.name;

    const nextPurpose = payload.purpose !== undefined
        ? String(payload.purpose).trim().toUpperCase()
        : zone.purpose;

    const nextStatus = payload.status !== undefined
        ? String(payload.status).trim().toUpperCase()
        : zone.status;

    if (!nextCode) {
        throw createError('Kode zona (code) tidak boleh kosong.', 400);
    }

    if (!nextName) {
        throw createError('Nama zona (name) tidak boleh kosong.', 400);
    }

    if (!ALLOWED_PURPOSES.includes(nextPurpose)) {
        throw createError(`Fungsi zona (purpose) "${nextPurpose}" tidak valid. Gunakan: ${ALLOWED_PURPOSES.join(', ')}.`, 400);
    }

    if (!ALLOWED_STATUSES.includes(nextStatus)) {
        throw createError(`Status zona "${nextStatus}" tidak valid. Gunakan: ${ALLOWED_STATUSES.join(', ')}.`, 400);
    }

    await validateWarehouseUnit(nextUnitId);

    if (nextUnitId !== zone.warehouse_unit_id || nextCode !== zone.code) {
        await checkDuplicateZoneCode(nextUnitId, nextCode, id);
    }

    const nextMaxCapacityKg = payload.max_capacity_kg !== undefined
        ? parseNullableCapacity(payload.max_capacity_kg)
        : zone.max_capacity_kg;

    await zone.update(
        {
            warehouse_unit_id: nextUnitId,
            code: nextCode,
            name: nextName,
            purpose: nextPurpose,
            max_capacity_kg: nextMaxCapacityKg,
            status: nextStatus
        },
        { auditCtx }
    );

    return getWarehouseZoneByIdService(id);
};

const deleteWarehouseZoneService = async (id, auditCtx = {}) => {
    const zone = await WarehouseZone.findByPk(id);
    if (!zone) {
        throw createError('Data zona gudang tidak ditemukan.', 404);
    }

    await zone.destroy({ auditCtx });

    return {
        message: 'Data zona gudang berhasil dihapus'
    };
};

module.exports = {
    createWarehouseZoneService,
    getAllWarehouseZonesService,
    getWarehouseZoneByIdService,
    updateWarehouseZoneService,
    deleteWarehouseZoneService
};
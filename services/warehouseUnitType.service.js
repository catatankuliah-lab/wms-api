const { Op } = require('sequelize');
const { WarehouseUnitType } = require('../models');

const ALLOWED_SORT_FIELDS = [
    'code',
    'name',
    'default_max_capacity_kg',
    'default_max_bags',
    'loading_dock_count',
    'has_weighbridge',
    'created_at',
    'updated_at'
];

const createError = (message, statusCode = 400) => {
    const err = new Error(message);
    err.statusCode = statusCode;
    return err;
};

const parseNullableNumber = (value, fieldLabel) => {
    if (value === undefined || value === null || value === '') {
        return null;
    }
    const parsed = Number(value);
    if (Number.isNaN(parsed) || parsed < 0) {
        throw createError(`Nilai ${fieldLabel} harus berupa angka >= 0.`, 400);
    }
    return parsed;
};

const parseBooleanFlag = (value) => {
    if (value === true || value === 1 || value === '1' || String(value).toLowerCase() === 'true') {
        return 1;
    }
    return 0;
};

const createWarehouseUnitTypeService = async (payload, auditCtx = {}) => {
    const code = String(payload.code || '').trim().toUpperCase();
    const name = String(payload.name || '').trim();

    if (!code) {
        throw createError('Kode tipe unit gudang (code) wajib diisi.', 400);
    }

    if (!name) {
        throw createError('Nama tipe unit gudang (name) wajib diisi.', 400);
    }

    const defaultMaxCapacityKg = parseNullableNumber(
        payload.default_max_capacity_kg,
        'kapasitas default (default_max_capacity_kg)'
    );
    if (defaultMaxCapacityKg === null || defaultMaxCapacityKg <= 0) {
        throw createError('Kapasitas default (default_max_capacity_kg) wajib diisi dan harus lebih dari 0.', 400);
    }

    const existingCode = await WarehouseUnitType.findOne({ where: { code } });
    if (existingCode) {
        throw createError(`Kode tipe unit gudang "${code}" sudah digunakan.`, 400);
    }

    const lengthM = parseNullableNumber(payload.length_m, 'panjang bangunan (length_m)');
    const widthM = parseNullableNumber(payload.width_m, 'lebar bangunan (width_m)');
    const heightM = parseNullableNumber(payload.height_m, 'tinggi bangunan (height_m)');
    const defaultMaxBags = parseNullableNumber(payload.default_max_bags, 'estimasi kapasitas kemasan (default_max_bags)');
    const loadingDockCount = payload.loading_dock_count !== undefined && payload.loading_dock_count !== ''
        ? parseNullableNumber(payload.loading_dock_count, 'jumlah pintu muat/bongkar (loading_dock_count)')
        : 0;

    const created = await WarehouseUnitType.create(
        {
            code,
            name,
            length_m: lengthM,
            width_m: widthM,
            height_m: heightM,
            default_max_capacity_kg: defaultMaxCapacityKg,
            default_max_bags: defaultMaxBags !== null ? Math.floor(defaultMaxBags) : null,
            has_weighbridge: parseBooleanFlag(payload.has_weighbridge),
            loading_dock_count: Math.floor(loadingDockCount),
            description: payload.description ?? null
        },
        { auditCtx }
    );

    return created;
};

const getAllWarehouseUnitTypesService = async (query = {}) => {
    const page = Math.max(parseInt(query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 100);
    const offset = (page - 1) * limit;

    const where = {};

    // 1. Pencarian kata kunci (code, name, description)
    const keyword = query.search ? String(query.search).trim() : '';
    if (keyword) {
        where[Op.or] = [
            { code: { [Op.like]: `%${keyword}%` } },
            { name: { [Op.like]: `%${keyword}%` } },
            { description: { [Op.like]: `%${keyword}%` } }
        ];
    }

    // 2. Filter kode spesifik
    if (query.code) {
        where.code = String(query.code).trim().toUpperCase();
    }

    // 3. Filter kepemilikan jembatan timbang (1 / 0)
    if (query.has_weighbridge !== undefined && query.has_weighbridge !== '') {
        where.has_weighbridge = parseBooleanFlag(query.has_weighbridge);
    }

    // 4. Filter rentang kapasitas default (kg)
    if (
        (query.min_capacity_kg !== undefined && query.min_capacity_kg !== '') ||
        (query.max_capacity_kg !== undefined && query.max_capacity_kg !== '')
    ) {
        where.default_max_capacity_kg = {};
        if (query.min_capacity_kg !== undefined && query.min_capacity_kg !== '') {
            const minCap = Number(query.min_capacity_kg);
            if (!Number.isNaN(minCap)) {
                where.default_max_capacity_kg[Op.gte] = minCap;
            }
        }
        if (query.max_capacity_kg !== undefined && query.max_capacity_kg !== '') {
            const maxCap = Number(query.max_capacity_kg);
            if (!Number.isNaN(maxCap)) {
                where.default_max_capacity_kg[Op.lte] = maxCap;
            }
        }
    }

    // 5. Filter minimal jumlah pintu muat/bongkar
    if (query.min_loading_dock !== undefined && query.min_loading_dock !== '') {
        const minDock = parseInt(query.min_loading_dock, 10);
        if (!Number.isNaN(minDock)) {
            where.loading_dock_count = { [Op.gte]: minDock };
        }
    }

    // 6. Filter rentang tanggal pembuatan (created_at)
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

    const { count, rows } = await WarehouseUnitType.findAndCountAll({
        where,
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

const getWarehouseUnitTypeByIdService = async (id) => {
    const unitType = await WarehouseUnitType.findByPk(id);

    if (!unitType) {
        throw createError('Data tipe unit gudang tidak ditemukan.', 404);
    }

    return unitType;
};

const updateWarehouseUnitTypeService = async (id, payload, auditCtx = {}) => {
    const unitType = await WarehouseUnitType.findByPk(id);
    if (!unitType) {
        throw createError('Data tipe unit gudang tidak ditemukan.', 404);
    }

    const nextCode = payload.code !== undefined
        ? String(payload.code).trim().toUpperCase()
        : unitType.code;

    const nextName = payload.name !== undefined
        ? String(payload.name).trim()
        : unitType.name;

    if (!nextCode) {
        throw createError('Kode tipe unit gudang (code) tidak boleh kosong.', 400);
    }

    if (!nextName) {
        throw createError('Nama tipe unit gudang (name) tidak boleh kosong.', 400);
    }

    if (nextCode !== unitType.code) {
        const dupCode = await WarehouseUnitType.findOne({
            where: { code: nextCode, id: { [Op.ne]: id } }
        });
        if (dupCode) {
            throw createError(`Kode tipe unit gudang "${nextCode}" sudah digunakan.`, 400);
        }
    }

    let nextCapacityKg = unitType.default_max_capacity_kg;
    if (payload.default_max_capacity_kg !== undefined) {
        const parsedCap = parseNullableNumber(
            payload.default_max_capacity_kg,
            'kapasitas default (default_max_capacity_kg)'
        );
        if (parsedCap === null || parsedCap <= 0) {
            throw createError('Kapasitas default (default_max_capacity_kg) harus lebih dari 0.', 400);
        }
        nextCapacityKg = parsedCap;
    }

    const nextLengthM = payload.length_m !== undefined
        ? parseNullableNumber(payload.length_m, 'panjang bangunan (length_m)')
        : unitType.length_m;

    const nextWidthM = payload.width_m !== undefined
        ? parseNullableNumber(payload.width_m, 'lebar bangunan (width_m)')
        : unitType.width_m;

    const nextHeightM = payload.height_m !== undefined
        ? parseNullableNumber(payload.height_m, 'tinggi bangunan (height_m)')
        : unitType.height_m;

    let nextMaxBags = unitType.default_max_bags;
    if (payload.default_max_bags !== undefined) {
        const parsedBags = parseNullableNumber(payload.default_max_bags, 'estimasi kapasitas kemasan (default_max_bags)');
        nextMaxBags = parsedBags !== null ? Math.floor(parsedBags) : null;
    }

    let nextLoadingDock = unitType.loading_dock_count;
    if (payload.loading_dock_count !== undefined) {
        const parsedDock = parseNullableNumber(payload.loading_dock_count, 'jumlah pintu muat/bongkar (loading_dock_count)');
        nextLoadingDock = parsedDock !== null ? Math.floor(parsedDock) : 0;
    }

    await unitType.update(
        {
            code: nextCode,
            name: nextName,
            length_m: nextLengthM,
            width_m: nextWidthM,
            height_m: nextHeightM,
            default_max_capacity_kg: nextCapacityKg,
            default_max_bags: nextMaxBags,
            has_weighbridge: payload.has_weighbridge !== undefined
                ? parseBooleanFlag(payload.has_weighbridge)
                : unitType.has_weighbridge,
            loading_dock_count: nextLoadingDock,
            description: payload.description !== undefined ? payload.description : unitType.description
        },
        { auditCtx }
    );

    return unitType;
};

const deleteWarehouseUnitTypeService = async (id, auditCtx = {}) => {
    const unitType = await WarehouseUnitType.findByPk(id);
    if (!unitType) {
        throw createError('Data tipe unit gudang tidak ditemukan.', 404);
    }

    await unitType.destroy({ auditCtx });

    return {
        message: 'Data tipe unit gudang berhasil dihapus'
    };
};

module.exports = {
    createWarehouseUnitTypeService,
    getAllWarehouseUnitTypesService,
    getWarehouseUnitTypeByIdService,
    updateWarehouseUnitTypeService,
    deleteWarehouseUnitTypeService
};
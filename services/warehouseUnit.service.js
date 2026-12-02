const { Op } = require('sequelize');
const {
    WarehouseUnit,
    WarehouseComplex,
    WarehouseUnitType,
    BulogBranch,
    Region,
    User
} = require('../models');

const ALLOWED_STATUSES = ['ACTIVE', 'FULL', 'MAINTENANCE', 'INACTIVE'];
const ALLOWED_SORT_FIELDS = [
    'code',
    'name',
    'status',
    'max_capacity_kg',
    'current_stock_kg',
    'geofence_radius_m',
    'created_at',
    'updated_at'
];

const createError = (message, statusCode = 400) => {
    const err = new Error(message);
    err.statusCode = statusCode;
    return err;
};

const parseNonNegativeNumber = (value, fieldLabel, allowNull = false) => {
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

const parseCoordinate = (value, min, max, fieldLabel) => {
    if (value === undefined || value === null || value === '') {
        return null;
    }
    const parsed = Number(value);
    if (Number.isNaN(parsed) || parsed < min || parsed > max) {
        throw createError(`Nilai ${fieldLabel} harus berupa angka valid antara ${min} sampai ${max}.`, 400);
    }
    return parsed;
};

const validateForeignKeys = async ({
    complex_id,
    unit_type_id,
    bulog_branch_id,
    region_id,
    pic_user_id
}) => {
    if (complex_id !== undefined) {
        if (!complex_id) {
            throw createError('Kompleks pergudangan (complex_id) wajib diisi.', 400);
        }
        const complex = await WarehouseComplex.findByPk(complex_id);
        if (!complex) {
            throw createError('Kompleks pergudangan (complex_id) tidak ditemukan.', 400);
        }
    }

    if (unit_type_id !== undefined) {
        if (!unit_type_id) {
            throw createError('Tipe unit gudang (unit_type_id) wajib diisi.', 400);
        }
        const unitType = await WarehouseUnitType.findByPk(unit_type_id);
        if (!unitType) {
            throw createError('Tipe unit gudang (unit_type_id) tidak ditemukan.', 400);
        }
    }

    if (bulog_branch_id !== undefined && bulog_branch_id !== null && bulog_branch_id !== '') {
        const branch = await BulogBranch.findByPk(bulog_branch_id);
        if (!branch) {
            throw createError('Kancab BULOG (bulog_branch_id) tidak ditemukan.', 400);
        }
    }

    if (region_id !== undefined) {
        if (!region_id) {
            throw createError('Wilayah unit gudang (region_id) wajib diisi.', 400);
        }
        const region = await Region.findByPk(region_id);
        if (!region) {
            throw createError('Wilayah (region_id) tidak ditemukan.', 400);
        }
    }

    if (pic_user_id !== undefined && pic_user_id !== null && pic_user_id !== '') {
        const picUser = await User.findByPk(pic_user_id);
        if (!picUser) {
            throw createError('PIC unit gudang (pic_user_id) tidak ditemukan.', 400);
        }
    }
};

const getUnitIncludeOptions = () => ([
    {
        model: WarehouseComplex,
        as: 'complex',
        attributes: ['id', 'code', 'name', 'bulog_branch_id', 'region_id', 'status']
    },
    {
        model: WarehouseUnitType,
        as: 'unitType',
        attributes: ['id', 'code', 'name', 'default_max_capacity_kg', 'has_weighbridge', 'loading_dock_count']
    },
    {
        model: BulogBranch,
        as: 'bulogBranch',
        attributes: ['id', 'code', 'name', 'region_id', 'phone']
    },
    {
        model: Region,
        as: 'region',
        attributes: ['id', 'code', 'level', 'name', 'parent_id']
    },
    {
        model: User,
        as: 'picUser',
        attributes: ['id', 'name', 'username', 'email', 'role']
    }
]);

const createWarehouseUnitService = async (payload, auditCtx = {}) => {
    const code = String(payload.code || '').trim().toUpperCase();
    const name = String(payload.name || '').trim();
    const streetAddress = String(payload.street_address || '').trim();
    const status = payload.status !== undefined && String(payload.status).trim() !== ''
        ? String(payload.status).trim().toUpperCase()
        : 'ACTIVE';

    if (!code) {
        throw createError('Kode unit gudang (code) wajib diisi.', 400);
    }

    if (!name) {
        throw createError('Nama unit gudang (name) wajib diisi.', 400);
    }

    if (!payload.complex_id) {
        throw createError('Kompleks pergudangan (complex_id) wajib diisi.', 400);
    }

    if (!payload.unit_type_id) {
        throw createError('Tipe unit gudang (unit_type_id) wajib diisi.', 400);
    }

    if (!payload.region_id) {
        throw createError('Wilayah unit gudang (region_id) wajib diisi.', 400);
    }

    if (!streetAddress) {
        throw createError('Alamat jalan/blok unit (street_address) wajib diisi.', 400);
    }

    if (!ALLOWED_STATUSES.includes(status)) {
        throw createError(`Status unit "${status}" tidak valid. Gunakan: ${ALLOWED_STATUSES.join(', ')}.`, 400);
    }

    const existingCode = await WarehouseUnit.findOne({ where: { code } });
    if (existingCode) {
        throw createError(`Kode unit gudang "${code}" sudah digunakan.`, 400);
    }

    await validateForeignKeys({
        complex_id: payload.complex_id,
        unit_type_id: payload.unit_type_id,
        bulog_branch_id: payload.bulog_branch_id,
        region_id: payload.region_id,
        pic_user_id: payload.pic_user_id
    });

    const maxCapacityKg = parseNonNegativeNumber(
        payload.max_capacity_kg,
        'kapasitas maksimal unit (max_capacity_kg)'
    );
    if (maxCapacityKg <= 0) {
        throw createError('Kapasitas maksimal unit (max_capacity_kg) harus lebih dari 0.', 400);
    }

    const currentStockKg = payload.current_stock_kg !== undefined && payload.current_stock_kg !== ''
        ? parseNonNegativeNumber(payload.current_stock_kg, 'stok aktif (current_stock_kg)')
        : 0;

    const geofenceRadiusM = payload.geofence_radius_m !== undefined && payload.geofence_radius_m !== ''
        ? parseNonNegativeNumber(payload.geofence_radius_m, 'radius geofence (geofence_radius_m)')
        : 100;

    const latitude = parseCoordinate(payload.latitude, -90, 90, 'latitude');
    const longitude = parseCoordinate(payload.longitude, -180, 180, 'longitude');

    const created = await WarehouseUnit.create(
        {
            complex_id: payload.complex_id,
            unit_type_id: payload.unit_type_id,
            bulog_branch_id: payload.bulog_branch_id || null,
            code,
            name,
            region_id: payload.region_id,
            street_address: streetAddress,
            postal_code: payload.postal_code ? String(payload.postal_code).trim() : null,
            latitude,
            longitude,
            geofence_radius_m: Math.floor(geofenceRadiusM),
            max_capacity_kg: maxCapacityKg,
            current_stock_kg: currentStockKg,
            pic_user_id: payload.pic_user_id || null,
            status
        },
        { auditCtx }
    );

    return getWarehouseUnitByIdService(created.id);
};

const getAllWarehouseUnitsService = async (query = {}) => {
    const page = Math.max(parseInt(query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 100);
    const offset = (page - 1) * limit;

    const where = {};
    const andConditions = [];

    // 1. Pencarian bebas (code, name, street_address, postal_code)
    const keyword = query.search ? String(query.search).trim() : '';
    if (keyword) {
        andConditions.push({
            [Op.or]: [
                { code: { [Op.like]: `%${keyword}%` } },
                { name: { [Op.like]: `%${keyword}%` } },
                { street_address: { [Op.like]: `%${keyword}%` } },
                { postal_code: { [Op.like]: `%${keyword}%` } }
            ]
        });
    }

    // 2. Filter kode spesifik
    if (query.code) {
        where.code = String(query.code).trim().toUpperCase();
    }

    // 3. Filter status (1 atau multi status dipisah koma)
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

    // 4. Filter relasi utama
    if (query.complex_id) {
        where.complex_id = query.complex_id;
    }

    if (query.unit_type_id) {
        where.unit_type_id = query.unit_type_id;
    }

    if (query.bulog_branch_id) {
        where.bulog_branch_id = query.bulog_branch_id;
    } else if (query.has_branch_override !== undefined && query.has_branch_override !== '') {
        const hasOverride = query.has_branch_override === 'true' || query.has_branch_override === '1';
        where.bulog_branch_id = hasOverride ? { [Op.ne]: null } : { [Op.is]: null };
    }

    if (query.region_id) {
        where.region_id = query.region_id;
    }

    // 5. Filter PIC unit
    if (query.pic_user_id) {
        where.pic_user_id = query.pic_user_id;
    } else if (query.has_pic !== undefined && query.has_pic !== '') {
        const hasPic = query.has_pic === 'true' || query.has_pic === '1';
        where.pic_user_id = hasPic ? { [Op.ne]: null } : { [Op.is]: null };
    }

    // 6. Filter ketersediaan koordinat geofence FMS
    if (query.has_geofence_coords !== undefined && query.has_geofence_coords !== '') {
        const hasCoords = query.has_geofence_coords === 'true' || query.has_geofence_coords === '1';
        if (hasCoords) {
            andConditions.push({
                latitude: { [Op.ne]: null },
                longitude: { [Op.ne]: null }
            });
        } else {
            andConditions.push({
                [Op.or]: [
                    { latitude: { [Op.is]: null } },
                    { longitude: { [Op.is]: null } }
                ]
            });
        }
    }

    // 7. Filter rentang kapasitas maksimal (kg)
    if (
        (query.min_capacity_kg !== undefined && query.min_capacity_kg !== '') ||
        (query.max_capacity_kg !== undefined && query.max_capacity_kg !== '')
    ) {
        where.max_capacity_kg = {};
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

    // 8. Filter rentang stok aktif (kg)
    if (
        (query.min_stock_kg !== undefined && query.min_stock_kg !== '') ||
        (query.max_stock_kg !== undefined && query.max_stock_kg !== '')
    ) {
        where.current_stock_kg = {};
        if (query.min_stock_kg !== undefined && query.min_stock_kg !== '') {
            const minStock = Number(query.min_stock_kg);
            if (!Number.isNaN(minStock)) {
                where.current_stock_kg[Op.gte] = minStock;
            }
        }
        if (query.max_stock_kg !== undefined && query.max_stock_kg !== '') {
            const maxStock = Number(query.max_stock_kg);
            if (!Number.isNaN(maxStock)) {
                where.current_stock_kg[Op.lte] = maxStock;
            }
        }
    }

    // 9. Filter rentang tanggal pembuatan (created_at)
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

    const { count, rows } = await WarehouseUnit.findAndCountAll({
        where,
        include: getUnitIncludeOptions(),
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

const getWarehouseUnitByIdService = async (id) => {
    const unit = await WarehouseUnit.findByPk(id, {
        include: getUnitIncludeOptions()
    });

    if (!unit) {
        throw createError('Data unit gudang tidak ditemukan.', 404);
    }

    return unit;
};

const updateWarehouseUnitService = async (id, payload, auditCtx = {}) => {
    const unit = await WarehouseUnit.findByPk(id);
    if (!unit) {
        throw createError('Data unit gudang tidak ditemukan.', 404);
    }

    const nextCode = payload.code !== undefined
        ? String(payload.code).trim().toUpperCase()
        : unit.code;

    const nextName = payload.name !== undefined
        ? String(payload.name).trim()
        : unit.name;

    const nextStreetAddress = payload.street_address !== undefined
        ? String(payload.street_address).trim()
        : unit.street_address;

    const nextStatus = payload.status !== undefined
        ? String(payload.status).trim().toUpperCase()
        : unit.status;

    if (!nextCode) {
        throw createError('Kode unit gudang (code) tidak boleh kosong.', 400);
    }

    if (!nextName) {
        throw createError('Nama unit gudang (name) tidak boleh kosong.', 400);
    }

    if (!nextStreetAddress) {
        throw createError('Alamat jalan/blok unit (street_address) tidak boleh kosong.', 400);
    }

    if (!ALLOWED_STATUSES.includes(nextStatus)) {
        throw createError(`Status unit "${nextStatus}" tidak valid. Gunakan: ${ALLOWED_STATUSES.join(', ')}.`, 400);
    }

    if (nextCode !== unit.code) {
        const dupCode = await WarehouseUnit.findOne({
            where: { code: nextCode, id: { [Op.ne]: id } }
        });
        if (dupCode) {
            throw createError(`Kode unit gudang "${nextCode}" sudah digunakan.`, 400);
        }
    }

    const nextComplexId = payload.complex_id !== undefined ? payload.complex_id : unit.complex_id;
    const nextUnitTypeId = payload.unit_type_id !== undefined ? payload.unit_type_id : unit.unit_type_id;
    const nextBulogBranchId = payload.bulog_branch_id !== undefined
        ? (payload.bulog_branch_id || null)
        : unit.bulog_branch_id;
    const nextRegionId = payload.region_id !== undefined ? payload.region_id : unit.region_id;
    const nextPicUserId = payload.pic_user_id !== undefined
        ? (payload.pic_user_id || null)
        : unit.pic_user_id;

    await validateForeignKeys({
        complex_id: nextComplexId,
        unit_type_id: nextUnitTypeId,
        bulog_branch_id: nextBulogBranchId,
        region_id: nextRegionId,
        pic_user_id: nextPicUserId
    });

    const nextMaxCapacityKg = payload.max_capacity_kg !== undefined
        ? parseNonNegativeNumber(payload.max_capacity_kg, 'kapasitas maksimal unit (max_capacity_kg)')
        : Number(unit.max_capacity_kg);

    if (nextMaxCapacityKg <= 0) {
        throw createError('Kapasitas maksimal unit (max_capacity_kg) harus lebih dari 0.', 400);
    }

    const nextCurrentStockKg = payload.current_stock_kg !== undefined
        ? parseNonNegativeNumber(payload.current_stock_kg, 'stok aktif (current_stock_kg)')
        : Number(unit.current_stock_kg);

    const nextGeofenceRadiusM = payload.geofence_radius_m !== undefined
        ? parseNonNegativeNumber(payload.geofence_radius_m, 'radius geofence (geofence_radius_m)')
        : Number(unit.geofence_radius_m);

    const nextLatitude = payload.latitude !== undefined
        ? parseCoordinate(payload.latitude, -90, 90, 'latitude')
        : unit.latitude;

    const nextLongitude = payload.longitude !== undefined
        ? parseCoordinate(payload.longitude, -180, 180, 'longitude')
        : unit.longitude;

    await unit.update(
        {
            complex_id: nextComplexId,
            unit_type_id: nextUnitTypeId,
            bulog_branch_id: nextBulogBranchId,
            code: nextCode,
            name: nextName,
            region_id: nextRegionId,
            street_address: nextStreetAddress,
            postal_code: payload.postal_code !== undefined
                ? (payload.postal_code ? String(payload.postal_code).trim() : null)
                : unit.postal_code,
            latitude: nextLatitude,
            longitude: nextLongitude,
            geofence_radius_m: Math.floor(nextGeofenceRadiusM),
            max_capacity_kg: nextMaxCapacityKg,
            current_stock_kg: nextCurrentStockKg,
            pic_user_id: nextPicUserId,
            status: nextStatus
        },
        { auditCtx }
    );

    return getWarehouseUnitByIdService(id);
};

const deleteWarehouseUnitService = async (id, auditCtx = {}) => {
    const unit = await WarehouseUnit.findByPk(id);
    if (!unit) {
        throw createError('Data unit gudang tidak ditemukan.', 404);
    }

    await unit.destroy({ auditCtx });

    return {
        message: 'Data unit gudang berhasil dihapus'
    };
};

module.exports = {
    createWarehouseUnitService,
    getAllWarehouseUnitsService,
    getWarehouseUnitByIdService,
    updateWarehouseUnitService,
    deleteWarehouseUnitService
};
const { Op } = require('sequelize');
const { Stapel, WarehouseZone, WarehouseUnit } = require('../models');

const ALLOWED_STATUSES = ['EMPTY', 'PARTIAL', 'FULL', 'FUMIGATION', 'LOCKED'];
const ALLOWED_SORT_FIELDS = [
    'code',
    'name',
    'grid_row',
    'grid_col',
    'status',
    'max_capacity_kg',
    'current_stock_kg',
    'current_stock_bags',
    'created_at',
    'updated_at'
];

const createError = (message, statusCode = 400) => {
    const err = new Error(message);
    err.statusCode = statusCode;
    return err;
};

const parseIntegerValue = (value, fieldLabel, { allowNull = false, min = 0 } = {}) => {
    if (value === undefined || value === null || value === '') {
        if (allowNull) return null;
        throw createError(`${fieldLabel} wajib diisi.`, 400);
    }
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < min) {
        throw createError(`Nilai ${fieldLabel} harus berupa bilangan bulat >= ${min}.`, 400);
    }
    return parsed;
};

const parseDecimalValue = (value, fieldLabel, { allowNull = false, min = 0 } = {}) => {
    if (value === undefined || value === null || value === '') {
        if (allowNull) return null;
        throw createError(`${fieldLabel} wajib diisi.`, 400);
    }
    const parsed = Number(value);
    if (Number.isNaN(parsed) || parsed < min) {
        throw createError(`Nilai ${fieldLabel} harus berupa angka >= ${min}.`, 400);
    }
    return parsed;
};

const validateZone = async (zoneId) => {
    if (!zoneId) {
        throw createError('Zona gudang induk (zone_id) wajib diisi.', 400);
    }
    const zone = await WarehouseZone.findByPk(zoneId);
    if (!zone) {
        throw createError('Zona gudang induk (zone_id) tidak ditemukan.', 400);
    }
    return zone;
};

const checkDuplicateStapelCode = async (zoneId, code, excludeId = null) => {
    const where = {
        zone_id: zoneId,
        code
    };
    if (excludeId) {
        where.id = { [Op.ne]: excludeId };
    }

    const existing = await Stapel.findOne({ where });
    if (existing) {
        throw createError(`Kode stapel "${code}" sudah digunakan pada zona ini.`, 400);
    }
};

const getStapelIncludeOptions = (unitIdFilter = null) => {
    const zoneInclude = {
        model: WarehouseZone,
        as: 'zone',
        attributes: ['id', 'code', 'name', 'purpose', 'status', 'warehouse_unit_id'],
        include: [
            {
                model: WarehouseUnit,
                as: 'warehouseUnit',
                attributes: ['id', 'code', 'name', 'complex_id', 'status']
            }
        ]
    };

    if (unitIdFilter) {
        zoneInclude.where = { warehouse_unit_id: unitIdFilter };
        zoneInclude.required = true;
    }

    return [zoneInclude];
};

const createStapelService = async (payload, auditCtx = {}) => {
    const code = String(payload.code || '').trim().toUpperCase();
    const status = payload.status !== undefined && String(payload.status).trim() !== ''
        ? String(payload.status).trim().toUpperCase()
        : 'EMPTY';

    if (!payload.zone_id) {
        throw createError('Zona gudang induk (zone_id) wajib diisi.', 400);
    }

    if (!code) {
        throw createError('Kode stapel (code) wajib diisi.', 400);
    }

    if (!ALLOWED_STATUSES.includes(status)) {
        throw createError(`Status stapel "${status}" tidak valid. Gunakan: ${ALLOWED_STATUSES.join(', ')}.`, 400);
    }

    await validateZone(payload.zone_id);
    await checkDuplicateStapelCode(payload.zone_id, code);

    const gridRow = parseIntegerValue(payload.grid_row, 'posisi baris denah (grid_row)', { min: 1 });
    const gridCol = parseIntegerValue(payload.grid_col, 'posisi kolom denah (grid_col)', { min: 1 });
    const rowSpan = parseIntegerValue(payload.row_span, 'rentang baris (row_span)', { allowNull: true, min: 1 }) ?? 1;
    const colSpan = parseIntegerValue(payload.col_span, 'rentang kolom (col_span)', { allowNull: true, min: 1 }) ?? 1;
    const maxLayers = parseIntegerValue(payload.max_layers, 'batas susun (max_layers)', { allowNull: true, min: 1 });

    const maxCapacityKg = parseDecimalValue(payload.max_capacity_kg, 'kapasitas maksimal (max_capacity_kg)', { min: 0.01 });
    const maxCapacityBags = parseIntegerValue(payload.max_capacity_bags, 'kapasitas kemasan (max_capacity_bags)', { allowNull: true, min: 0 });
    const currentStockKg = parseDecimalValue(payload.current_stock_kg, 'stok aktif kg (current_stock_kg)', { allowNull: true, min: 0 }) ?? 0;
    const currentStockBags = parseIntegerValue(payload.current_stock_bags, 'stok aktif kemasan (current_stock_bags)', { allowNull: true, min: 0 }) ?? 0;

    const created = await Stapel.create(
        {
            zone_id: payload.zone_id,
            code,
            name: payload.name !== undefined && payload.name !== null && String(payload.name).trim() !== ''
                ? String(payload.name).trim()
                : null,
            grid_row: gridRow,
            grid_col: gridCol,
            row_span: rowSpan,
            col_span: colSpan,
            max_layers: maxLayers,
            max_capacity_kg: maxCapacityKg,
            max_capacity_bags: maxCapacityBags,
            current_stock_kg: currentStockKg,
            current_stock_bags: currentStockBags,
            status
        },
        { auditCtx }
    );

    return getStapelByIdService(created.id);
};

const getAllStapelsService = async (query = {}) => {
    const page = Math.max(parseInt(query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(query.limit, 10) || 50, 1), 200);
    const offset = (page - 1) * limit;

    const where = {};
    const andConditions = [];

    // 1. Pencarian bebas (code, name)
    const keyword = query.search ? String(query.search).trim() : '';
    if (keyword) {
        andConditions.push({
            [Op.or]: [
                { code: { [Op.like]: `%${keyword}%` } },
                { name: { [Op.like]: `%${keyword}%` } }
            ]
        });
    }

    // 2. Filter kode stapel spesifik
    if (query.code) {
        where.code = String(query.code).trim().toUpperCase();
    }

    // 3. Filter zona induk
    if (query.zone_id) {
        where.zone_id = query.zone_id;
    }

    // 4. Filter status (1 atau multi status dipisah koma)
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

    // 5. Filter koordinat grid 2D
    if (query.grid_row !== undefined && query.grid_row !== '') {
        const rowNum = parseInt(query.grid_row, 10);
        if (!Number.isNaN(rowNum)) {
            where.grid_row = rowNum;
        }
    }

    if (query.grid_col !== undefined && query.grid_col !== '') {
        const colNum = parseInt(query.grid_col, 10);
        if (!Number.isNaN(colNum)) {
            where.grid_col = colNum;
        }
    }

    // 6. Filter rentang kapasitas maksimal (kg)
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

    // 7. Filter rentang stok aktif (kg)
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

    // 8. Filter stapel berisi stok vs kosong
    if (query.has_stock !== undefined && query.has_stock !== '') {
        const hasStock = query.has_stock === 'true' || query.has_stock === '1';
        if (hasStock) {
            andConditions.push({
                [Op.or]: [
                    { current_stock_kg: { [Op.gt]: 0 } },
                    { current_stock_bags: { [Op.gt]: 0 } }
                ]
            });
        } else {
            andConditions.push({
                current_stock_kg: { [Op.lte]: 0 },
                current_stock_bags: { [Op.lte]: 0 }
            });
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

    const sortBy = ALLOWED_SORT_FIELDS.includes(query.sort_by) ? query.sort_by : 'grid_row';
    const sortOrder = String(query.sort_order).toUpperCase() === 'DESC' ? 'DESC' : 'ASC';

    const order = sortBy === 'grid_row' && !query.sort_by
        ? [['grid_row', 'ASC'], ['grid_col', 'ASC']]
        : [[sortBy, sortOrder]];

    const { count, rows } = await Stapel.findAndCountAll({
        where,
        include: getStapelIncludeOptions(query.warehouse_unit_id || null),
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

const getStapelByIdService = async (id) => {
    const stapel = await Stapel.findByPk(id, {
        include: getStapelIncludeOptions()
    });

    if (!stapel) {
        throw createError('Data stapel tidak ditemukan.', 404);
    }

    return stapel;
};

const updateStapelService = async (id, payload, auditCtx = {}) => {
    const stapel = await Stapel.findByPk(id);
    if (!stapel) {
        throw createError('Data stapel tidak ditemukan.', 404);
    }

    const nextZoneId = payload.zone_id !== undefined ? payload.zone_id : stapel.zone_id;
    const nextCode = payload.code !== undefined
        ? String(payload.code).trim().toUpperCase()
        : stapel.code;

    const nextStatus = payload.status !== undefined
        ? String(payload.status).trim().toUpperCase()
        : stapel.status;

    if (!nextCode) {
        throw createError('Kode stapel (code) tidak boleh kosong.', 400);
    }

    if (!ALLOWED_STATUSES.includes(nextStatus)) {
        throw createError(`Status stapel "${nextStatus}" tidak valid. Gunakan: ${ALLOWED_STATUSES.join(', ')}.`, 400);
    }

    await validateZone(nextZoneId);

    if (nextZoneId !== stapel.zone_id || nextCode !== stapel.code) {
        await checkDuplicateStapelCode(nextZoneId, nextCode, id);
    }

    const nextGridRow = payload.grid_row !== undefined
        ? parseIntegerValue(payload.grid_row, 'posisi baris denah (grid_row)', { min: 1 })
        : stapel.grid_row;

    const nextGridCol = payload.grid_col !== undefined
        ? parseIntegerValue(payload.grid_col, 'posisi kolom denah (grid_col)', { min: 1 })
        : stapel.grid_col;

    const nextRowSpan = payload.row_span !== undefined
        ? parseIntegerValue(payload.row_span, 'rentang baris (row_span)', { min: 1 })
        : stapel.row_span;

    const nextColSpan = payload.col_span !== undefined
        ? parseIntegerValue(payload.col_span, 'rentang kolom (col_span)', { min: 1 })
        : stapel.col_span;

    const nextMaxLayers = payload.max_layers !== undefined
        ? parseIntegerValue(payload.max_layers, 'batas susun (max_layers)', { allowNull: true, min: 1 })
        : stapel.max_layers;

    const nextMaxCapacityKg = payload.max_capacity_kg !== undefined
        ? parseDecimalValue(payload.max_capacity_kg, 'kapasitas maksimal (max_capacity_kg)', { min: 0.01 })
        : Number(stapel.max_capacity_kg);

    const nextMaxCapacityBags = payload.max_capacity_bags !== undefined
        ? parseIntegerValue(payload.max_capacity_bags, 'kapasitas kemasan (max_capacity_bags)', { allowNull: true, min: 0 })
        : stapel.max_capacity_bags;

    const nextCurrentStockKg = payload.current_stock_kg !== undefined
        ? parseDecimalValue(payload.current_stock_kg, 'stok aktif kg (current_stock_kg)', { min: 0 })
        : Number(stapel.current_stock_kg);

    const nextCurrentStockBags = payload.current_stock_bags !== undefined
        ? parseIntegerValue(payload.current_stock_bags, 'stok aktif kemasan (current_stock_bags)', { min: 0 })
        : stapel.current_stock_bags;

    await stapel.update(
        {
            zone_id: nextZoneId,
            code: nextCode,
            name: payload.name !== undefined
                ? (payload.name && String(payload.name).trim() !== '' ? String(payload.name).trim() : null)
                : stapel.name,
            grid_row: nextGridRow,
            grid_col: nextGridCol,
            row_span: nextRowSpan,
            col_span: nextColSpan,
            max_layers: nextMaxLayers,
            max_capacity_kg: nextMaxCapacityKg,
            max_capacity_bags: nextMaxCapacityBags,
            current_stock_kg: nextCurrentStockKg,
            current_stock_bags: nextCurrentStockBags,
            status: nextStatus
        },
        { auditCtx }
    );

    return getStapelByIdService(id);
};

const deleteStapelService = async (id, auditCtx = {}) => {
    const stapel = await Stapel.findByPk(id);
    if (!stapel) {
        throw createError('Data stapel tidak ditemukan.', 404);
    }

    await stapel.destroy({ auditCtx });

    return {
        message: 'Data stapel berhasil dihapus'
    };
};

module.exports = {
    createStapelService,
    getAllStapelsService,
    getStapelByIdService,
    updateStapelService,
    deleteStapelService
};
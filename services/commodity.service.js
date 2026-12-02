const { Op } = require('sequelize');
const { Commodity } = require('../models');

const ALLOWED_SORT_FIELDS = [
    'code',
    'name',
    'category',
    'base_unit',
    'shelf_life_days',
    'created_at',
    'updated_at'
];

const createError = (message, statusCode = 400) => {
    const err = new Error(message);
    err.statusCode = statusCode;
    return err;
};

const parseShelfLife = (value) => {
    if (value === undefined || value === null || value === '') {
        return null;
    }
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 0) {
        throw createError('Umur simpan (shelf_life_days) harus berupa bilangan bulat >= 0.', 400);
    }
    return parsed;
};

const parseQualitySpecs = (value) => {
    if (value === undefined || value === null || value === '') {
        return null;
    }
    if (typeof value === 'object' && !Array.isArray(value)) {
        return value;
    }
    if (typeof value === 'string') {
        try {
            const parsed = JSON.parse(value);
            if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
                return parsed;
            }
        } catch (err) {
            throw createError('Format quality_specs harus berupa JSON object yang valid.', 400);
        }
    }
    throw createError('Format quality_specs harus berupa JSON object yang valid.', 400);
};

const createCommodityService = async (payload, auditCtx = {}) => {
    const code = String(payload.code || '').trim().toUpperCase();
    const name = String(payload.name || '').trim();
    const category = String(payload.category || '').trim().toUpperCase();
    const baseUnit = payload.base_unit !== undefined && String(payload.base_unit).trim() !== ''
        ? String(payload.base_unit).trim().toUpperCase()
        : 'KG';

    if (!code) {
        throw createError('Kode komoditi (code) wajib diisi.', 400);
    }

    if (!name) {
        throw createError('Nama komoditi (name) wajib diisi.', 400);
    }

    if (!category) {
        throw createError('Kategori komoditi (category) wajib diisi.', 400);
    }

    const existingCode = await Commodity.findOne({ where: { code } });
    if (existingCode) {
        throw createError(`Kode komoditi "${code}" sudah digunakan.`, 400);
    }

    const shelfLifeDays = parseShelfLife(payload.shelf_life_days);
    const qualitySpecs = parseQualitySpecs(payload.quality_specs);

    const created = await Commodity.create(
        {
            code,
            name,
            category,
            base_unit: baseUnit,
            shelf_life_days: shelfLifeDays,
            quality_specs: qualitySpecs,
            storage_notes: payload.storage_notes ?? null
        },
        { auditCtx }
    );

    return created;
};

const getAllCommoditiesService = async (query = {}) => {
    const page = Math.max(parseInt(query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 100);
    const offset = (page - 1) * limit;

    const where = {};

    const keyword = query.search ? String(query.search).trim() : '';
    if (keyword) {
        where[Op.or] = [
            { code: { [Op.like]: `%${keyword}%` } },
            { name: { [Op.like]: `%${keyword}%` } },
            { storage_notes: { [Op.like]: `%${keyword}%` } }
        ];
    }

    if (query.category) {
        const categories = String(query.category)
            .split(',')
            .map((c) => c.trim().toUpperCase())
            .filter(Boolean);

        if (categories.length > 0) {
            where.category = categories.length > 1 ? { [Op.in]: categories } : categories[0];
        }
    }

    if (query.base_unit) {
        where.base_unit = String(query.base_unit).trim().toUpperCase();
    }

    if (query.has_shelf_life !== undefined && query.has_shelf_life !== '') {
        const hasShelf = query.has_shelf_life === 'true' || query.has_shelf_life === '1';
        where.shelf_life_days = hasShelf ? { [Op.ne]: null } : { [Op.is]: null };
    }

    if (
        (query.min_shelf_life_days !== undefined && query.min_shelf_life_days !== '') ||
        (query.max_shelf_life_days !== undefined && query.max_shelf_life_days !== '')
    ) {
        where.shelf_life_days = {
            ...(typeof where.shelf_life_days === 'object' ? where.shelf_life_days : {})
        };
        if (query.min_shelf_life_days !== undefined && query.min_shelf_life_days !== '') {
            const minDays = parseInt(query.min_shelf_life_days, 10);
            if (!Number.isNaN(minDays)) {
                where.shelf_life_days[Op.gte] = minDays;
            }
        }
        if (query.max_shelf_life_days !== undefined && query.max_shelf_life_days !== '') {
            const maxDays = parseInt(query.max_shelf_life_days, 10);
            if (!Number.isNaN(maxDays)) {
                where.shelf_life_days[Op.lte] = maxDays;
            }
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

    const sortBy = ALLOWED_SORT_FIELDS.includes(query.sort_by) ? query.sort_by : 'created_at';
    const sortOrder = String(query.sort_order).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const { count, rows } = await Commodity.findAndCountAll({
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

const getCommodityByIdService = async (id) => {
    const commodity = await Commodity.findByPk(id);

    if (!commodity) {
        throw createError('Data komoditi tidak ditemukan.', 404);
    }

    return commodity;
};

const updateCommodityService = async (id, payload, auditCtx = {}) => {
    const commodity = await Commodity.findByPk(id);
    if (!commodity) {
        throw createError('Data komoditi tidak ditemukan.', 404);
    }

    const nextCode = payload.code !== undefined
        ? String(payload.code).trim().toUpperCase()
        : commodity.code;

    const nextName = payload.name !== undefined
        ? String(payload.name).trim()
        : commodity.name;

    const nextCategory = payload.category !== undefined
        ? String(payload.category).trim().toUpperCase()
        : commodity.category;

    const nextBaseUnit = payload.base_unit !== undefined
        ? String(payload.base_unit).trim().toUpperCase()
        : commodity.base_unit;

    if (!nextCode) {
        throw createError('Kode komoditi (code) tidak boleh kosong.', 400);
    }

    if (!nextName) {
        throw createError('Nama komoditi (name) tidak boleh kosong.', 400);
    }

    if (!nextCategory) {
        throw createError('Kategori komoditi (category) tidak boleh kosong.', 400);
    }

    if (!nextBaseUnit) {
        throw createError('Satuan acuan (base_unit) tidak boleh kosong.', 400);
    }

    if (nextCode !== commodity.code) {
        const dupCode = await Commodity.findOne({
            where: { code: nextCode, id: { [Op.ne]: id } }
        });
        if (dupCode) {
            throw createError(`Kode komoditi "${nextCode}" sudah digunakan.`, 400);
        }
    }

    const nextShelfLifeDays = payload.shelf_life_days !== undefined
        ? parseShelfLife(payload.shelf_life_days)
        : commodity.shelf_life_days;

    const nextQualitySpecs = payload.quality_specs !== undefined
        ? parseQualitySpecs(payload.quality_specs)
        : commodity.quality_specs;

    await commodity.update(
        {
            code: nextCode,
            name: nextName,
            category: nextCategory,
            base_unit: nextBaseUnit,
            shelf_life_days: nextShelfLifeDays,
            quality_specs: nextQualitySpecs,
            storage_notes: payload.storage_notes !== undefined ? payload.storage_notes : commodity.storage_notes
        },
        { auditCtx }
    );

    return commodity;
};

const deleteCommodityService = async (id, auditCtx = {}) => {
    const commodity = await Commodity.findByPk(id);
    if (!commodity) {
        throw createError('Data komoditi tidak ditemukan.', 404);
    }

    await commodity.destroy({ auditCtx });

    return {
        message: 'Data komoditi berhasil dihapus'
    };
};

module.exports = {
    createCommodityService,
    getAllCommoditiesService,
    getCommodityByIdService,
    updateCommodityService,
    deleteCommodityService
};
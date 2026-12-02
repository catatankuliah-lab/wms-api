const { Op } = require('sequelize');
const { PackagingType } = require('../models');

const ALLOWED_SORT_FIELDS = [
    'code',
    'name',
    'weight_kg',
    'created_at',
    'updated_at'
];

const createError = (message, statusCode = 400) => {
    const err = new Error(message);
    err.statusCode = statusCode;
    return err;
};

const parsePositiveWeight = (value) => {
    if (value === undefined || value === null || value === '') {
        return null;
    }
    const parsed = Number(value);
    if (Number.isNaN(parsed) || parsed <= 0) {
        throw createError('Berat kemasan (weight_kg) harus berupa angka lebih dari 0.', 400);
    }
    return parsed;
};

const createPackagingTypeService = async (payload, auditCtx = {}) => {
    const code = String(payload.code || '').trim().toUpperCase();
    const name = String(payload.name || '').trim();

    if (!code) {
        throw createError('Kode kemasan (code) wajib diisi.', 400);
    }

    if (!name) {
        throw createError('Nama kemasan (name) wajib diisi.', 400);
    }

    const weightKg = parsePositiveWeight(payload.weight_kg);
    if (weightKg === null) {
        throw createError('Berat kemasan (weight_kg) wajib diisi dan harus lebih dari 0.', 400);
    }

    const existingCode = await PackagingType.findOne({ where: { code } });
    if (existingCode) {
        throw createError(`Kode kemasan "${code}" sudah digunakan.`, 400);
    }

    const created = await PackagingType.create(
        {
            code,
            name,
            weight_kg: weightKg
        },
        { auditCtx }
    );

    return created;
};

const getAllPackagingTypesService = async (query = {}) => {
    const page = Math.max(parseInt(query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 100);
    const offset = (page - 1) * limit;

    const where = {};

    const keyword = query.search ? String(query.search).trim() : '';
    if (keyword) {
        where[Op.or] = [
            { code: { [Op.like]: `%${keyword}%` } },
            { name: { [Op.like]: `%${keyword}%` } }
        ];
    }

    if (query.code) {
        where.code = String(query.code).trim().toUpperCase();
    }

    if (
        (query.min_weight_kg !== undefined && query.min_weight_kg !== '') ||
        (query.max_weight_kg !== undefined && query.max_weight_kg !== '')
    ) {
        where.weight_kg = {};
        if (query.min_weight_kg !== undefined && query.min_weight_kg !== '') {
            const minWeight = Number(query.min_weight_kg);
            if (!Number.isNaN(minWeight)) {
                where.weight_kg[Op.gte] = minWeight;
            }
        }
        if (query.max_weight_kg !== undefined && query.max_weight_kg !== '') {
            const maxWeight = Number(query.max_weight_kg);
            if (!Number.isNaN(maxWeight)) {
                where.weight_kg[Op.lte] = maxWeight;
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

    const { count, rows } = await PackagingType.findAndCountAll({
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

const getPackagingTypeByIdService = async (id) => {
    const packagingType = await PackagingType.findByPk(id);

    if (!packagingType) {
        throw createError('Data jenis kemasan tidak ditemukan.', 404);
    }

    return packagingType;
};

const updatePackagingTypeService = async (id, payload, auditCtx = {}) => {
    const packagingType = await PackagingType.findByPk(id);
    if (!packagingType) {
        throw createError('Data jenis kemasan tidak ditemukan.', 404);
    }

    const nextCode = payload.code !== undefined
        ? String(payload.code).trim().toUpperCase()
        : packagingType.code;

    const nextName = payload.name !== undefined
        ? String(payload.name).trim()
        : packagingType.name;

    if (!nextCode) {
        throw createError('Kode kemasan (code) tidak boleh kosong.', 400);
    }

    if (!nextName) {
        throw createError('Nama kemasan (name) tidak boleh kosong.', 400);
    }

    if (nextCode !== packagingType.code) {
        const dupCode = await PackagingType.findOne({
            where: { code: nextCode, id: { [Op.ne]: id } }
        });
        if (dupCode) {
            throw createError(`Kode kemasan "${nextCode}" sudah digunakan.`, 400);
        }
    }

    let nextWeightKg = packagingType.weight_kg;
    if (payload.weight_kg !== undefined) {
        const parsedWeight = parsePositiveWeight(payload.weight_kg);
        if (parsedWeight === null) {
            throw createError('Berat kemasan (weight_kg) harus lebih dari 0.', 400);
        }
        nextWeightKg = parsedWeight;
    }

    await packagingType.update(
        {
            code: nextCode,
            name: nextName,
            weight_kg: nextWeightKg
        },
        { auditCtx }
    );

    return packagingType;
};

const deletePackagingTypeService = async (id, auditCtx = {}) => {
    const packagingType = await PackagingType.findByPk(id);
    if (!packagingType) {
        throw createError('Data jenis kemasan tidak ditemukan.', 404);
    }

    await packagingType.destroy({ auditCtx });

    return {
        message: 'Data jenis kemasan berhasil dihapus'
    };
};

module.exports = {
    createPackagingTypeService,
    getAllPackagingTypesService,
    getPackagingTypeByIdService,
    updatePackagingTypeService,
    deletePackagingTypeService
};
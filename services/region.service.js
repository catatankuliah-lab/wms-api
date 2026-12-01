const { Op } = require('sequelize');
const { Region } = require('../models');

const PARENT_LEVEL_MAP = {
    PROVINCE: null,
    REGENCY: 'PROVINCE',
    DISTRICT: 'REGENCY',
    VILLAGE: 'DISTRICT'
};

const createError = (message, statusCode = 400) => {
    const err = new Error(message);
    err.statusCode = statusCode;
    return err;
};

const validateParentLevel = async (level, parentId) => {
    const expectedParentLevel = PARENT_LEVEL_MAP[level];

    if (expectedParentLevel === null) {
        if (parentId) {
            throw createError('Wilayah tingkat PROVINCE tidak boleh memiliki parent_id.', 400);
        }
        return;
    }

    if (!parentId) {
        throw createError(`Wilayah tingkat ${level} wajib memiliki parent_id.`, 400);
    }

    const parent = await Region.findByPk(parentId);
    if (!parent) {
        throw createError('Data wilayah induk (parent_id) tidak ditemukan.', 400);
    }

    if (parent.level !== expectedParentLevel) {
        throw createError(
            `Parent untuk level ${level} harus berlevel ${expectedParentLevel}, bukan ${parent.level}.`,
            400
        );
    }
};

const createRegionService = async (payload, auditCtx = {}) => {
    const { code, parent_id = null, level, name } = payload;

    const existingCode = await Region.findOne({ where: { code } });
    if (existingCode) {
        throw createError(`Kode wilayah "${code}" sudah terdaftar.`, 400);
    }

    await validateParentLevel(level, parent_id);

    const created = await Region.create(
        {
            code,
            parent_id,
            level,
            name
        },
        { auditCtx }
    );

    return created.toJSON();
};

const getAllRegionsService = async (query = {}) => {
    const page = Math.max(parseInt(query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 100);
    const offset = (page - 1) * limit;

    const where = {};

    if (query.level) {
        where.level = query.level;
    }
    if (query.parent_id !== undefined) {
        where.parent_id = query.parent_id === 'null' || query.parent_id === '' ? null : query.parent_id;
    }
    if (query.search) {
        where[Op.or] = [
            { code: { [Op.like]: `%${query.search}%` } },
            { name: { [Op.like]: `%${query.search}%` } }
        ];
    }

    const { count, rows } = await Region.findAndCountAll({
        where,
        include: [
            {
                model: Region,
                as: 'parent',
                attributes: ['id', 'code', 'level', 'name']
            }
        ],
        order: [
            ['level', 'ASC'],
            ['code', 'ASC']
        ],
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

const getRegionByIdService = async (id) => {
    const region = await Region.findByPk(id, {
        include: [
            {
                model: Region,
                as: 'parent',
                attributes: ['id', 'code', 'level', 'name']
            },
            {
                model: Region,
                as: 'children',
                attributes: ['id', 'code', 'level', 'name']
            }
        ]
    });

    if (!region) {
        throw createError('Data wilayah tidak ditemukan.', 404);
    }

    return region;
};

const updateRegionService = async (id, payload, auditCtx = {}) => {
    const region = await Region.findByPk(id);
    if (!region) {
        throw createError('Data wilayah tidak ditemukan.', 404);
    }

    const nextCode = payload.code ?? region.code;
    const nextLevel = payload.level ?? region.level;
    const nextParentId = payload.parent_id !== undefined ? payload.parent_id : region.parent_id;
    const nextName = payload.name ?? region.name;

    if (nextCode !== region.code) {
        const duplicate = await Region.findOne({
            where: {
                code: nextCode,
                id: { [Op.ne]: id }
            }
        });
        if (duplicate) {
            throw createError(`Kode wilayah "${nextCode}" sudah digunakan.`, 400);
        }
    }

    if (nextParentId === id) {
        throw createError('Wilayah tidak boleh menjadi parent bagi dirinya sendiri.', 400);
    }

    await validateParentLevel(nextLevel, nextParentId);

    await region.update(
        {
            code: nextCode,
            level: nextLevel,
            parent_id: nextParentId,
            name: nextName
        },
        { auditCtx }
    );

    return region;
};

const deleteRegionService = async (id, auditCtx = {}) => {
    const region = await Region.findByPk(id);
    if (!region) {
        throw createError('Data wilayah tidak ditemukan.', 404);
    }

    const childCount = await Region.count({ where: { parent_id: id } });
    if (childCount > 0) {
        throw createError('Wilayah tidak dapat dihapus karena masih memiliki sub-wilayah aktif.', 400);
    }

    await region.destroy({ auditCtx });

    return {
        message: 'Data wilayah berhasil dihapus'
    };
};

module.exports = {
    createRegionService,
    getAllRegionsService,
    getRegionByIdService,
    updateRegionService,
    deleteRegionService
};
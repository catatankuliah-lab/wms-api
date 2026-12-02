const { Op } = require('sequelize');
const { BulogBranch, Region } = require('../models');

const ALLOWED_SORT_FIELDS = [
    'code',
    'name',
    'created_at',
    'updated_at'
];

const createError = (message, statusCode = 400) => {
    const err = new Error(message);
    err.statusCode = statusCode;
    return err;
};

const validateRegion = async (regionId) => {
    if (regionId === undefined || regionId === null || regionId === '') {
        return null;
    }

    const region = await Region.findByPk(regionId);
    if (!region) {
        throw createError('Wilayah (region_id) tidak ditemukan.', 400);
    }

    return region.id;
};

const createBulogBranchService = async (payload, auditCtx = {}) => {
    const code = String(payload.code || '').trim().toUpperCase();
    const name = String(payload.name || '').trim();

    if (!code) {
        throw createError('Kode kantor cabang Bulog (code) wajib diisi.', 400);
    }

    if (!name) {
        throw createError('Nama kantor cabang Bulog (name) wajib diisi.', 400);
    }

    const existingCode = await BulogBranch.findOne({ where: { code } });
    if (existingCode) {
        throw createError(`Kode cabang Bulog "${code}" sudah digunakan.`, 400);
    }

    const validRegionId = await validateRegion(payload.region_id);

    const created = await BulogBranch.create(
        {
            code,
            name,
            region_id: validRegionId,
            address: payload.address ?? null,
            phone: payload.phone ?? null
        },
        { auditCtx }
    );

    return created;
};

const getAllBulogBranchesService = async (query = {}) => {
    const page = Math.max(parseInt(query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 100);
    const offset = (page - 1) * limit;

    const where = {};

    // 1. Pencarian bebas (code, name, address)
    const keyword = query.search ? String(query.search).trim() : '';
    if (keyword) {
        where[Op.or] = [
            { code: { [Op.like]: `%${keyword}%` } },
            { name: { [Op.like]: `%${keyword}%` } },
            { address: { [Op.like]: `%${keyword}%` } }
        ];
    }

    // 2. Filter kode Kancab spesifik
    if (query.code) {
        where.code = String(query.code).trim().toUpperCase();
    }

    // 3. Filter langsung berdasarkan region_id
    if (query.region_id) {
        where.region_id = query.region_id;
    }

    // 4. Filter berdasarkan ada/tidaknya region_id
    if (query.has_region !== undefined && query.has_region !== '') {
        const hasRegion = query.has_region === 'true' || query.has_region === '1';
        where.region_id = hasRegion ? { [Op.ne]: null } : { [Op.is]: null };
    }

    // 5. Filter rentang tanggal pembuatan (created_at)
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

    const { count, rows } = await BulogBranch.findAndCountAll({
        where,
        include: [
            {
                model: Region,
                as: 'region',
                attributes: ['id', 'code', 'level', 'name', 'parent_id']
            }
        ],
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

const getBulogBranchByIdService = async (id) => {
    const branch = await BulogBranch.findByPk(id, {
        include: [
            {
                model: Region,
                as: 'region',
                attributes: ['id', 'code', 'level', 'name', 'parent_id']
            }
        ]
    });

    if (!branch) {
        throw createError('Data kantor cabang Bulog tidak ditemukan.', 404);
    }

    return branch;
};

const updateBulogBranchService = async (id, payload, auditCtx = {}) => {
    const branch = await BulogBranch.findByPk(id);
    if (!branch) {
        throw createError('Data kantor cabang Bulog tidak ditemukan.', 404);
    }

    const nextCode = payload.code !== undefined
        ? String(payload.code).trim().toUpperCase()
        : branch.code;

    const nextName = payload.name !== undefined
        ? String(payload.name).trim()
        : branch.name;

    if (!nextCode) {
        throw createError('Kode kantor cabang Bulog (code) tidak boleh kosong.', 400);
    }

    if (!nextName) {
        throw createError('Nama kantor cabang Bulog (name) tidak boleh kosong.', 400);
    }

    if (nextCode !== branch.code) {
        const dupCode = await BulogBranch.findOne({
            where: { code: nextCode, id: { [Op.ne]: id } }
        });
        if (dupCode) {
            throw createError(`Kode cabang Bulog "${nextCode}" sudah digunakan.`, 400);
        }
    }

    const nextRegionId = payload.region_id !== undefined
        ? await validateRegion(payload.region_id)
        : branch.region_id;

    await branch.update(
        {
            code: nextCode,
            name: nextName,
            region_id: nextRegionId,
            address: payload.address !== undefined ? payload.address : branch.address,
            phone: payload.phone !== undefined ? payload.phone : branch.phone
        },
        { auditCtx }
    );

    return branch;
};

const deleteBulogBranchService = async (id, auditCtx = {}) => {
    const branch = await BulogBranch.findByPk(id);
    if (!branch) {
        throw createError('Data kantor cabang Bulog tidak ditemukan.', 404);
    }

    await branch.destroy({ auditCtx });

    return {
        message: 'Data kantor cabang Bulog berhasil dihapus'
    };
};

module.exports = {
    createBulogBranchService,
    getAllBulogBranchesService,
    getBulogBranchByIdService,
    updateBulogBranchService,
    deleteBulogBranchService
};
const { Op } = require('sequelize');
const { Counterparty, Region } = require('../models');

const ALLOWED_TYPES = ['SUPPLIER', 'RECEIVER', 'BOTH'];
const ALLOWED_SORT_FIELDS = [
    'code',
    'name',
    'type',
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

const createCounterpartyService = async (payload, auditCtx = {}) => {
    const code = String(payload.code || '').trim().toUpperCase();
    const name = String(payload.name || '').trim();
    const type = String(payload.type || '').trim().toUpperCase();

    if (!code) {
        throw createError('Kode rekanan (code) wajib diisi.', 400);
    }

    if (!name) {
        throw createError('Nama rekanan (name) wajib diisi.', 400);
    }

    if (!ALLOWED_TYPES.includes(type)) {
        throw createError(`Tipe rekanan "${type}" tidak valid. Gunakan: ${ALLOWED_TYPES.join(', ')}.`, 400);
    }

    const existingCode = await Counterparty.findOne({ where: { code } });
    if (existingCode) {
        throw createError(`Kode rekanan "${code}" sudah digunakan.`, 400);
    }

    const validRegionId = await validateRegion(payload.region_id);

    const created = await Counterparty.create(
        {
            code,
            name,
            type,
            npwp: payload.npwp ? String(payload.npwp).trim() : null,
            region_id: validRegionId,
            street_address: payload.street_address ?? null,
            phone: payload.phone ? String(payload.phone).trim() : null
        },
        { auditCtx }
    );

    return created;
};

const getAllCounterpartiesService = async (query = {}) => {
    const page = Math.max(parseInt(query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 100);
    const offset = (page - 1) * limit;

    const where = {};

    const keyword = query.search ? String(query.search).trim() : '';
    if (keyword) {
        where[Op.or] = [
            { code: { [Op.like]: `%${keyword}%` } },
            { name: { [Op.like]: `%${keyword}%` } },
            { npwp: { [Op.like]: `%${keyword}%` } },
            { street_address: { [Op.like]: `%${keyword}%` } },
            { phone: { [Op.like]: `%${keyword}%` } }
        ];
    }

    if (query.type) {
        const types = String(query.type)
            .split(',')
            .map((t) => t.trim().toUpperCase())
            .filter(Boolean);

        const invalidTypes = types.filter((t) => !ALLOWED_TYPES.includes(t));
        if (invalidTypes.length > 0) {
            throw createError(`Filter type tidak valid: ${invalidTypes.join(', ')}`, 400);
        }

        where.type = types.length > 1 ? { [Op.in]: types } : types[0];
    }

    if (query.code) {
        where.code = String(query.code).trim().toUpperCase();
    }

    if (query.region_id) {
        where.region_id = query.region_id;
    }

    if (query.has_region !== undefined && query.has_region !== '') {
        const hasRegion = query.has_region === 'true' || query.has_region === '1';
        where.region_id = hasRegion ? { [Op.ne]: null } : { [Op.is]: null };
    }

    if (query.has_npwp !== undefined && query.has_npwp !== '') {
        const hasNpwp = query.has_npwp === 'true' || query.has_npwp === '1';
        where.npwp = hasNpwp
            ? { [Op.and]: [{ [Op.ne]: null }, { [Op.ne]: '' }] }
            : { [Op.or]: [{ [Op.is]: null }, { [Op.eq]: '' }] };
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

    const { count, rows } = await Counterparty.findAndCountAll({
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

const getCounterpartyByIdService = async (id) => {
    const counterparty = await Counterparty.findByPk(id, {
        include: [
            {
                model: Region,
                as: 'region',
                attributes: ['id', 'code', 'level', 'name', 'parent_id']
            }
        ]
    });

    if (!counterparty) {
        throw createError('Data rekanan tidak ditemukan.', 404);
    }

    return counterparty;
};

const updateCounterpartyService = async (id, payload, auditCtx = {}) => {
    const counterparty = await Counterparty.findByPk(id);
    if (!counterparty) {
        throw createError('Data rekanan tidak ditemukan.', 404);
    }

    const nextCode = payload.code !== undefined
        ? String(payload.code).trim().toUpperCase()
        : counterparty.code;

    const nextName = payload.name !== undefined
        ? String(payload.name).trim()
        : counterparty.name;

    const nextType = payload.type !== undefined
        ? String(payload.type).trim().toUpperCase()
        : counterparty.type;

    if (!nextCode) {
        throw createError('Kode rekanan (code) tidak boleh kosong.', 400);
    }

    if (!nextName) {
        throw createError('Nama rekanan (name) tidak boleh kosong.', 400);
    }

    if (!ALLOWED_TYPES.includes(nextType)) {
        throw createError(`Tipe rekanan "${nextType}" tidak valid. Gunakan: ${ALLOWED_TYPES.join(', ')}.`, 400);
    }

    if (nextCode !== counterparty.code) {
        const dupCode = await Counterparty.findOne({
            where: { code: nextCode, id: { [Op.ne]: id } }
        });
        if (dupCode) {
            throw createError(`Kode rekanan "${nextCode}" sudah digunakan.`, 400);
        }
    }

    const nextRegionId = payload.region_id !== undefined
        ? await validateRegion(payload.region_id)
        : counterparty.region_id;

    await counterparty.update(
        {
            code: nextCode,
            name: nextName,
            type: nextType,
            npwp: payload.npwp !== undefined
                ? (payload.npwp ? String(payload.npwp).trim() : null)
                : counterparty.npwp,
            region_id: nextRegionId,
            street_address: payload.street_address !== undefined
                ? payload.street_address
                : counterparty.street_address,
            phone: payload.phone !== undefined
                ? (payload.phone ? String(payload.phone).trim() : null)
                : counterparty.phone
        },
        { auditCtx }
    );

    return counterparty;
};

const deleteCounterpartyService = async (id, auditCtx = {}) => {
    const counterparty = await Counterparty.findByPk(id);
    if (!counterparty) {
        throw createError('Data rekanan tidak ditemukan.', 404);
    }

    await counterparty.destroy({ auditCtx });

    return {
        message: 'Data rekanan berhasil dihapus'
    };
};

module.exports = {
    createCounterpartyService,
    getAllCounterpartiesService,
    getCounterpartyByIdService,
    updateCounterpartyService,
    deleteCounterpartyService
};
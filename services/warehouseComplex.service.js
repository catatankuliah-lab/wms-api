const { Op } = require('sequelize');
const { WarehouseComplex, BulogBranch, Region, User } = require('../models');

const ALLOWED_STATUSES = ['ACTIVE', 'INACTIVE'];
const ALLOWED_SORT_FIELDS = [
    'code',
    'name',
    'status',
    'contract_start_at',
    'contract_end_at',
    'created_at',
    'updated_at'
];

const createError = (message, statusCode = 400) => {
    const err = new Error(message);
    err.statusCode = statusCode;
    return err;
};

const parseNullableDateOnly = (value, fieldLabel) => {
    if (value === undefined || value === null || value === '') {
        return null;
    }
    const str = String(value).trim();
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(str)) {
        throw createError(`Format ${fieldLabel} harus YYYY-MM-DD.`, 400);
    }
    const checkDate = new Date(`${str}T00:00:00Z`);
    if (Number.isNaN(checkDate.getTime())) {
        throw createError(`Nilai ${fieldLabel} tidak valid.`, 400);
    }
    return str;
};

const validateForeignKeys = async ({ bulog_branch_id, region_id, head_user_id }, options = {}) => {
    const { requireBulogBranch = false, requireRegion = false } = options;

    if (bulog_branch_id !== undefined) {
        if (!bulog_branch_id && requireBulogBranch) {
            throw createError('Kancab BULOG pengampu (bulog_branch_id) wajib diisi.', 400);
        }
        if (bulog_branch_id) {
            const branch = await BulogBranch.findByPk(bulog_branch_id);
            if (!branch) {
                throw createError('Kancab BULOG (bulog_branch_id) tidak ditemukan.', 400);
            }
        }
    }

    if (region_id !== undefined) {
        if (!region_id && requireRegion) {
            throw createError('Wilayah kompleks (region_id) wajib diisi.', 400);
        }
        if (region_id) {
            const region = await Region.findByPk(region_id);
            if (!region) {
                throw createError('Wilayah (region_id) tidak ditemukan.', 400);
            }
        }
    }

    if (head_user_id !== undefined && head_user_id !== null && head_user_id !== '') {
        const headUser = await User.findByPk(head_user_id);
        if (!headUser) {
            throw createError('Kepala kompleks (head_user_id) tidak ditemukan.', 400);
        }
    }
};

const createWarehouseComplexService = async (payload, auditCtx = {}) => {
    const code = String(payload.code || '').trim().toUpperCase();
    const name = String(payload.name || '').trim();
    const streetAddress = String(payload.street_address || '').trim();
    const status = payload.status !== undefined && String(payload.status).trim() !== ''
        ? String(payload.status).trim().toUpperCase()
        : 'ACTIVE';

    if (!code) {
        throw createError('Kode kompleks pergudangan (code) wajib diisi.', 400);
    }

    if (!name) {
        throw createError('Nama kompleks pergudangan (name) wajib diisi.', 400);
    }

    if (!payload.bulog_branch_id) {
        throw createError('Kancab BULOG pengampu (bulog_branch_id) wajib diisi.', 400);
    }

    if (!payload.region_id) {
        throw createError('Wilayah kompleks (region_id) wajib diisi.', 400);
    }

    if (!streetAddress) {
        throw createError('Alamat pusat kompleks (street_address) wajib diisi.', 400);
    }

    if (!ALLOWED_STATUSES.includes(status)) {
        throw createError(`Status kompleks "${status}" tidak valid. Gunakan: ${ALLOWED_STATUSES.join(', ')}.`, 400);
    }

    const existingCode = await WarehouseComplex.findOne({ where: { code } });
    if (existingCode) {
        throw createError(`Kode kompleks pergudangan "${code}" sudah digunakan.`, 400);
    }

    const contractStartAt = parseNullableDateOnly(payload.contract_start_at, 'contract_start_at');
    const contractEndAt = parseNullableDateOnly(payload.contract_end_at, 'contract_end_at');

    if (contractStartAt && contractEndAt && contractStartAt > contractEndAt) {
        throw createError('Tanggal mulai kontrak (contract_start_at) tidak boleh lebih besar dari tanggal berakhir (contract_end_at).', 400);
    }

    await validateForeignKeys(
        {
            bulog_branch_id: payload.bulog_branch_id,
            region_id: payload.region_id,
            head_user_id: payload.head_user_id
        },
        { requireBulogBranch: true, requireRegion: true }
    );

    const created = await WarehouseComplex.create(
        {
            code,
            name,
            bulog_branch_id: payload.bulog_branch_id,
            contract_number: payload.contract_number ? String(payload.contract_number).trim() : null,
            contract_start_at: contractStartAt,
            contract_end_at: contractEndAt,
            region_id: payload.region_id,
            street_address: streetAddress,
            head_user_id: payload.head_user_id || null,
            status
        },
        { auditCtx }
    );

    return getWarehouseComplexByIdService(created.id);
};

const getAllWarehouseComplexesService = async (query = {}) => {
    const page = Math.max(parseInt(query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 100);
    const offset = (page - 1) * limit;

    const where = {};
    const andConditions = [];

    // 1. Pencarian bebas (code, name, contract_number, street_address)
    const keyword = query.search ? String(query.search).trim() : '';
    if (keyword) {
        andConditions.push({
            [Op.or]: [
                { code: { [Op.like]: `%${keyword}%` } },
                { name: { [Op.like]: `%${keyword}%` } },
                { contract_number: { [Op.like]: `%${keyword}%` } },
                { street_address: { [Op.like]: `%${keyword}%` } }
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

    // 4. Filter Kancab BULOG & Wilayah
    if (query.bulog_branch_id) {
        where.bulog_branch_id = query.bulog_branch_id;
    }

    if (query.region_id) {
        where.region_id = query.region_id;
    }

    // 5. Filter Kepala Kompleks
    if (query.head_user_id) {
        where.head_user_id = query.head_user_id;
    } else if (query.has_head !== undefined && query.has_head !== '') {
        const hasHead = query.has_head === 'true' || query.has_head === '1';
        where.head_user_id = hasHead ? { [Op.ne]: null } : { [Op.is]: null };
    }

    // 6. Filter nomor kontrak & ketersediaan kontrak
    if (query.contract_number) {
        where.contract_number = { [Op.like]: `%${String(query.contract_number).trim()}%` };
    } else if (query.has_contract !== undefined && query.has_contract !== '') {
        const hasContract = query.has_contract === 'true' || query.has_contract === '1';
        where.contract_number = hasContract
            ? { [Op.and]: [{ [Op.ne]: null }, { [Op.ne]: '' }] }
            : { [Op.or]: [{ [Op.is]: null }, { [Op.eq]: '' }] };
    }

    // 7. Filter masa berlaku kontrak (YYYY-MM-DD)
    if (query.active_contract_on) {
        const refDate = parseNullableDateOnly(query.active_contract_on, 'active_contract_on');
        andConditions.push({
            [Op.and]: [
                {
                    [Op.or]: [
                        { contract_start_at: { [Op.is]: null } },
                        { contract_start_at: { [Op.lte]: refDate } }
                    ]
                },
                {
                    [Op.or]: [
                        { contract_end_at: { [Op.is]: null } },
                        { contract_end_at: { [Op.gte]: refDate } }
                    ]
                }
            ]
        });
    }

    if (query.contract_expiring_before) {
        const beforeDate = parseNullableDateOnly(query.contract_expiring_before, 'contract_expiring_before');
        andConditions.push({
            contract_end_at: { [Op.lte]: beforeDate }
        });
    }

    if (query.contract_expiring_after) {
        const afterDate = parseNullableDateOnly(query.contract_expiring_after, 'contract_expiring_after');
        andConditions.push({
            contract_end_at: { [Op.gte]: afterDate }
        });
    }

    // 8. Filter rentang tanggal pembuatan (created_at)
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

    const { count, rows } = await WarehouseComplex.findAndCountAll({
        where,
        include: [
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
                as: 'headUser',
                attributes: ['id', 'name', 'username', 'email', 'role']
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

const getWarehouseComplexByIdService = async (id) => {
    const complex = await WarehouseComplex.findByPk(id, {
        include: [
            {
                model: BulogBranch,
                as: 'bulogBranch',
                attributes: ['id', 'code', 'name', 'region_id', 'address', 'phone']
            },
            {
                model: Region,
                as: 'region',
                attributes: ['id', 'code', 'level', 'name', 'parent_id']
            },
            {
                model: User,
                as: 'headUser',
                attributes: ['id', 'name', 'username', 'email', 'role']
            }
        ]
    });

    if (!complex) {
        throw createError('Data kompleks pergudangan tidak ditemukan.', 404);
    }

    return complex;
};

const updateWarehouseComplexService = async (id, payload, auditCtx = {}) => {
    const complex = await WarehouseComplex.findByPk(id);
    if (!complex) {
        throw createError('Data kompleks pergudangan tidak ditemukan.', 404);
    }

    const nextCode = payload.code !== undefined
        ? String(payload.code).trim().toUpperCase()
        : complex.code;

    const nextName = payload.name !== undefined
        ? String(payload.name).trim()
        : complex.name;

    const nextStreetAddress = payload.street_address !== undefined
        ? String(payload.street_address).trim()
        : complex.street_address;

    const nextStatus = payload.status !== undefined
        ? String(payload.status).trim().toUpperCase()
        : complex.status;

    if (!nextCode) {
        throw createError('Kode kompleks pergudangan (code) tidak boleh kosong.', 400);
    }

    if (!nextName) {
        throw createError('Nama kompleks pergudangan (name) tidak boleh kosong.', 400);
    }

    if (!nextStreetAddress) {
        throw createError('Alamat pusat kompleks (street_address) tidak boleh kosong.', 400);
    }

    if (!ALLOWED_STATUSES.includes(nextStatus)) {
        throw createError(`Status kompleks "${nextStatus}" tidak valid. Gunakan: ${ALLOWED_STATUSES.join(', ')}.`, 400);
    }

    if (nextCode !== complex.code) {
        const dupCode = await WarehouseComplex.findOne({
            where: { code: nextCode, id: { [Op.ne]: id } }
        });
        if (dupCode) {
            throw createError(`Kode kompleks pergudangan "${nextCode}" sudah digunakan.`, 400);
        }
    }

    const nextBulogBranchId = payload.bulog_branch_id !== undefined
        ? payload.bulog_branch_id
        : complex.bulog_branch_id;

    const nextRegionId = payload.region_id !== undefined
        ? payload.region_id
        : complex.region_id;

    const nextHeadUserId = payload.head_user_id !== undefined
        ? (payload.head_user_id || null)
        : complex.head_user_id;

    await validateForeignKeys(
        {
            bulog_branch_id: nextBulogBranchId,
            region_id: nextRegionId,
            head_user_id: nextHeadUserId
        },
        { requireBulogBranch: true, requireRegion: true }
    );

    const nextContractStartAt = payload.contract_start_at !== undefined
        ? parseNullableDateOnly(payload.contract_start_at, 'contract_start_at')
        : complex.contract_start_at;

    const nextContractEndAt = payload.contract_end_at !== undefined
        ? parseNullableDateOnly(payload.contract_end_at, 'contract_end_at')
        : complex.contract_end_at;

    if (nextContractStartAt && nextContractEndAt && nextContractStartAt > nextContractEndAt) {
        throw createError('Tanggal mulai kontrak (contract_start_at) tidak boleh lebih besar dari tanggal berakhir (contract_end_at).', 400);
    }

    await complex.update(
        {
            code: nextCode,
            name: nextName,
            bulog_branch_id: nextBulogBranchId,
            contract_number: payload.contract_number !== undefined
                ? (payload.contract_number ? String(payload.contract_number).trim() : null)
                : complex.contract_number,
            contract_start_at: nextContractStartAt,
            contract_end_at: nextContractEndAt,
            region_id: nextRegionId,
            street_address: nextStreetAddress,
            head_user_id: nextHeadUserId,
            status: nextStatus
        },
        { auditCtx }
    );

    return getWarehouseComplexByIdService(id);
};

const deleteWarehouseComplexService = async (id, auditCtx = {}) => {
    const complex = await WarehouseComplex.findByPk(id);
    if (!complex) {
        throw createError('Data kompleks pergudangan tidak ditemukan.', 404);
    }

    await complex.destroy({ auditCtx });

    return {
        message: 'Data kompleks pergudangan berhasil dihapus'
    };
};

module.exports = {
    createWarehouseComplexService,
    getAllWarehouseComplexesService,
    getWarehouseComplexByIdService,
    updateWarehouseComplexService,
    deleteWarehouseComplexService
};
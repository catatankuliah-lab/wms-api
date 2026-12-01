// services/user.service.js
const { Op } = require('sequelize');
const sequelize = require('../config/sequelize');
const { User } = require('../models');

const ALLOWED_ROLES = [
    'SUPERADMIN',
    'COMPLEX_HEAD',
    'UNIT_HEAD',
    'QC_OFFICER',
    'WEIGH_CLERK',
    'SECURITY'
];

const ALLOWED_SORT_FIELDS = [
    'name',
    'username',
    'email',
    'role',
    'is_active',
    'created_at',
    'updated_at'
];

const createError = (message, statusCode = 400) => {
    const err = new Error(message);
    err.statusCode = statusCode;
    return err;
};

const validateAssignments = async ({ assigned_complex_id, assigned_unit_id }) => {
    if (assigned_complex_id && sequelize.models.WarehouseComplex) {
        const complex = await sequelize.models.WarehouseComplex.findByPk(assigned_complex_id);
        if (!complex) {
            throw createError('Kompleks penempatan (assigned_complex_id) tidak ditemukan.', 400);
        }
    }

    if (assigned_unit_id && sequelize.models.WarehouseUnit) {
        const unit = await sequelize.models.WarehouseUnit.findByPk(assigned_unit_id);
        if (!unit) {
            throw createError('Unit gudang penempatan (assigned_unit_id) tidak ditemukan.', 400);
        }
    }
};

const createUserService = async (payload, auditCtx = {}) => {
    const {
        name,
        username,
        email,
        password,
        password_hash,
        role,
        is_active = 1,
        assigned_complex_id = null,
        assigned_unit_id = null
    } = payload;

    const rawPassword = password || password_hash;
    if (!rawPassword) {
        throw createError('Password wajib diisi.', 400);
    }

    if (!ALLOWED_ROLES.includes(role)) {
        throw createError(`Role "${role}" tidak valid.`, 400);
    }

    const existingUsername = await User.findOne({ where: { username } });
    if (existingUsername) {
        throw createError(`Username "${username}" sudah digunakan.`, 400);
    }

    const existingEmail = await User.findOne({ where: { email } });
    if (existingEmail) {
        throw createError(`Email "${email}" sudah digunakan.`, 400);
    }

    await validateAssignments({ assigned_complex_id, assigned_unit_id });

    const created = await User.create(
        {
            name,
            username,
            email,
            password_hash: rawPassword,
            role,
            is_active: is_active ? 1 : 0,
            assigned_complex_id,
            assigned_unit_id
        },
        { auditCtx }
    );

    return created.toJSON();
};

const getAllUsersService = async (query = {}) => {
    const page = Math.max(parseInt(query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 100);
    const offset = (page - 1) * limit;

    const where = {};

    // 1. Pencarian kata kunci (name, username, email)
    const keyword = query.search ? String(query.search).trim() : '';
    if (keyword) {
        where[Op.or] = [
            { name: { [Op.like]: `%${keyword}%` } },
            { username: { [Op.like]: `%${keyword}%` } },
            { email: { [Op.like]: `%${keyword}%` } }
        ];
    }

    // 2. Filter role (mendukung 1 role atau multi-role dipisah koma)
    if (query.role) {
        const roles = String(query.role)
            .split(',')
            .map((r) => r.trim().toUpperCase())
            .filter(Boolean);

        const invalidRoles = roles.filter((r) => !ALLOWED_ROLES.includes(r));
        if (invalidRoles.length > 0) {
            throw createError(`Filter role tidak valid: ${invalidRoles.join(', ')}`, 400);
        }

        where.role = roles.length > 1 ? { [Op.in]: roles } : roles[0];
    }

    // 3. Filter status aktif (1 / 0)
    if (query.is_active !== undefined && query.is_active !== '') {
        where.is_active = query.is_active === 'true' || query.is_active === '1' ? 1 : 0;
    }

    // 4. Filter penempatan gudang (atau user yang belum ditempatkan)
    if (query.unassigned === 'true' || query.unassigned === '1') {
        where.assigned_complex_id = { [Op.is]: null };
        where.assigned_unit_id = { [Op.is]: null };
    } else {
        if (query.assigned_complex_id) {
            where.assigned_complex_id = query.assigned_complex_id;
        }
        if (query.assigned_unit_id) {
            where.assigned_unit_id = query.assigned_unit_id;
        }
    }

    // 5. Filter rentang tanggal pembuatan akun (created_at)
    if (query.start_date || query.end_date) {
        where.created_at = {};
        if (query.start_date) {
            where.created_at[Op.gte] = new Date(`${query.start_date}T00:00:00.000+07:00`);
        }
        if (query.end_date) {
            where.created_at[Op.lte] = new Date(`${query.end_date}T23:59:59.999+07:00`);
        }
    }

    // 6. Sorting dinamis dengan whitelist
    const sortBy = ALLOWED_SORT_FIELDS.includes(query.sort_by) ? query.sort_by : 'created_at';
    const sortOrder = String(query.sort_order).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const { count, rows } = await User.findAndCountAll({
        where,
        attributes: { exclude: ['password_hash'] },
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

const getUserByIdService = async (id) => {
    const user = await User.findByPk(id, {
        attributes: { exclude: ['password_hash'] }
    });

    if (!user) {
        throw createError('Data pengguna tidak ditemukan.', 404);
    }

    return user;
};

const updateUserService = async (id, payload, auditCtx = {}) => {
    const user = await User.findByPk(id);
    if (!user) {
        throw createError('Data pengguna tidak ditemukan.', 404);
    }

    const nextUsername = payload.username ?? user.username;
    const nextEmail = payload.email ?? user.email;
    const nextRole = payload.role ?? user.role;
    const nextComplexId = payload.assigned_complex_id !== undefined
        ? payload.assigned_complex_id
        : user.assigned_complex_id;
    const nextUnitId = payload.assigned_unit_id !== undefined
        ? payload.assigned_unit_id
        : user.assigned_unit_id;

    if (!ALLOWED_ROLES.includes(nextRole)) {
        throw createError(`Role "${nextRole}" tidak valid.`, 400);
    }

    if (nextUsername !== user.username) {
        const dupUsername = await User.findOne({
            where: { username: nextUsername, id: { [Op.ne]: id } }
        });
        if (dupUsername) {
            throw createError(`Username "${nextUsername}" sudah digunakan.`, 400);
        }
    }

    if (nextEmail !== user.email) {
        const dupEmail = await User.findOne({
            where: { email: nextEmail, id: { [Op.ne]: id } }
        });
        if (dupEmail) {
            throw createError(`Email "${nextEmail}" sudah digunakan.`, 400);
        }
    }

    await validateAssignments({
        assigned_complex_id: nextComplexId,
        assigned_unit_id: nextUnitId
    });

    const updateData = {
        name: payload.name ?? user.name,
        username: nextUsername,
        email: nextEmail,
        role: nextRole,
        is_active: payload.is_active !== undefined
            ? (payload.is_active ? 1 : 0)
            : user.is_active,
        assigned_complex_id: nextComplexId,
        assigned_unit_id: nextUnitId
    };

    const newPassword = payload.password || payload.password_hash;
    if (newPassword) {
        updateData.password_hash = newPassword;
    }

    await user.update(updateData, { auditCtx });

    return user.toJSON();
};

const deleteUserService = async (id, auditCtx = {}) => {
    const user = await User.findByPk(id);
    if (!user) {
        throw createError('Data pengguna tidak ditemukan.', 404);
    }

    if (auditCtx.actorId && auditCtx.actorId === id) {
        throw createError('Tidak dapat menghapus akun sendiri yang sedang aktif.', 400);
    }

    await user.destroy({ auditCtx });

    return {
        message: 'Data pengguna berhasil dihapus'
    };
};

module.exports = {
    createUserService,
    getAllUsersService,
    getUserByIdService,
    updateUserService,
    deleteUserService
};
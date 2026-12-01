const { Op } = require('sequelize');
const { ActivityLog, User } = require('../models');

const createError = (message, statusCode = 400) => {
    const err = new Error(message);
    err.statusCode = statusCode;
    return err;
};

const getAllActivityLogsService = async (query = {}) => {
    const page = Math.max(parseInt(query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 100);
    const offset = (page - 1) * limit;

    const where = {};

    if (query.table_name) {
        where.table_name = query.table_name;
    }
    if (query.record_id) {
        where.record_id = query.record_id;
    }
    if (query.action) {
        where.action = query.action;
    }
    if (query.actor_id) {
        where.actor_id = query.actor_id;
    }

    if (query.start_date || query.end_date) {
        where.created_at = {};
        if (query.start_date) {
            where.created_at[Op.gte] = new Date(query.start_date);
        }
        if (query.end_date) {
            where.created_at[Op.lte] = new Date(query.end_date);
        }
    }

    if (query.search) {
        where[Op.or] = [
            { table_name: { [Op.like]: `%${query.search}%` } },
            { record_id: { [Op.like]: `%${query.search}%` } },
            { ip_address: { [Op.like]: `%${query.search}%` } }
        ];
    }

    const { count, rows } = await ActivityLog.findAndCountAll({
        where,
        include: [
            {
                model: User,
                as: 'actor',
                attributes: ['id', 'name', 'username', 'role']
            }
        ],
        order: [['created_at', 'DESC']],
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

const getActivityLogByIdService = async (id) => {
    const log = await ActivityLog.findByPk(id, {
        include: [
            {
                model: User,
                as: 'actor',
                attributes: ['id', 'name', 'username', 'email', 'role']
            }
        ]
    });

    if (!log) {
        throw createError('Data activity log tidak ditemukan.', 404);
    }

    return log;
};

module.exports = {
    getAllActivityLogsService,
    getActivityLogByIdService
};
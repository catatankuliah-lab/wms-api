const {
    createUserService,
    getAllUsersService,
    getUserByIdService,
    updateUserService,
    deleteUserService
} = require('../services/user.service');

const getAuditContext = (req) => ({
    actorId: req.user ? req.user.id : null,
    meta: {
        ipAddress: req.ip || req.connection?.remoteAddress || null,
        userAgent: req.get('user-agent') || null
    }
});

const createUser = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await createUserService(req.body, auditCtx);

        return res.status(201).json({
            status: 'success',
            message: 'Pengguna berhasil ditambahkan',
            data: result
        });
    } catch (error) {
        const statusCode = error.statusCode || 400;
        return res.status(statusCode).json({
            status: 'error',
            message: error.message
        });
    }
};

const getUsers = async (req, res) => {
    try {
        const result = await getAllUsersService(req.query);

        return res.status(200).json({
            status: 'success',
            message: 'Berhasil mengambil data pengguna',
            totalData: result.totalData,
            totalPages: result.totalPages,
            currentPage: result.currentPage,
            data: result.data
        });
    } catch (error) {
        const statusCode = error.statusCode || 500;
        return res.status(statusCode).json({
            status: 'error',
            message: error.message
        });
    }
};

const getUserById = async (req, res) => {
    try {
        const result = await getUserByIdService(req.params.id);

        return res.status(200).json({
            status: 'success',
            message: 'Detail pengguna ditemukan',
            data: result
        });
    } catch (error) {
        const statusCode = error.statusCode || 404;
        return res.status(statusCode).json({
            status: 'error',
            message: error.message
        });
    }
};

const updateUser = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await updateUserService(req.params.id, req.body, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Data pengguna berhasil diupdate',
            data: result
        });
    } catch (error) {
        const statusCode = error.statusCode || 400;
        return res.status(statusCode).json({
            status: 'error',
            message: error.message
        });
    }
};

const deleteUser = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await deleteUserService(req.params.id, auditCtx);

        return res.status(200).json({
            status: 'success',
            ...result
        });
    } catch (error) {
        const statusCode = error.statusCode || 404;
        return res.status(statusCode).json({
            status: 'error',
            message: error.message
        });
    }
};

module.exports = {
    createUser,
    getUsers,
    getUserById,
    updateUser,
    deleteUser
};
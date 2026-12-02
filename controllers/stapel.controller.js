const {
    createStapelService,
    getAllStapelsService,
    getStapelByIdService,
    updateStapelService,
    deleteStapelService
} = require('../services/stapel.service');

const getAuditContext = (req) => ({
    actorId: req.user ? req.user.id : null,
    meta: {
        ipAddress: req.ip || req.connection?.remoteAddress || null,
        userAgent: req.get('user-agent') || null
    }
});

const createStapel = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await createStapelService(req.body, auditCtx);

        return res.status(201).json({
            status: 'success',
            message: 'Stapel berhasil ditambahkan',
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

const getStapels = async (req, res) => {
    try {
        const result = await getAllStapelsService(req.query);

        return res.status(200).json({
            status: 'success',
            message: 'Berhasil mengambil data stapel',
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

const getStapelById = async (req, res) => {
    try {
        const result = await getStapelByIdService(req.params.id);

        return res.status(200).json({
            status: 'success',
            message: 'Detail stapel ditemukan',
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

const updateStapel = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await updateStapelService(req.params.id, req.body, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Data stapel berhasil diupdate',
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

const deleteStapel = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await deleteStapelService(req.params.id, auditCtx);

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
    createStapel,
    getStapels,
    getStapelById,
    updateStapel,
    deleteStapel
};
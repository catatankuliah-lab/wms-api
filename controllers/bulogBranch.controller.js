const {
    createBulogBranchService,
    getAllBulogBranchesService,
    getBulogBranchByIdService,
    updateBulogBranchService,
    deleteBulogBranchService
} = require('../services/bulogBranch.service');

const getAuditContext = (req) => ({
    actorId: req.user ? req.user.id : null,
    meta: {
        ipAddress: req.ip || req.connection?.remoteAddress || null,
        userAgent: req.get('user-agent') || null
    }
});

const createBulogBranch = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await createBulogBranchService(req.body, auditCtx);

        return res.status(201).json({
            status: 'success',
            message: 'Kantor cabang Bulog berhasil ditambahkan',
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

const getBulogBranches = async (req, res) => {
    try {
        const result = await getAllBulogBranchesService(req.query);

        return res.status(200).json({
            status: 'success',
            message: 'Berhasil mengambil data kantor cabang Bulog',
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

const getBulogBranchById = async (req, res) => {
    try {
        const result = await getBulogBranchByIdService(req.params.id);

        return res.status(200).json({
            status: 'success',
            message: 'Detail kantor cabang Bulog ditemukan',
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

const updateBulogBranch = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await updateBulogBranchService(req.params.id, req.body, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Data kantor cabang Bulog berhasil diupdate',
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

const deleteBulogBranch = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await deleteBulogBranchService(req.params.id, auditCtx);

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
    createBulogBranch,
    getBulogBranches,
    getBulogBranchById,
    updateBulogBranch,
    deleteBulogBranch
};
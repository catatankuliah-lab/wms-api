const {
    createStockOpnameService,
    getAllStockOpnamesService,
    getStockOpnameByIdService,
    updateStockOpnameService,
    approveStockOpnameService,
    uploadStockOpnameApprovedDocService,
    postStockOpnameService,
    cancelStockOpnameService,
    deleteStockOpnameService
} = require('../services/stockOpname.service');

const getAuditContext = (req) => ({
    actorId: req.user ? req.user.id : null,
    meta: {
        ipAddress: req.ip || req.connection?.remoteAddress || null,
        userAgent: req.get('user-agent') || null
    }
});

const createStockOpname = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await createStockOpnameService(req.body, auditCtx);

        return res.status(201).json({
            status: 'success',
            message: 'Dokumen Stock Opname berhasil dibuat',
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

const getStockOpnames = async (req, res) => {
    try {
        const result = await getAllStockOpnamesService(req.query);

        return res.status(200).json({
            status: 'success',
            message: 'Berhasil mengambil data Stock Opname',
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

const getStockOpnameById = async (req, res) => {
    try {
        const result = await getStockOpnameByIdService(req.params.id);

        return res.status(200).json({
            status: 'success',
            message: 'Detail Stock Opname ditemukan',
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

const updateStockOpname = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await updateStockOpnameService(req.params.id, req.body, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Dokumen Stock Opname berhasil diupdate',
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

const approveStockOpname = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await approveStockOpnameService(req.params.id, req.body, req.file, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: `Status persetujuan Stock Opname diperbarui menjadi ${result.approval_status}`,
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

const uploadStockOpnameApprovedDoc = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await uploadStockOpnameApprovedDocService(req.params.id, req.file, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Berita Acara Stock Opname berhasil diunggah',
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

const postStockOpname = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await postStockOpnameService(req.params.id, req.body, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Stock Opname berhasil diposting dan saldo batch, stapel, serta unit gudang telah disesuaikan',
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

const cancelStockOpname = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await cancelStockOpnameService(req.params.id, req.body, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Dokumen Stock Opname berhasil dibatalkan',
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

const deleteStockOpname = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await deleteStockOpnameService(req.params.id, auditCtx);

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
    createStockOpname,
    getStockOpnames,
    getStockOpnameById,
    updateStockOpname,
    approveStockOpname,
    uploadStockOpnameApprovedDoc,
    postStockOpname,
    cancelStockOpname,
    deleteStockOpname
};
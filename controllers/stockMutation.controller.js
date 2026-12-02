const {
    createStockMutationService,
    getAllStockMutationsService,
    getStockMutationByIdService,
    updateStockMutationService,
    approveStockMutationService,
    uploadStockMutationApprovedDocService,
    postStockMutationService,
    cancelStockMutationService,
    deleteStockMutationService
} = require('../services/stockMutation.service');

const getAuditContext = (req) => ({
    actorId: req.user ? req.user.id : null,
    meta: {
        ipAddress: req.ip || req.connection?.remoteAddress || null,
        userAgent: req.get('user-agent') || null
    }
});

const createStockMutation = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await createStockMutationService(req.body, auditCtx);

        return res.status(201).json({
            status: 'success',
            message: 'Transaksi Mutasi Stok berhasil dibuat',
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

const getStockMutations = async (req, res) => {
    try {
        const result = await getAllStockMutationsService(req.query);

        return res.status(200).json({
            status: 'success',
            message: 'Berhasil mengambil data transaksi Mutasi Stok',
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

const getStockMutationById = async (req, res) => {
    try {
        const result = await getStockMutationByIdService(req.params.id);

        return res.status(200).json({
            status: 'success',
            message: 'Detail transaksi Mutasi Stok ditemukan',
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

const updateStockMutation = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await updateStockMutationService(req.params.id, req.body, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Transaksi Mutasi Stok berhasil diupdate',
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

const approveStockMutation = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await approveStockMutationService(req.params.id, req.body, req.file, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: `Status persetujuan Mutasi Stok diperbarui menjadi ${result.approval_status}`,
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

const uploadStockMutationApprovedDoc = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await uploadStockMutationApprovedDocService(req.params.id, req.file, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Dokumen bukti ACC Mutasi Stok berhasil diunggah',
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

const postStockMutation = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await postStockMutationService(req.params.id, req.body, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Transaksi Mutasi Stok berhasil diposting dan stok stapel asal/tujuan telah diperbarui',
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

const cancelStockMutation = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await cancelStockMutationService(req.params.id, req.body, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Transaksi Mutasi Stok berhasil dibatalkan',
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

const deleteStockMutation = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await deleteStockMutationService(req.params.id, auditCtx);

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
    createStockMutation,
    getStockMutations,
    getStockMutationById,
    updateStockMutation,
    approveStockMutation,
    uploadStockMutationApprovedDoc,
    postStockMutation,
    cancelStockMutation,
    deleteStockMutation
};
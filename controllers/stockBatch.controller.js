const {
    createStockBatchService,
    getAllStockBatchesService,
    getStockBatchByIdService,
    updateStockBatchService,
    deleteStockBatchService
} = require('../services/stockBatch.service');

const getAuditContext = (req) => ({
    actorId: req.user ? req.user.id : null,
    meta: {
        ipAddress: req.ip || req.connection?.remoteAddress || null,
        userAgent: req.get('user-agent') || null
    }
});

const createStockBatch = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await createStockBatchService(req.body, auditCtx);

        return res.status(201).json({
            status: 'success',
            message: 'Batch stok berhasil ditambahkan',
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

const getStockBatches = async (req, res) => {
    try {
        const result = await getAllStockBatchesService(req.query);

        return res.status(200).json({
            status: 'success',
            message: 'Berhasil mengambil data batch stok',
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

const getStockBatchById = async (req, res) => {
    try {
        const result = await getStockBatchByIdService(req.params.id);

        return res.status(200).json({
            status: 'success',
            message: 'Detail batch stok ditemukan',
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

const updateStockBatch = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await updateStockBatchService(req.params.id, req.body, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Data batch stok berhasil diupdate',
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

const deleteStockBatch = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await deleteStockBatchService(req.params.id, auditCtx);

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
    createStockBatch,
    getStockBatches,
    getStockBatchById,
    updateStockBatch,
    deleteStockBatch
};
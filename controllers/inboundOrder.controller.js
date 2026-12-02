const {
    createInboundOrderService,
    getAllInboundOrdersService,
    getInboundOrderByIdService,
    updateInboundOrderService,
    approveInboundOrderService,
    uploadInboundApprovedDocService,
    postInboundOrderService,
    cancelInboundOrderService,
    deleteInboundOrderService
} = require('../services/inboundOrder.service');

const getAuditContext = (req) => ({
    actorId: req.user ? req.user.id : null,
    meta: {
        ipAddress: req.ip || req.connection?.remoteAddress || null,
        userAgent: req.get('user-agent') || null
    }
});

const createInboundOrder = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await createInboundOrderService(req.body, auditCtx);

        return res.status(201).json({
            status: 'success',
            message: 'Transaksi Inbound berhasil dibuat',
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

const getInboundOrders = async (req, res) => {
    try {
        const result = await getAllInboundOrdersService(req.query);

        return res.status(200).json({
            status: 'success',
            message: 'Berhasil mengambil data transaksi Inbound',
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

const getInboundOrderById = async (req, res) => {
    try {
        const result = await getInboundOrderByIdService(req.params.id);

        return res.status(200).json({
            status: 'success',
            message: 'Detail transaksi Inbound ditemukan',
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

const updateInboundOrder = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await updateInboundOrderService(req.params.id, req.body, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Transaksi Inbound berhasil diupdate',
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

const approveInboundOrder = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await approveInboundOrderService(req.params.id, req.body, req.file, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: `Status persetujuan Inbound diperbarui menjadi ${result.approval_status}`,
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

const uploadInboundApprovedDoc = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await uploadInboundApprovedDocService(req.params.id, req.file, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Dokumen bukti ACC Inbound berhasil diunggah',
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

const postInboundOrder = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await postInboundOrderService(req.params.id, req.body, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Transaksi Inbound berhasil diposting ke batch stok, stapel, dan unit gudang',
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

const cancelInboundOrder = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await cancelInboundOrderService(req.params.id, req.body, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Transaksi Inbound berhasil dibatalkan',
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

const deleteInboundOrder = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await deleteInboundOrderService(req.params.id, auditCtx);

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
    createInboundOrder,
    getInboundOrders,
    getInboundOrderById,
    updateInboundOrder,
    approveInboundOrder,
    uploadInboundApprovedDoc,
    postInboundOrder,
    cancelInboundOrder,
    deleteInboundOrder
};
const {
    createOutboundOrderService,
    getAllOutboundOrdersService,
    getOutboundOrderByIdService,
    updateOutboundOrderService,
    approveOutboundOrderService,
    uploadOutboundApprovedDocService,
    postOutboundOrderService,
    cancelOutboundOrderService,
    deleteOutboundOrderService
} = require('../services/outboundOrder.service');

const getAuditContext = (req) => ({
    actorId: req.user ? req.user.id : null,
    meta: {
        ipAddress: req.ip || req.connection?.remoteAddress || null,
        userAgent: req.get('user-agent') || null
    }
});

const createOutboundOrder = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await createOutboundOrderService(req.body, auditCtx);

        return res.status(201).json({
            status: 'success',
            message: 'Transaksi Outbound / DO berhasil dibuat',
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

const getOutboundOrders = async (req, res) => {
    try {
        const result = await getAllOutboundOrdersService(req.query);

        return res.status(200).json({
            status: 'success',
            message: 'Berhasil mengambil data transaksi Outbound',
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

const getOutboundOrderById = async (req, res) => {
    try {
        const result = await getOutboundOrderByIdService(req.params.id);

        return res.status(200).json({
            status: 'success',
            message: 'Detail transaksi Outbound ditemukan',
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

const updateOutboundOrder = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await updateOutboundOrderService(req.params.id, req.body, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Transaksi Outbound berhasil diupdate',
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

const approveOutboundOrder = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await approveOutboundOrderService(req.params.id, req.body, req.file, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: `Status persetujuan Outbound diperbarui menjadi ${result.approval_status}`,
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

const uploadOutboundApprovedDoc = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await uploadOutboundApprovedDocService(req.params.id, req.file, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Dokumen bukti ACC Outbound berhasil diunggah',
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

const postOutboundOrder = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await postOutboundOrderService(req.params.id, req.body, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Transaksi Outbound berhasil diposting dan stok batch, stapel, serta unit gudang telah diperbarui',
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

const cancelOutboundOrder = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await cancelOutboundOrderService(req.params.id, req.body, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Transaksi Outbound berhasil dibatalkan',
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

const deleteOutboundOrder = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await deleteOutboundOrderService(req.params.id, auditCtx);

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
    createOutboundOrder,
    getOutboundOrders,
    getOutboundOrderById,
    updateOutboundOrder,
    approveOutboundOrder,
    uploadOutboundApprovedDoc,
    postOutboundOrder,
    cancelOutboundOrder,
    deleteOutboundOrder
};
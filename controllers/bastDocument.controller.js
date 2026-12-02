const {
    createBastDocumentService,
    getAllBastDocumentsService,
    getBastDocumentByIdService,
    updateBastDocumentService,
    approveBastDocumentService,
    uploadBastApprovedDocService,
    issueBastDocumentService,
    cancelBastDocumentService,
    deleteBastDocumentService
} = require('../services/bastDocument.service');

const getAuditContext = (req) => ({
    actorId: req.user ? req.user.id : null,
    meta: {
        ipAddress: req.ip || req.connection?.remoteAddress || null,
        userAgent: req.get('user-agent') || null
    }
});

const createBastDocument = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await createBastDocumentService(req.body, auditCtx);

        return res.status(201).json({
            status: 'success',
            message: 'Dokumen BAST berhasil dibuat',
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

const getBastDocuments = async (req, res) => {
    try {
        const result = await getAllBastDocumentsService(req.query);

        return res.status(200).json({
            status: 'success',
            message: 'Berhasil mengambil data dokumen BAST',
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

const getBastDocumentById = async (req, res) => {
    try {
        const result = await getBastDocumentByIdService(req.params.id);

        return res.status(200).json({
            status: 'success',
            message: 'Detail dokumen BAST ditemukan',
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

const updateBastDocument = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await updateBastDocumentService(req.params.id, req.body, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Dokumen BAST berhasil diupdate',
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

const approveBastDocument = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await approveBastDocumentService(req.params.id, req.body, req.file, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: `Status persetujuan BAST diperbarui menjadi ${result.approval_status}`,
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

const uploadBastApprovedDoc = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await uploadBastApprovedDocService(req.params.id, req.file, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Scan dokumen BAST bertanda tangan berhasil diunggah',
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

const issueBastDocument = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await issueBastDocumentService(req.params.id, req.body, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Dokumen BAST resmi diterbitkan (ISSUED)',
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

const cancelBastDocument = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await cancelBastDocumentService(req.params.id, req.body, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Dokumen BAST berhasil dibatalkan',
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

const deleteBastDocument = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await deleteBastDocumentService(req.params.id, auditCtx);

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
    createBastDocument,
    getBastDocuments,
    getBastDocumentById,
    updateBastDocument,
    approveBastDocument,
    uploadBastApprovedDoc,
    issueBastDocument,
    cancelBastDocument,
    deleteBastDocument
};
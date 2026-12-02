const {
    createCounterpartyService,
    getAllCounterpartiesService,
    getCounterpartyByIdService,
    updateCounterpartyService,
    deleteCounterpartyService
} = require('../services/counterparty.service');

const getAuditContext = (req) => ({
    actorId: req.user ? req.user.id : null,
    meta: {
        ipAddress: req.ip || req.connection?.remoteAddress || null,
        userAgent: req.get('user-agent') || null
    }
});

const createCounterparty = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await createCounterpartyService(req.body, auditCtx);

        return res.status(201).json({
            status: 'success',
            message: 'Rekanan berhasil ditambahkan',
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

const getCounterparties = async (req, res) => {
    try {
        const result = await getAllCounterpartiesService(req.query);

        return res.status(200).json({
            status: 'success',
            message: 'Berhasil mengambil data rekanan',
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

const getCounterpartyById = async (req, res) => {
    try {
        const result = await getCounterpartyByIdService(req.params.id);

        return res.status(200).json({
            status: 'success',
            message: 'Detail rekanan ditemukan',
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

const updateCounterparty = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await updateCounterpartyService(req.params.id, req.body, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Data rekanan berhasil diupdate',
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

const deleteCounterparty = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await deleteCounterpartyService(req.params.id, auditCtx);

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
    createCounterparty,
    getCounterparties,
    getCounterpartyById,
    updateCounterparty,
    deleteCounterparty
};
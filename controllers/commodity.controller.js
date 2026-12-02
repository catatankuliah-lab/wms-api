const {
    createCommodityService,
    getAllCommoditiesService,
    getCommodityByIdService,
    updateCommodityService,
    deleteCommodityService
} = require('../services/commodity.service');

const getAuditContext = (req) => ({
    actorId: req.user ? req.user.id : null,
    meta: {
        ipAddress: req.ip || req.connection?.remoteAddress || null,
        userAgent: req.get('user-agent') || null
    }
});

const createCommodity = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await createCommodityService(req.body, auditCtx);

        return res.status(201).json({
            status: 'success',
            message: 'Komoditi berhasil ditambahkan',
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

const getCommodities = async (req, res) => {
    try {
        const result = await getAllCommoditiesService(req.query);

        return res.status(200).json({
            status: 'success',
            message: 'Berhasil mengambil data komoditi',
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

const getCommodityById = async (req, res) => {
    try {
        const result = await getCommodityByIdService(req.params.id);

        return res.status(200).json({
            status: 'success',
            message: 'Detail komoditi ditemukan',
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

const updateCommodity = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await updateCommodityService(req.params.id, req.body, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Data komoditi berhasil diupdate',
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

const deleteCommodity = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await deleteCommodityService(req.params.id, auditCtx);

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
    createCommodity,
    getCommodities,
    getCommodityById,
    updateCommodity,
    deleteCommodity
};
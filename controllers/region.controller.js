const {
    createRegionService,
    getAllRegionsService,
    getRegionByIdService,
    updateRegionService,
    deleteRegionService
} = require('../services/region.service');

const getAuditContext = (req) => ({
    actorId: req.user ? req.user.id : null,
    meta: {
        ipAddress: req.ip,
        userAgent: req.get('user-agent') || null
    }
});

const createRegion = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await createRegionService(req.body, auditCtx);

        return res.status(201).json({
            status: 'success',
            message: 'Wilayah berhasil ditambahkan',
            data: result
        });
    } catch (error) {
        return res.status(400).json({
            status: 'error',
            message: error.message
        });
    }
};

const getRegions = async (req, res) => {
    try {
        const result = await getAllRegionsService(req.query);

        return res.status(200).json({
            status: 'success',
            message: 'Berhasil mengambil data wilayah',
            totalData: result.totalData,
            totalPages: result.totalPages,
            currentPage: result.currentPage,
            data: result.data
        });
    } catch (error) {
        return res.status(500).json({
            status: 'error',
            message: error.message
        });
    }
};

const getRegionById = async (req, res) => {
    try {
        const result = await getRegionByIdService(req.params.id);

        return res.status(200).json({
            status: 'success',
            message: 'Detail wilayah ditemukan',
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

const updateRegion = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await updateRegionService(req.params.id, req.body, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Data wilayah berhasil diupdate',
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

const deleteRegion = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await deleteRegionService(req.params.id, auditCtx);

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
    createRegion,
    getRegions,
    getRegionById,
    updateRegion,
    deleteRegion
};
const {
    createPackagingTypeService,
    getAllPackagingTypesService,
    getPackagingTypeByIdService,
    updatePackagingTypeService,
    deletePackagingTypeService
} = require('../services/packagingType.service');

const getAuditContext = (req) => ({
    actorId: req.user ? req.user.id : null,
    meta: {
        ipAddress: req.ip || req.connection?.remoteAddress || null,
        userAgent: req.get('user-agent') || null
    }
});

const createPackagingType = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await createPackagingTypeService(req.body, auditCtx);

        return res.status(201).json({
            status: 'success',
            message: 'Jenis kemasan berhasil ditambahkan',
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

const getPackagingTypes = async (req, res) => {
    try {
        const result = await getAllPackagingTypesService(req.query);

        return res.status(200).json({
            status: 'success',
            message: 'Berhasil mengambil data jenis kemasan',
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

const getPackagingTypeById = async (req, res) => {
    try {
        const result = await getPackagingTypeByIdService(req.params.id);

        return res.status(200).json({
            status: 'success',
            message: 'Detail jenis kemasan ditemukan',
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

const updatePackagingType = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await updatePackagingTypeService(req.params.id, req.body, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Data jenis kemasan berhasil diupdate',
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

const deletePackagingType = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await deletePackagingTypeService(req.params.id, auditCtx);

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
    createPackagingType,
    getPackagingTypes,
    getPackagingTypeById,
    updatePackagingType,
    deletePackagingType
};
const {
    createWarehouseComplexService,
    getAllWarehouseComplexesService,
    getWarehouseComplexByIdService,
    updateWarehouseComplexService,
    deleteWarehouseComplexService
} = require('../services/warehouseComplex.service');

const getAuditContext = (req) => ({
    actorId: req.user ? req.user.id : null,
    meta: {
        ipAddress: req.ip || req.connection?.remoteAddress || null,
        userAgent: req.get('user-agent') || null
    }
});

const createWarehouseComplex = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await createWarehouseComplexService(req.body, auditCtx);

        return res.status(201).json({
            status: 'success',
            message: 'Kompleks pergudangan berhasil ditambahkan',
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

const getWarehouseComplexes = async (req, res) => {
    try {
        const result = await getAllWarehouseComplexesService(req.query);

        return res.status(200).json({
            status: 'success',
            message: 'Berhasil mengambil data kompleks pergudangan',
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

const getWarehouseComplexById = async (req, res) => {
    try {
        const result = await getWarehouseComplexByIdService(req.params.id);

        return res.status(200).json({
            status: 'success',
            message: 'Detail kompleks pergudangan ditemukan',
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

const updateWarehouseComplex = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await updateWarehouseComplexService(req.params.id, req.body, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Data kompleks pergudangan berhasil diupdate',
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

const deleteWarehouseComplex = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await deleteWarehouseComplexService(req.params.id, auditCtx);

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
    createWarehouseComplex,
    getWarehouseComplexes,
    getWarehouseComplexById,
    updateWarehouseComplex,
    deleteWarehouseComplex
};
const {
    createWarehouseUnitService,
    getAllWarehouseUnitsService,
    getWarehouseUnitByIdService,
    updateWarehouseUnitService,
    deleteWarehouseUnitService
} = require('../services/warehouseUnit.service');

const getAuditContext = (req) => ({
    actorId: req.user ? req.user.id : null,
    meta: {
        ipAddress: req.ip || req.connection?.remoteAddress || null,
        userAgent: req.get('user-agent') || null
    }
});

const createWarehouseUnit = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await createWarehouseUnitService(req.body, auditCtx);

        return res.status(201).json({
            status: 'success',
            message: 'Unit gudang berhasil ditambahkan',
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

const getWarehouseUnits = async (req, res) => {
    try {
        const result = await getAllWarehouseUnitsService(req.query);

        return res.status(200).json({
            status: 'success',
            message: 'Berhasil mengambil data unit gudang',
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

const getWarehouseUnitById = async (req, res) => {
    try {
        const result = await getWarehouseUnitByIdService(req.params.id);

        return res.status(200).json({
            status: 'success',
            message: 'Detail unit gudang ditemukan',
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

const updateWarehouseUnit = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await updateWarehouseUnitService(req.params.id, req.body, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Data unit gudang berhasil diupdate',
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

const deleteWarehouseUnit = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await deleteWarehouseUnitService(req.params.id, auditCtx);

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
    createWarehouseUnit,
    getWarehouseUnits,
    getWarehouseUnitById,
    updateWarehouseUnit,
    deleteWarehouseUnit
};
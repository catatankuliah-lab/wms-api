const {
    createWarehouseUnitTypeService,
    getAllWarehouseUnitTypesService,
    getWarehouseUnitTypeByIdService,
    updateWarehouseUnitTypeService,
    deleteWarehouseUnitTypeService
} = require('../services/warehouseUnitType.service');

const getAuditContext = (req) => ({
    actorId: req.user ? req.user.id : null,
    meta: {
        ipAddress: req.ip || req.connection?.remoteAddress || null,
        userAgent: req.get('user-agent') || null
    }
});

const createWarehouseUnitType = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await createWarehouseUnitTypeService(req.body, auditCtx);

        return res.status(201).json({
            status: 'success',
            message: 'Tipe unit gudang berhasil ditambahkan',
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

const getWarehouseUnitTypes = async (req, res) => {
    try {
        const result = await getAllWarehouseUnitTypesService(req.query);

        return res.status(200).json({
            status: 'success',
            message: 'Berhasil mengambil data tipe unit gudang',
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

const getWarehouseUnitTypeById = async (req, res) => {
    try {
        const result = await getWarehouseUnitTypeByIdService(req.params.id);

        return res.status(200).json({
            status: 'success',
            message: 'Detail tipe unit gudang ditemukan',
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

const updateWarehouseUnitType = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await updateWarehouseUnitTypeService(req.params.id, req.body, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Data tipe unit gudang berhasil diupdate',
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

const deleteWarehouseUnitType = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await deleteWarehouseUnitTypeService(req.params.id, auditCtx);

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
    createWarehouseUnitType,
    getWarehouseUnitTypes,
    getWarehouseUnitTypeById,
    updateWarehouseUnitType,
    deleteWarehouseUnitType
};
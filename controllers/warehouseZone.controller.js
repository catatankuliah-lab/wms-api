const {
    createWarehouseZoneService,
    getAllWarehouseZonesService,
    getWarehouseZoneByIdService,
    updateWarehouseZoneService,
    deleteWarehouseZoneService
} = require('../services/warehouseZone.service');

const getAuditContext = (req) => ({
    actorId: req.user ? req.user.id : null,
    meta: {
        ipAddress: req.ip || req.connection?.remoteAddress || null,
        userAgent: req.get('user-agent') || null
    }
});

const createWarehouseZone = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await createWarehouseZoneService(req.body, auditCtx);

        return res.status(201).json({
            status: 'success',
            message: 'Zona gudang berhasil ditambahkan',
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

const getWarehouseZones = async (req, res) => {
    try {
        const result = await getAllWarehouseZonesService(req.query);

        return res.status(200).json({
            status: 'success',
            message: 'Berhasil mengambil data zona gudang',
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

const getWarehouseZoneById = async (req, res) => {
    try {
        const result = await getWarehouseZoneByIdService(req.params.id);

        return res.status(200).json({
            status: 'success',
            message: 'Detail zona gudang ditemukan',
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

const updateWarehouseZone = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await updateWarehouseZoneService(req.params.id, req.body, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Data zona gudang berhasil diupdate',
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

const deleteWarehouseZone = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await deleteWarehouseZoneService(req.params.id, auditCtx);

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
    createWarehouseZone,
    getWarehouseZones,
    getWarehouseZoneById,
    updateWarehouseZone,
    deleteWarehouseZone
};
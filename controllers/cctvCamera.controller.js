const {
    createCctvCameraService,
    getAllCctvCamerasService,
    getCctvCameraByIdService,
    updateCctvCameraService,
    deleteCctvCameraService
} = require('../services/cctvCamera.service');

const getAuditContext = (req) => ({
    actorId: req.user ? req.user.id : null,
    meta: {
        ipAddress: req.ip || req.connection?.remoteAddress || null,
        userAgent: req.get('user-agent') || null
    }
});

const createCctvCamera = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await createCctvCameraService(req.body, auditCtx);

        return res.status(201).json({
            status: 'success',
            message: 'Kamera CCTV berhasil ditambahkan',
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

const getCctvCameras = async (req, res) => {
    try {
        const result = await getAllCctvCamerasService(req.query);

        return res.status(200).json({
            status: 'success',
            message: 'Berhasil mengambil data kamera CCTV',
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

const getCctvCameraById = async (req, res) => {
    try {
        const result = await getCctvCameraByIdService(req.params.id);

        return res.status(200).json({
            status: 'success',
            message: 'Detail kamera CCTV ditemukan',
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

const updateCctvCamera = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await updateCctvCameraService(req.params.id, req.body, auditCtx);

        return res.status(200).json({
            status: 'success',
            message: 'Data kamera CCTV berhasil diupdate',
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

const deleteCctvCamera = async (req, res) => {
    try {
        const auditCtx = getAuditContext(req);
        const result = await deleteCctvCameraService(req.params.id, auditCtx);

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
    createCctvCamera,
    getCctvCameras,
    getCctvCameraById,
    updateCctvCamera,
    deleteCctvCamera
};
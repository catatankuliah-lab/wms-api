const {
    getAllActivityLogsService,
    getActivityLogByIdService
} = require('../services/activityLog.service');

const getActivityLogs = async (req, res) => {
    try {
        const result = await getAllActivityLogsService(req.query);

        return res.status(200).json({
            status: 'success',
            message: 'Berhasil mengambil data activity log',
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

const getActivityLogById = async (req, res) => {
    try {
        const result = await getActivityLogByIdService(req.params.id);

        return res.status(200).json({
            status: 'success',
            message: 'Detail activity log ditemukan',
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

module.exports = {
    getActivityLogs,
    getActivityLogById
};
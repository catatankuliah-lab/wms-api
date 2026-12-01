const jwt = require('jsonwebtoken');
const { User } = require('../models');

const authMiddleware = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (authHeader && authHeader.startsWith('Bearer ')) {
            const token = authHeader.split(' ')[1];
            const decoded = jwt.verify(token, process.env.JWT_SECRET || 'dev_secret_key');
            req.user = decoded;
            return next();
        }

        // Bypass saat pengembangan lokal jika header x-user-id dikirim
        if (process.env.NODE_ENV !== 'production' && req.headers['x-user-id']) {
            req.user = { id: req.headers['x-user-id'] };
            return next();
        }

        // Izinkan pembuatan SUPERADMIN pertama jika tabel users masih kosong
        if (
            process.env.NODE_ENV !== 'production' &&
            req.baseUrl === '/api/users' &&
            req.method === 'POST'
        ) {
            const userCount = await User.count();
            if (userCount === 0) {
                req.user = null;
                return next();
            }
        }

        return res.status(401).json({
            status: 'error',
            message: 'Akses ditolak. Token autentikasi tidak ditemukan.'
        });
    } catch (error) {
        return res.status(401).json({
            status: 'error',
            message: 'Token tidak valid atau sudah kedaluwarsa.'
        });
    }
};

module.exports = authMiddleware;
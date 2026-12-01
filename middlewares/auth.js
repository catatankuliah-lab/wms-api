const jwt = require('jsonwebtoken');

const verifyToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Format: Bearer <TOKEN>

    if (!token) {
        return res.status(401).json({ 
            status: 'error', 
            message: 'Akses ditolak. Token autentikasi tidak ditemukan.' 
        });
    }

    const secretKey = process.env.JWT_SECRET || 'hrms-super-secret-key-2026';

    jwt.verify(token, secretKey, (err, decoded) => {
        if (err) {
            return res.status(403).json({ 
                status: 'error', 
                message: 'Token tidak valid atau sudah kedaluwarsa.' 
            });
        }
        
        // Simpan data payload (id & role) ke req.user supaya bisa dipakai controller berikutnya
        req.user = decoded;
        next();
    });
};

// Middleware opsional untuk membatasi role tertentu (contoh: ['Admin', 'HR'])
const requireRole = (allowedRoles = []) => {
    return (req, res, next) => {
        if (!req.user || !allowedRoles.includes(req.user.role)) {
            return res.status(403).json({ 
                status: 'error', 
                message: 'Akses dilarang. Anda tidak memiliki hak akses untuk tindakan ini.' 
            });
        }
        next();
    };
};

module.exports = { verifyToken, requireRole };
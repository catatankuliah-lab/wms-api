const fs = require('fs');
const path = require('path');
const multer = require('multer');

const UPLOAD_ROOT = path.join(__dirname, '../public/uploads/stock-mutations');

const ALLOWED_MIMES = [
    'application/pdf',
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp'
];

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const now = new Date();
        const year = String(now.getFullYear());
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const destDir = path.join(UPLOAD_ROOT, year, month);

        fs.mkdirSync(destDir, { recursive: true });
        cb(null, destDir);
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname || '').toLowerCase() || '.bin';
        const baseName = path
            .basename(file.originalname || 'ba-mutasi-acc', ext)
            .replace(/[^a-zA-Z0-9_-]/g, '_')
            .slice(0, 60);
        const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
        cb(null, `${baseName}-${uniqueSuffix}${ext}`);
    }
});

const fileFilter = (req, file, cb) => {
    if (!ALLOWED_MIMES.includes(file.mimetype)) {
        const err = new Error('Format file bukti dokumen harus PDF, JPG, JPEG, PNG, atau WEBP.');
        err.status = 400;
        return cb(err, false);
    }
    cb(null, true);
};

const stockMutationDocUpload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 15 * 1024 * 1024 // 15 MB
    }
});

module.exports = {
    stockMutationDocUpload
};
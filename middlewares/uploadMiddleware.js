const multer = require('multer');
const path = require('path');
const fs = require('fs');

/**
 * Factory function untuk membuat middleware upload Multer yang terstruktur.
 * @param {string} moduleName - Nama modul (misal: 'armada', 'dokumen_wo') untuk nama folder.
 * @returns {multer.Instance} - Instance Multer yang sudah dikonfigurasi.
 */
const createUploader = (moduleName) => {
    const storage = multer.diskStorage({
        destination: function (req, file, cb) {
            const date = new Date();
            const year = date.getFullYear();
            // Tambahkan '0' di depan bulan jika hanya 1 digit (e.g., 06 untuk Juni)
            const month = ('0' + (date.getMonth() + 1)).slice(-2);

            const dir = `uploads/${moduleName}/${year}/${month}`;

            // Buat direktori secara rekursif jika belum ada
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            cb(null, dir);
        },
        filename: function (req, file, cb) {
            // Buat nama file yang unik untuk menghindari duplikasi
            const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
            cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
        }
    });

    return multer({
        storage: storage,
        limits: { fileSize: 5 * 1024 * 1024 } // Batas ukuran file 5MB
    });
};

module.exports = createUploader;
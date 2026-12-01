const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const sequelize = require('./config/sequelize');

const app = express();

app.use(cors({
  origin: ['http://localhost:5173', 'http://192.168.1.2:5173', 'https://hrms.petrolum.cloud'],
  // origin: ['https://hrms.petrolum.cloud'],
  credentials: true
}));

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: false }));

// KONFIGURASI STATIC FOLDER YANG DISESUAIKAN KE PUBLIC/UPLOADS
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// --- ROUTES ---
const authRoutes = require('./routes/auth');
const employeeRoutes = require('./routes/employee');

app.use('/api/auth', authRoutes);
app.use('/api/employees', employeeRoutes);


// Base Endpoint
app.get('/', (req, res) => {
  res.json({
    status: 'success',
    message: 'API WRMS is running smoothly!'
  });
});

// --- GLOBAL ERROR HANDLER ---
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    status: 'error',
    message: err.message || 'Internal Server Error',
    stack: process.env.NODE_ENV === 'development' ? err.stack : {}
  });
});

// --- SERVER & DATABASE INITIALIZATION ---
const PORT = process.env.PORT || 3000;

const startServer = async () => {
  try {
    await sequelize.authenticate();
    console.log('✅ Berhasil terhubung ke database (Sequelize):', process.env.DB_NAME || '');

    app.listen(PORT, () => {
      console.log(`🚀 Server berjalan di port ${PORT}`);
    });
  } catch (error) {
    console.error('❌ Gagal konek ke database:', error.message);
    process.exit(1);
  }
};

startServer();
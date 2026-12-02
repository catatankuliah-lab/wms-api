const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const sequelize = require('./config/sequelize');

const app = express();

app.use(cors({
  origin: ['http://localhost:5173', 'http://192.168.1.2:5173', 'https://hrms.petrolum.cloud'],
  credentials: true
}));

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: false }));

app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// --- ROUTES ---
const authMiddleware = require('./middlewares/auth.middleware');
const authRoutes = require('./routes/auth.routes');
const regionRoutes = require('./routes/region.routes');
const activityLogRoutes = require('./routes/activityLog.routes');
const userRoutes = require('./routes/user.routes');
const bulogBranchRoutes = require('./routes/bulogBranch.routes');
const warehouseUnitTypeRoutes = require('./routes/warehouseUnitType.routes');
const commodityRoutes = require('./routes/commodity.routes');
const packagingTypeRoutes = require('./routes/packagingType.routes');
const counterpartyRoutes = require('./routes/counterparty.routes');
const warehouseComplexRoutes = require('./routes/warehouseComplex.routes');
const warehouseUnitRoutes = require('./routes/warehouseUnit.routes');
const warehouseZoneRoutes = require('./routes/warehouseZone.routes');
const stapelRoutes = require('./routes/stapel.routes');
const cctvCameraRoutes = require('./routes/cctvCamera.routes');
const stockBatchRoutes = require('./routes/stockBatch.routes');
const inboundOrderRoutes = require('./routes/inboundOrder.routes');
const outboundOrderRoutes = require('./routes/outboundOrder.routes');
const stockMutationRoutes = require('./routes/stockMutation.routes');
const stockOpnameRoutes = require('./routes/stockOpname.routes');
const bastDocumentRoutes = require('./routes/bastDocument.routes');

app.use('/api/auth', authRoutes);
app.use('/api/users', authMiddleware, userRoutes);
app.use('/api/regions', authMiddleware, regionRoutes);
app.use('/api/bulog-branches', authMiddleware, bulogBranchRoutes);
app.use('/api/warehouse-unit-types', authMiddleware, warehouseUnitTypeRoutes);
app.use('/api/commodities', authMiddleware, commodityRoutes);
app.use('/api/packaging-types', authMiddleware, packagingTypeRoutes);
app.use('/api/counterparties', authMiddleware, counterpartyRoutes);
app.use('/api/warehouse-complexes', authMiddleware, warehouseComplexRoutes);
app.use('/api/warehouse-units', authMiddleware, warehouseUnitRoutes);
app.use('/api/warehouse-zones', authMiddleware, warehouseZoneRoutes);
app.use('/api/stapels', authMiddleware, stapelRoutes);
app.use('/api/cctv-cameras', authMiddleware, cctvCameraRoutes);
app.use('/api/stock-batches', authMiddleware, stockBatchRoutes);
app.use('/api/inbound-orders', authMiddleware, inboundOrderRoutes);
app.use('/api/outbound-orders', authMiddleware, outboundOrderRoutes);
app.use('/api/stock-mutations', authMiddleware, stockMutationRoutes);
app.use('/api/stock-opnames', authMiddleware, stockOpnameRoutes);
app.use('/api/bast-documents', authMiddleware, bastDocumentRoutes);
app.use('/api/activity-logs', authMiddleware, activityLogRoutes);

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
    console.log('Berhasil terhubung ke database (Sequelize):', process.env.DB_NAME || '');

    app.listen(PORT, () => {
      console.log(`Server berjalan di port ${PORT}`);
    });
  } catch (error) {
    console.error('Gagal konek ke database:', error.message);
    process.exit(1);
  }
};

startServer();
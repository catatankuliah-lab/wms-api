const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const sequelize = require('./config/sequelize');

const app = express();

app.use(cors({
  // origin: ['http://localhost:5173', 'http://192.168.1.2:5173', 'https://hrms.petrolum.cloud'],
  origin: ['https://hrms.petrolum.cloud'],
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
const companyRoutes = require('./routes/company');
const branchRoutes = require('./routes/branch');
const departmentRoutes = require('./routes/department');
const jobPositionRoutes = require('./routes/job_position');
const projectRoutes = require('./routes/project');
const attendanceRoutes = require('./routes/attendance');
const overtimeRoutes = require('./routes/overtime');
const cashAdvanceRoutes = require('./routes/cash_advance');
const payrollRoutes = require('./routes/payroll');
const leaveRoutes = require('./routes/leave');
const reimbursementRoutes = require('./routes/reimbursement');
const leaveTypeRoutes = require('./routes/leave_type');
const salaryManagementRoutes = require('./routes/salary_management');
const shiftRoutes = require('./routes/shift');                 
const employeeShiftRoutes = require('./routes/employee_shift'); 
const employeeProjectScheduleRoutes = require('./routes/employeeProjectSchedule');

app.use('/api/auth', authRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/companies', companyRoutes);
app.use('/api/branches', branchRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/job-positions', jobPositionRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/attendances', attendanceRoutes);
app.use('/api/overtimes', overtimeRoutes);
app.use('/api/cash-advances', cashAdvanceRoutes);
app.use('/api/payroll', payrollRoutes);
app.use('/api/leave-requests', leaveRoutes);
app.use('/api/reimbursements', reimbursementRoutes);
app.use('/api/leave-types', leaveTypeRoutes);
app.use('/api/salary-management', salaryManagementRoutes);
app.use('/api/shifts', shiftRoutes);                 
app.use('/api/employee-shifts', employeeShiftRoutes); 
app.use('/api/employee-project-schedules', employeeProjectScheduleRoutes);

// Base Endpoint
app.get('/', (req, res) => {
  res.json({
    status: 'success',
    message: 'API HRMS Lapangan Multi-Project is running smoothly!'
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
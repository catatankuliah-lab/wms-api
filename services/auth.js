const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Employee = require('../models/employee');

const loginService = async (email, password) => {
    // 1. Cari karyawan berdasarkan email
    const employee = await Employee.findOne({ where: { email } });
    if (!employee) {
        throw new Error('Email atau password salah.');
    }

    // 2. Cocokkan password
    const isPasswordValid = await bcrypt.compare(password, employee.password);
    if (!isPasswordValid) {
        throw new Error('Email atau password salah.');
    }

    // 3. Generate JWT Token (menyimpan id integer asli dan role)
    const secretKey = process.env.JWT_SECRET || 'hrms-super-secret-key-2026';
    const token = jwt.sign(
        { id: employee.id, role: employee.role },
        secretKey,
        { expiresIn: '7d' } // Token berlaku 7 hari
    );

    return {
        token,
        employee: {
            id: employee.id,
            first_name: employee.first_name,
            last_name: employee.last_name,
            email: employee.email,
            role: employee.role
        }
    };
};

module.exports = { loginService };
const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const Employee = require('../models/employee');
const Company = require('../models/company');
const Branch = require('../models/branch');
const Department = require('../models/department');
const JobPosition = require('../models/job_position');
const Project = require('../models/project');
const EmployeeSalary = require('../models/employee_salary'); // Pastikan model EmployeeSalary di-require

// Create Employee
const createEmployeeService = async (data) => {
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(data.password, salt);
    
    const newEmployee = await Employee.create({
        ...data,
        password: hashedPassword
    });
    
    const result = newEmployee.toJSON();
    delete result.password;
    return result;
};

// Get All Employees (Dengan Filter & Pagination)
const getAllEmployeesService = async (query) => {
    const { 
        search, 
        company_id, 
        branch_id, 
        department_id, 
        job_position_id, 
        status, 
        role, 
        page = 1, 
        limit = 10 
    } = query;
    const offset = (page - 1) * limit;
    
    const whereClause = {};
    
    if (search) {
        whereClause[Op.or] = [
            { first_name: { [Op.like]: `%${search}%` } },
            { last_name: { [Op.like]: `%${search}%` } },
            { email: { [Op.like]: `%${search}%` } },
            { employee_id_number: { [Op.like]: `%${search}%` } }
        ];
    }
    if (company_id) whereClause.company_id = company_id;
    if (branch_id) whereClause.branch_id = branch_id;
    if (department_id) whereClause.department_id = department_id;
    if (job_position_id) whereClause.job_position_id = job_position_id;
    
    if (status && status !== '') {
        const assignedSalaries = await EmployeeSalary.findAll({
            attributes: ['employee_id'],
            group: ['employee_id']
        });
        const employeeIdsWithSalary = assignedSalaries.map(item => item.employee_id);

        if (status === 'configured') {
            whereClause.id = { [Op.in]: employeeIdsWithSalary.length > 0 ? employeeIdsWithSalary : [-1] };
        } else if (status === 'unconfigured') {
            whereClause.id = { [Op.notIn]: employeeIdsWithSalary };
        }
    }
    
    if (role) whereClause.role = role;

    const { count, rows } = await Employee.findAndCountAll({
        where: whereClause,
        attributes: { exclude: ['password'] },
        include: [
            { model: Company, as: 'Company' },
            { model: Branch, as: 'Branch' },
            { model: Department, as: 'Department' },
            { model: JobPosition, as: 'JobPosition' }
        ],
        limit: parseInt(limit),
        offset: parseInt(offset),
        order: [['first_name', 'ASC']]
    });

    return {
        status: "success",
        message: "Berhasil mengambil data karyawan",
        totalData: count,
        totalPages: Math.ceil(count / limit),
        currentPage: parseInt(page),
        data: rows
    };
};

// Get Employee By ID
const getEmployeeByIdService = async (id) => {
    const employee = await Employee.findByPk(id, {
        attributes: { exclude: ['password'] },
        include: [
            { model: Company, as: 'Company' },
            { model: Branch, as: 'Branch' },
            { model: Department, as: 'Department' },
            { model: JobPosition, as: 'JobPosition' },
            { 
                model: Project, 
                as: 'Projects', 
                through: { attributes: [] } 
            }
        ]
    });
    if (!employee) {
        throw new Error('Karyawan tidak ditemukan.');
    }
    return employee;
};

// Update Employee
const updateEmployeeService = async (id, data) => {
    const employee = await Employee.findByPk(id);
    if (!employee) {
        throw new Error('Karyawan tidak ditemukan.');
    }

    if (data.password) {
        const salt = await bcrypt.genSalt(10);
        data.password = await bcrypt.hash(data.password, salt);
    }

    await employee.update(data);
    const result = employee.toJSON();
    delete result.password;
    return result;
};

// Delete Employee
const deleteEmployeeService = async (id) => {
    const employee = await Employee.findByPk(id);
    if (!employee) {
        throw new Error('Karyawan tidak ditemukan.');
    }
    await employee.destroy();
    return { message: 'Karyawan berhasil dihapus.' };
};

module.exports = {
    createEmployeeService,
    getAllEmployeesService,
    getEmployeeByIdService,
    updateEmployeeService,
    deleteEmployeeService
};
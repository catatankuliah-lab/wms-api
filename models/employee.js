const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const Employee = sequelize.define('Employee', {
    id: { 
        type: DataTypes.INTEGER, 
        primaryKey: true, 
        autoIncrement: true 
    },
    company_id: { 
        type: DataTypes.INTEGER, 
        allowNull: true 
    },
    branch_id: { 
        type: DataTypes.INTEGER, 
        allowNull: true 
    },
    department_id: { 
        type: DataTypes.INTEGER, 
        allowNull: true 
    },
    job_position_id: { 
        type: DataTypes.INTEGER, 
        allowNull: true 
    },
    employee_id_number: { 
        type: DataTypes.STRING(50), 
        allowNull: true 
    },
    national_id_number: { 
        type: DataTypes.STRING(50), 
        allowNull: true 
    },
    first_name: { 
        type: DataTypes.STRING(100), 
        allowNull: false 
    },
    last_name: { 
        type: DataTypes.STRING(100), 
        allowNull: true 
    },
    email: { 
        type: DataTypes.STRING(150), 
        allowNull: false, 
        unique: true 
    },
    password: { 
        type: DataTypes.STRING(255), 
        allowNull: false 
    },
    role: { 
        type: DataTypes.STRING(50), 
        defaultValue: 'employee' 
    },
    phone: { 
        type: DataTypes.STRING(30), 
        allowNull: true 
    },
    gender: { 
        type: DataTypes.STRING(20), 
        allowNull: true 
    },
    marital_status: { 
        type: DataTypes.STRING(30), 
        allowNull: true 
    },
    tax_status: { 
        type: DataTypes.STRING(30), 
        allowNull: true 
    },
    join_date: { 
        type: DataTypes.DATEONLY, 
        allowNull: true 
    },
    status: { 
        type: DataTypes.STRING(30), 
        defaultValue: 'active' 
    },
    profile_picture: { 
        type: DataTypes.STRING(255), 
        allowNull: true 
    },
    created_at: { 
        type: DataTypes.DATE, 
        defaultValue: DataTypes.NOW 
    }
}, {
    tableName: 'employees',
    timestamps: false
});

module.exports = Employee;
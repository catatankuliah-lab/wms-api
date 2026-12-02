const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const WarehouseComplex = sequelize.define('WarehouseComplex', {
    id: {
        type: DataTypes.CHAR(36),
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false
    },
    code: {
        type: DataTypes.STRING(30),
        allowNull: false,
        unique: true
    },
    name: {
        type: DataTypes.STRING(150),
        allowNull: false
    },
    bulog_branch_id: {
        type: DataTypes.CHAR(36),
        allowNull: false
    },
    contract_number: {
        type: DataTypes.STRING(100),
        allowNull: true
    },
    contract_start_at: {
        type: DataTypes.DATEONLY,
        allowNull: true
    },
    contract_end_at: {
        type: DataTypes.DATEONLY,
        allowNull: true
    },
    region_id: {
        type: DataTypes.CHAR(36),
        allowNull: false
    },
    street_address: {
        type: DataTypes.TEXT,
        allowNull: false
    },
    head_user_id: {
        type: DataTypes.CHAR(36),
        allowNull: true
    },
    status: {
        type: DataTypes.ENUM('ACTIVE', 'INACTIVE'),
        allowNull: false,
        defaultValue: 'ACTIVE'
    },
    created_by: {
        type: DataTypes.CHAR(36),
        allowNull: true
    },
    updated_by: {
        type: DataTypes.CHAR(36),
        allowNull: true
    },
    deleted_by: {
        type: DataTypes.CHAR(36),
        allowNull: true
    }
}, {
    tableName: 'warehouse_complexes',
    timestamps: true,
    paranoid: true,
    underscored: true
});

module.exports = WarehouseComplex;
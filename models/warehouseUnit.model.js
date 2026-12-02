const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const WarehouseUnit = sequelize.define('WarehouseUnit', {
    id: {
        type: DataTypes.CHAR(36),
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false
    },
    complex_id: {
        type: DataTypes.CHAR(36),
        allowNull: false
    },
    unit_type_id: {
        type: DataTypes.CHAR(36),
        allowNull: false
    },
    bulog_branch_id: {
        type: DataTypes.CHAR(36),
        allowNull: true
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
    region_id: {
        type: DataTypes.CHAR(36),
        allowNull: false
    },
    street_address: {
        type: DataTypes.TEXT,
        allowNull: false
    },
    postal_code: {
        type: DataTypes.STRING(15),
        allowNull: true
    },
    latitude: {
        type: DataTypes.DECIMAL(10, 8),
        allowNull: true
    },
    longitude: {
        type: DataTypes.DECIMAL(11, 8),
        allowNull: true
    },
    geofence_radius_m: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 100
    },
    max_capacity_kg: {
        type: DataTypes.DECIMAL(15, 2),
        allowNull: false
    },
    current_stock_kg: {
        type: DataTypes.DECIMAL(15, 2),
        allowNull: false,
        defaultValue: 0.00
    },
    pic_user_id: {
        type: DataTypes.CHAR(36),
        allowNull: true
    },
    status: {
        type: DataTypes.ENUM('ACTIVE', 'FULL', 'MAINTENANCE', 'INACTIVE'),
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
    tableName: 'warehouse_units',
    timestamps: true,
    paranoid: true,
    underscored: true
});

module.exports = WarehouseUnit;
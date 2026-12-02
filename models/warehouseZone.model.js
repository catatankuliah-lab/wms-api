const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const WarehouseZone = sequelize.define('WarehouseZone', {
    id: {
        type: DataTypes.CHAR(36),
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false
    },
    warehouse_unit_id: {
        type: DataTypes.CHAR(36),
        allowNull: false
    },
    code: {
        type: DataTypes.STRING(30),
        allowNull: false
    },
    name: {
        type: DataTypes.STRING(120),
        allowNull: false
    },
    purpose: {
        type: DataTypes.ENUM('STORAGE', 'QC_QUARANTINE', 'FUMIGATION', 'DISPATCH'),
        allowNull: false,
        defaultValue: 'STORAGE'
    },
    max_capacity_kg: {
        type: DataTypes.DECIMAL(15, 2),
        allowNull: true
    },
    status: {
        type: DataTypes.ENUM('ACTIVE', 'MAINTENANCE', 'INACTIVE'),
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
    tableName: 'warehouse_zones',
    timestamps: true,
    paranoid: true,
    underscored: true
});

module.exports = WarehouseZone;
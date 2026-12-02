const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const WarehouseUnitType = sequelize.define('WarehouseUnitType', {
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
        type: DataTypes.STRING(120),
        allowNull: false
    },
    length_m: {
        type: DataTypes.DECIMAL(8, 2),
        allowNull: true
    },
    width_m: {
        type: DataTypes.DECIMAL(8, 2),
        allowNull: true
    },
    height_m: {
        type: DataTypes.DECIMAL(8, 2),
        allowNull: true
    },
    default_max_capacity_kg: {
        type: DataTypes.DECIMAL(15, 2),
        allowNull: false
    },
    default_max_bags: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    has_weighbridge: {
        type: DataTypes.TINYINT(1),
        allowNull: false,
        defaultValue: 0
    },
    loading_dock_count: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    },
    description: {
        type: DataTypes.TEXT,
        allowNull: true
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
    tableName: 'warehouse_unit_types',
    timestamps: true,
    paranoid: true,
    underscored: true
});

module.exports = WarehouseUnitType;
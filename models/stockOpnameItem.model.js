const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const StockOpnameItem = sequelize.define('StockOpnameItem', {
    id: {
        type: DataTypes.CHAR(36),
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false
    },
    stock_opname_id: {
        type: DataTypes.CHAR(36),
        allowNull: false
    },
    stock_batch_id: {
        type: DataTypes.CHAR(36),
        allowNull: false
    },
    stapel_id: {
        type: DataTypes.CHAR(36),
        allowNull: false
    },
    commodity_id: {
        type: DataTypes.CHAR(36),
        allowNull: false
    },
    packaging_type_id: {
        type: DataTypes.CHAR(36),
        allowNull: false
    },
    system_qty_bags: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    physical_qty_bags: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    diff_qty_bags: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    system_qty_kg: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false
    },
    physical_qty_kg: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false
    },
    diff_qty_kg: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false
    },
    adjustment_reason: {
        type: DataTypes.STRING(255),
        allowNull: true
    },
    created_by: {
        type: DataTypes.CHAR(36),
        allowNull: false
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
    tableName: 'stock_opname_items',
    timestamps: true,
    paranoid: true,
    underscored: true
});

module.exports = StockOpnameItem;
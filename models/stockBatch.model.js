const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const StockBatch = sequelize.define('StockBatch', {
    id: {
        type: DataTypes.CHAR(36),
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false
    },
    batch_code: {
        type: DataTypes.STRING(50),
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
    counterparty_id: {
        type: DataTypes.CHAR(36),
        allowNull: false
    },
    received_date: {
        type: DataTypes.DATEONLY,
        allowNull: false
    },
    expired_date: {
        type: DataTypes.DATEONLY,
        allowNull: true
    },
    qty_bags: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    },
    qty_kg: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0.00
    },
    quality_status: {
        type: DataTypes.ENUM('PASSED', 'HOLD', 'REJECTED'),
        allowNull: false,
        defaultValue: 'PASSED'
    },
    status: {
        type: DataTypes.ENUM('AVAILABLE', 'RESERVED', 'DEPLETED', 'LOCKED'),
        allowNull: false,
        defaultValue: 'AVAILABLE'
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
    tableName: 'stock_batches',
    timestamps: true,
    paranoid: true,
    underscored: true
});

module.exports = StockBatch;
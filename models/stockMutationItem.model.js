const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const StockMutationItem = sequelize.define('StockMutationItem', {
    id: {
        type: DataTypes.CHAR(36),
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false
    },
    stock_mutation_id: {
        type: DataTypes.CHAR(36),
        allowNull: false
    },
    source_batch_id: {
        type: DataTypes.CHAR(36),
        allowNull: false
    },
    source_stapel_id: {
        type: DataTypes.CHAR(36),
        allowNull: false
    },
    target_stapel_id: {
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
    target_batch_code: {
        type: DataTypes.STRING(100),
        allowNull: true
    },
    qty_bags: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    net_weight_kg: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false
    },
    remarks: {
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
    tableName: 'stock_mutation_items',
    timestamps: true,
    paranoid: true,
    underscored: true
});

module.exports = StockMutationItem;
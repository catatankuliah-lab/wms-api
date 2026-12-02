const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const OutboundItem = sequelize.define('OutboundItem', {
    id: {
        type: DataTypes.CHAR(36),
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false
    },
    outbound_order_id: {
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
    tableName: 'outbound_items',
    timestamps: true,
    paranoid: true,
    underscored: true
});

module.exports = OutboundItem;
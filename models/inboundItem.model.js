const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const InboundItem = sequelize.define('InboundItem', {
    id: {
        type: DataTypes.CHAR(36),
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false
    },
    inbound_order_id: {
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
    batch_code: {
        type: DataTypes.STRING(50),
        allowNull: false
    },
    expired_date: {
        type: DataTypes.DATEONLY,
        allowNull: true
    },
    qty_bags: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    gross_weight_kg: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false
    },
    tare_weight_kg: {
        type: DataTypes.DECIMAL(12, 2),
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
    tableName: 'inbound_items',
    timestamps: true,
    paranoid: true,
    underscored: true
});

module.exports = InboundItem;
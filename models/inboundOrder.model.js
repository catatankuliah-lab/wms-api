const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const InboundOrder = sequelize.define('InboundOrder', {
    id: {
        type: DataTypes.CHAR(36),
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false
    },
    doc_number: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true
    },
    bulog_branch_id: {
        type: DataTypes.CHAR(36),
        allowNull: false
    },
    complex_id: {
        type: DataTypes.CHAR(36),
        allowNull: false
    },
    warehouse_unit_id: {
        type: DataTypes.CHAR(36),
        allowNull: false
    },
    counterparty_id: {
        type: DataTypes.CHAR(36),
        allowNull: false
    },
    vehicle_plate: {
        type: DataTypes.STRING(20),
        allowNull: false
    },
    driver_name: {
        type: DataTypes.STRING(100),
        allowNull: false
    },
    received_at: {
        type: DataTypes.DATE,
        allowNull: false
    },
    qc_notes: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    processed_by: {
        type: DataTypes.CHAR(36),
        allowNull: false
    },
    processed_at: {
        type: DataTypes.DATE,
        allowNull: false
    },
    approval_status: {
        type: DataTypes.ENUM('PENDING', 'APPROVED', 'REJECTED'),
        allowNull: false,
        defaultValue: 'PENDING'
    },
    approved_by: {
        type: DataTypes.CHAR(36),
        allowNull: true
    },
    approved_at: {
        type: DataTypes.DATE,
        allowNull: true
    },
    approval_notes: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    approved_doc_url: {
        type: DataTypes.STRING(255),
        allowNull: true
    },
    approved_doc_name: {
        type: DataTypes.STRING(255),
        allowNull: true
    },
    approved_doc_uploaded_at: {
        type: DataTypes.DATE,
        allowNull: true
    },
    approved_doc_uploaded_by: {
        type: DataTypes.CHAR(36),
        allowNull: true
    },
    status: {
        type: DataTypes.ENUM('DRAFT', 'POSTED', 'CANCELLED'),
        allowNull: false,
        defaultValue: 'DRAFT'
    },
    posted_at: {
        type: DataTypes.DATE,
        allowNull: true
    },
    posted_by: {
        type: DataTypes.CHAR(36),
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
    tableName: 'inbound_orders',
    timestamps: true,
    paranoid: true,
    underscored: true
});

module.exports = InboundOrder;
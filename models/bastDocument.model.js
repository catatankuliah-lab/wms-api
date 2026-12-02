const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const BastDocument = sequelize.define('BastDocument', {
    id: {
        type: DataTypes.CHAR(36),
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false
    },
    bast_number: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true
    },
    bast_type: {
        type: DataTypes.ENUM('INBOUND_RECEIPT', 'OUTBOUND_DELIVERY', 'STOCK_HANDOVER'),
        allowNull: false
    },
    reference_type: {
        type: DataTypes.ENUM('INBOUND_ORDER', 'OUTBOUND_ORDER', 'MANUAL'),
        allowNull: false
    },
    reference_id: {
        type: DataTypes.CHAR(36),
        allowNull: true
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
    handed_over_by_name: {
        type: DataTypes.STRING(150),
        allowNull: false
    },
    received_by_name: {
        type: DataTypes.STRING(150),
        allowNull: false
    },
    bast_date: {
        type: DataTypes.DATEONLY,
        allowNull: false
    },
    notes: {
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
        type: DataTypes.STRING(500),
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
        type: DataTypes.ENUM('DRAFT', 'ISSUED', 'CANCELLED'),
        allowNull: false,
        defaultValue: 'DRAFT'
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
    tableName: 'bast_documents',
    timestamps: true,
    paranoid: true,
    underscored: true
});

module.exports = BastDocument;
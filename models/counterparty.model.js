const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const Counterparty = sequelize.define('Counterparty', {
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
        type: DataTypes.STRING(150),
        allowNull: false
    },
    type: {
        type: DataTypes.ENUM('SUPPLIER', 'RECEIVER', 'BOTH'),
        allowNull: false
    },
    npwp: {
        type: DataTypes.STRING(30),
        allowNull: true
    },
    region_id: {
        type: DataTypes.CHAR(36),
        allowNull: true
    },
    street_address: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    phone: {
        type: DataTypes.STRING(30),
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
    tableName: 'counterparties',
    timestamps: true,
    paranoid: true,
    underscored: true
});

module.exports = Counterparty;
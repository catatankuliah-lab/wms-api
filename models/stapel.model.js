const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const Stapel = sequelize.define('Stapel', {
    id: {
        type: DataTypes.CHAR(36),
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false
    },
    zone_id: {
        type: DataTypes.CHAR(36),
        allowNull: false
    },
    code: {
        type: DataTypes.STRING(30),
        allowNull: false
    },
    name: {
        type: DataTypes.STRING(120),
        allowNull: true
    },
    grid_row: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    grid_col: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    row_span: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1
    },
    col_span: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1
    },
    max_layers: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    max_capacity_kg: {
        type: DataTypes.DECIMAL(15, 2),
        allowNull: false
    },
    max_capacity_bags: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    current_stock_kg: {
        type: DataTypes.DECIMAL(15, 2),
        allowNull: false,
        defaultValue: 0.00
    },
    current_stock_bags: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    },
    status: {
        type: DataTypes.ENUM('EMPTY', 'PARTIAL', 'FULL', 'FUMIGATION', 'LOCKED'),
        allowNull: false,
        defaultValue: 'EMPTY'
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
    tableName: 'stapels',
    timestamps: true,
    paranoid: true,
    underscored: true
});

module.exports = Stapel;
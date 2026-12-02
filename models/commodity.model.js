const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const Commodity = sequelize.define('Commodity', {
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
    category: {
        type: DataTypes.STRING(60),
        allowNull: false
    },
    base_unit: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: 'KG'
    },
    shelf_life_days: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    quality_specs: {
        type: DataTypes.JSON,
        allowNull: true
    },
    storage_notes: {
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
    tableName: 'commodities',
    timestamps: true,
    paranoid: true,
    underscored: true
});

module.exports = Commodity;
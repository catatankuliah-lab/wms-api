const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const PackagingType = sequelize.define('PackagingType', {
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
        type: DataTypes.STRING(80),
        allowNull: false
    },
    weight_kg: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false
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
    tableName: 'packaging_types',
    timestamps: true,
    paranoid: true,
    underscored: true
});

module.exports = PackagingType;
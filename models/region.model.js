const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const Region = sequelize.define('Region', {
    id: {
        type: DataTypes.CHAR(36),
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false
    },
    code: {
        type: DataTypes.STRING(20),
        allowNull: false,
        unique: true
    },
    parent_id: {
        type: DataTypes.CHAR(36),
        allowNull: true
    },
    level: {
        type: DataTypes.ENUM('PROVINCE', 'REGENCY', 'DISTRICT', 'VILLAGE'),
        allowNull: false
    },
    name: {
        type: DataTypes.STRING(120),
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
    tableName: 'regions',
    timestamps: true,
    paranoid: true,
    underscored: true
});

module.exports = Region;
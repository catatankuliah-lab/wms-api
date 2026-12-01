const { DataTypes } = require('sequelize');
const bcrypt = require('bcryptjs');
const sequelize = require('../config/sequelize');

const User = sequelize.define('User', {
    id: {
        type: DataTypes.CHAR(36),
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false
    },
    name: {
        type: DataTypes.STRING(120),
        allowNull: false
    },
    username: {
        type: DataTypes.STRING(80),
        allowNull: false,
        unique: true
    },
    email: {
        type: DataTypes.STRING(120),
        allowNull: false,
        unique: true
    },
    password_hash: {
        type: DataTypes.STRING(255),
        allowNull: false
    },
    role: {
        type: DataTypes.ENUM('SUPERADMIN', 'COMPLEX_HEAD', 'UNIT_HEAD', 'QC_OFFICER', 'WEIGH_CLERK', 'SECURITY'),
        allowNull: false,
        defaultValue: 'WEIGH_CLERK'
    },
    is_active: {
        type: DataTypes.TINYINT(1),
        allowNull: false,
        defaultValue: 1
    },
    assigned_complex_id: {
        type: DataTypes.CHAR(36),
        allowNull: true
    },
    assigned_unit_id: {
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
    tableName: 'users',
    timestamps: true,
    paranoid: true,
    underscored: true,
    hooks: {
        beforeValidate: async (user) => {
            if (user.password && user.changed('password')) {
                user.password_hash = await bcrypt.hash(user.password, 10);
            } else if (user.password_hash && user.changed('password_hash') && !user.password_hash.startsWith('$2')) {
                user.password_hash = await bcrypt.hash(user.password_hash, 10);
            }
        }
    }
});

// Sembunyikan password_hash secara default saat di-serialize ke JSON
User.prototype.toJSON = function () {
    const values = { ...this.get() };
    delete values.password_hash;
    return values;
};

User.prototype.verifyPassword = async function (plainPassword) {
    return bcrypt.compare(plainPassword, this.password_hash);
};

module.exports = User;
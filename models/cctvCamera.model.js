const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const CctvCamera = sequelize.define('CctvCamera', {
    id: {
        type: DataTypes.CHAR(36),
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false
    },
    complex_id: {
        type: DataTypes.CHAR(36),
        allowNull: false
    },
    warehouse_unit_id: {
        type: DataTypes.CHAR(36),
        allowNull: true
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
    zone_label: {
        type: DataTypes.STRING(80),
        allowNull: true
    },
    coverage_type: {
        type: DataTypes.ENUM('INDOOR_UNIT', 'UNIT_PERIMETER', 'GATE_ACCESS', 'WEIGHBRIDGE', 'COMPLEX_AREA'),
        allowNull: false
    },
    stream_protocol: {
        type: DataTypes.ENUM('RTSP', 'HLS', 'WEBRTC', 'ONVIF', 'SNAPSHOT_URL'),
        allowNull: false
    },
    stream_url: {
        type: DataTypes.STRING(255),
        allowNull: true
    },
    snapshot_url: {
        type: DataTypes.STRING(255),
        allowNull: true
    },
    nvr_channel: {
        type: DataTypes.STRING(30),
        allowNull: true
    },
    latitude: {
        type: DataTypes.DECIMAL(10, 8),
        allowNull: true
    },
    longitude: {
        type: DataTypes.DECIMAL(11, 8),
        allowNull: true
    },
    status: {
        type: DataTypes.ENUM('ONLINE', 'OFFLINE', 'MAINTENANCE'),
        allowNull: false,
        defaultValue: 'ONLINE'
    },
    last_seen_at: {
        type: DataTypes.DATE,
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
    tableName: 'cctv_cameras',
    timestamps: true,
    paranoid: true,
    underscored: true
});

module.exports = CctvCamera;
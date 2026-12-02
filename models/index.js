const sequelize = require('../config/sequelize');
const Region = require('./region.model');
const User = require('./user.model');
const ActivityLog = require('./activityLog.model');
const BulogBranch = require('./bulogBranch.model');
const WarehouseUnitType = require('./warehouseUnitType.model');
const Commodity = require('./commodity.model');
const PackagingType = require('./packagingType.model');
const Counterparty = require('./counterparty.model');
const WarehouseComplex = require('./warehouseComplex.model');
const WarehouseUnit = require('./warehouseUnit.model');
const WarehouseZone = require('./warehouseZone.model');
const Stapel = require('./stapel.model');
const CctvCamera = require('./cctvCamera.model');
const { attachAuditHooks } = require('./audit.hook');

Region.belongsTo(Region, {
    as: 'parent',
    foreignKey: 'parent_id'
});

Region.hasMany(Region, {
    as: 'children',
    foreignKey: 'parent_id'
});

BulogBranch.belongsTo(Region, {
    as: 'region',
    foreignKey: 'region_id'
});

Region.hasMany(BulogBranch, {
    as: 'bulogBranches',
    foreignKey: 'region_id'
});

Counterparty.belongsTo(Region, {
    as: 'region',
    foreignKey: 'region_id'
});

Region.hasMany(Counterparty, {
    as: 'counterparties',
    foreignKey: 'region_id'
});

WarehouseComplex.belongsTo(BulogBranch, {
    as: 'bulogBranch',
    foreignKey: 'bulog_branch_id'
});

BulogBranch.hasMany(WarehouseComplex, {
    as: 'warehouseComplexes',
    foreignKey: 'bulog_branch_id'
});

WarehouseComplex.belongsTo(Region, {
    as: 'region',
    foreignKey: 'region_id'
});

Region.hasMany(WarehouseComplex, {
    as: 'warehouseComplexes',
    foreignKey: 'region_id'
});

WarehouseComplex.belongsTo(User, {
    as: 'headUser',
    foreignKey: 'head_user_id'
});

User.hasMany(WarehouseComplex, {
    as: 'headedWarehouseComplexes',
    foreignKey: 'head_user_id'
});

WarehouseUnit.belongsTo(WarehouseComplex, {
    as: 'complex',
    foreignKey: 'complex_id'
});

WarehouseComplex.hasMany(WarehouseUnit, {
    as: 'units',
    foreignKey: 'complex_id'
});

WarehouseUnit.belongsTo(WarehouseUnitType, {
    as: 'unitType',
    foreignKey: 'unit_type_id'
});

WarehouseUnitType.hasMany(WarehouseUnit, {
    as: 'units',
    foreignKey: 'unit_type_id'
});

WarehouseUnit.belongsTo(BulogBranch, {
    as: 'bulogBranch',
    foreignKey: 'bulog_branch_id'
});

BulogBranch.hasMany(WarehouseUnit, {
    as: 'units',
    foreignKey: 'bulog_branch_id'
});

WarehouseUnit.belongsTo(Region, {
    as: 'region',
    foreignKey: 'region_id'
});

Region.hasMany(WarehouseUnit, {
    as: 'warehouseUnits',
    foreignKey: 'region_id'
});

WarehouseUnit.belongsTo(User, {
    as: 'picUser',
    foreignKey: 'pic_user_id'
});

User.hasMany(WarehouseUnit, {
    as: 'managedUnits',
    foreignKey: 'pic_user_id'
});

WarehouseZone.belongsTo(WarehouseUnit, {
    as: 'warehouseUnit',
    foreignKey: 'warehouse_unit_id'
});

WarehouseUnit.hasMany(WarehouseZone, {
    as: 'zones',
    foreignKey: 'warehouse_unit_id'
});

Stapel.belongsTo(WarehouseZone, {
    as: 'zone',
    foreignKey: 'zone_id'
});

WarehouseZone.hasMany(Stapel, {
    as: 'stapels',
    foreignKey: 'zone_id'
});

CctvCamera.belongsTo(WarehouseComplex, {
    as: 'complex',
    foreignKey: 'complex_id'
});

WarehouseComplex.hasMany(CctvCamera, {
    as: 'cctvCameras',
    foreignKey: 'complex_id'
});

CctvCamera.belongsTo(WarehouseUnit, {
    as: 'warehouseUnit',
    foreignKey: 'warehouse_unit_id'
});

WarehouseUnit.hasMany(CctvCamera, {
    as: 'cctvCameras',
    foreignKey: 'warehouse_unit_id'
});

ActivityLog.belongsTo(User, {
    as: 'actor',
    foreignKey: 'actor_id'
});

User.hasMany(ActivityLog, {
    as: 'activityLogs',
    foreignKey: 'actor_id'
});

Object.values(sequelize.models).forEach((model) => {
    if (model.tableName !== 'activity_logs') {
        attachAuditHooks(model);
    }
});

module.exports = {
    sequelize,
    Region,
    User,
    ActivityLog,
    BulogBranch,
    WarehouseUnitType,
    Commodity,
    PackagingType,
    Counterparty,
    WarehouseComplex,
    WarehouseUnit,
    WarehouseZone,
    Stapel,
    CctvCamera
};
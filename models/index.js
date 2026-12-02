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
const StockBatch = require('./stockBatch.model');
const InboundOrder = require('./inboundOrder.model');
const InboundItem = require('./inboundItem.model');
const OutboundOrder = require('./outboundOrder.model');
const OutboundItem = require('./outboundItem.model');
const StockMutation = require('./stockMutation.model');
const StockMutationItem = require('./stockMutationItem.model');
const StockOpname = require('./stockOpname.model');
const StockOpnameItem = require('./stockOpnameItem.model');
const BastDocument = require('./bastDocument.model');
const BastItem = require('./bastItem.model');
const { attachAuditHooks } = require('./audit.hook');

Region.belongsTo(Region, { as: 'parent', foreignKey: 'parent_id' });
Region.hasMany(Region, { as: 'children', foreignKey: 'parent_id' });

BulogBranch.belongsTo(Region, { as: 'region', foreignKey: 'region_id' });
Region.hasMany(BulogBranch, { as: 'bulogBranches', foreignKey: 'region_id' });

Counterparty.belongsTo(Region, { as: 'region', foreignKey: 'region_id' });
Region.hasMany(Counterparty, { as: 'counterparties', foreignKey: 'region_id' });

WarehouseComplex.belongsTo(BulogBranch, { as: 'bulogBranch', foreignKey: 'bulog_branch_id' });
BulogBranch.hasMany(WarehouseComplex, { as: 'warehouseComplexes', foreignKey: 'bulog_branch_id' });

WarehouseComplex.belongsTo(Region, { as: 'region', foreignKey: 'region_id' });
Region.hasMany(WarehouseComplex, { as: 'warehouseComplexes', foreignKey: 'region_id' });

WarehouseComplex.belongsTo(User, { as: 'headUser', foreignKey: 'head_user_id' });
User.hasMany(WarehouseComplex, { as: 'headedWarehouseComplexes', foreignKey: 'head_user_id' });

WarehouseUnit.belongsTo(WarehouseComplex, { as: 'complex', foreignKey: 'complex_id' });
WarehouseComplex.hasMany(WarehouseUnit, { as: 'units', foreignKey: 'complex_id' });

WarehouseUnit.belongsTo(WarehouseUnitType, { as: 'unitType', foreignKey: 'unit_type_id' });
WarehouseUnitType.hasMany(WarehouseUnit, { as: 'units', foreignKey: 'unit_type_id' });

WarehouseUnit.belongsTo(BulogBranch, { as: 'bulogBranch', foreignKey: 'bulog_branch_id' });
BulogBranch.hasMany(WarehouseUnit, { as: 'units', foreignKey: 'bulog_branch_id' });

WarehouseUnit.belongsTo(Region, { as: 'region', foreignKey: 'region_id' });
Region.hasMany(WarehouseUnit, { as: 'warehouseUnits', foreignKey: 'region_id' });

WarehouseUnit.belongsTo(User, { as: 'picUser', foreignKey: 'pic_user_id' });
User.hasMany(WarehouseUnit, { as: 'managedUnits', foreignKey: 'pic_user_id' });

WarehouseZone.belongsTo(WarehouseUnit, { as: 'warehouseUnit', foreignKey: 'warehouse_unit_id' });
WarehouseUnit.hasMany(WarehouseZone, { as: 'zones', foreignKey: 'warehouse_unit_id' });

Stapel.belongsTo(WarehouseZone, { as: 'zone', foreignKey: 'zone_id' });
WarehouseZone.hasMany(Stapel, { as: 'stapels', foreignKey: 'zone_id' });

CctvCamera.belongsTo(WarehouseComplex, { as: 'complex', foreignKey: 'complex_id' });
WarehouseComplex.hasMany(CctvCamera, { as: 'cctvCameras', foreignKey: 'complex_id' });

CctvCamera.belongsTo(WarehouseUnit, { as: 'warehouseUnit', foreignKey: 'warehouse_unit_id' });
WarehouseUnit.hasMany(CctvCamera, { as: 'cctvCameras', foreignKey: 'warehouse_unit_id' });

StockBatch.belongsTo(Stapel, { as: 'stapel', foreignKey: 'stapel_id' });
Stapel.hasMany(StockBatch, { as: 'stockBatches', foreignKey: 'stapel_id' });

StockBatch.belongsTo(Commodity, { as: 'commodity', foreignKey: 'commodity_id' });
Commodity.hasMany(StockBatch, { as: 'stockBatches', foreignKey: 'commodity_id' });

StockBatch.belongsTo(PackagingType, { as: 'packagingType', foreignKey: 'packaging_type_id' });
PackagingType.hasMany(StockBatch, { as: 'stockBatches', foreignKey: 'packaging_type_id' });

StockBatch.belongsTo(Counterparty, { as: 'counterparty', foreignKey: 'counterparty_id' });
Counterparty.hasMany(StockBatch, { as: 'stockBatches', foreignKey: 'counterparty_id' });

InboundOrder.belongsTo(BulogBranch, { as: 'bulogBranch', foreignKey: 'bulog_branch_id' });
InboundOrder.belongsTo(WarehouseComplex, { as: 'complex', foreignKey: 'complex_id' });
InboundOrder.belongsTo(WarehouseUnit, { as: 'warehouseUnit', foreignKey: 'warehouse_unit_id' });
InboundOrder.belongsTo(Counterparty, { as: 'counterparty', foreignKey: 'counterparty_id' });
InboundOrder.belongsTo(User, { as: 'processor', foreignKey: 'processed_by' });
InboundOrder.belongsTo(User, { as: 'approver', foreignKey: 'approved_by' });
InboundOrder.belongsTo(User, { as: 'docUploader', foreignKey: 'approved_doc_uploaded_by' });
InboundOrder.belongsTo(User, { as: 'poster', foreignKey: 'posted_by' });
InboundOrder.hasMany(InboundItem, { as: 'items', foreignKey: 'inbound_order_id' });

InboundItem.belongsTo(InboundOrder, { as: 'inboundOrder', foreignKey: 'inbound_order_id' });
InboundItem.belongsTo(Stapel, { as: 'stapel', foreignKey: 'stapel_id' });
InboundItem.belongsTo(Commodity, { as: 'commodity', foreignKey: 'commodity_id' });
InboundItem.belongsTo(PackagingType, { as: 'packagingType', foreignKey: 'packaging_type_id' });

OutboundOrder.belongsTo(BulogBranch, { as: 'bulogBranch', foreignKey: 'bulog_branch_id' });
OutboundOrder.belongsTo(WarehouseComplex, { as: 'complex', foreignKey: 'complex_id' });
OutboundOrder.belongsTo(WarehouseUnit, { as: 'warehouseUnit', foreignKey: 'warehouse_unit_id' });
OutboundOrder.belongsTo(Counterparty, { as: 'counterparty', foreignKey: 'counterparty_id' });
OutboundOrder.belongsTo(User, { as: 'processor', foreignKey: 'processed_by' });
OutboundOrder.belongsTo(User, { as: 'approver', foreignKey: 'approved_by' });
OutboundOrder.belongsTo(User, { as: 'docUploader', foreignKey: 'approved_doc_uploaded_by' });
OutboundOrder.belongsTo(User, { as: 'poster', foreignKey: 'posted_by' });
OutboundOrder.hasMany(OutboundItem, { as: 'items', foreignKey: 'outbound_order_id' });

OutboundItem.belongsTo(OutboundOrder, { as: 'outboundOrder', foreignKey: 'outbound_order_id' });
OutboundItem.belongsTo(StockBatch, { as: 'stockBatch', foreignKey: 'stock_batch_id' });
OutboundItem.belongsTo(Stapel, { as: 'stapel', foreignKey: 'stapel_id' });
OutboundItem.belongsTo(Commodity, { as: 'commodity', foreignKey: 'commodity_id' });
OutboundItem.belongsTo(PackagingType, { as: 'packagingType', foreignKey: 'packaging_type_id' });

StockMutation.belongsTo(WarehouseComplex, { as: 'complex', foreignKey: 'complex_id' });
StockMutation.belongsTo(WarehouseUnit, { as: 'warehouseUnit', foreignKey: 'warehouse_unit_id' });
StockMutation.belongsTo(User, { as: 'processor', foreignKey: 'processed_by' });
StockMutation.belongsTo(User, { as: 'approver', foreignKey: 'approved_by' });
StockMutation.belongsTo(User, { as: 'docUploader', foreignKey: 'approved_doc_uploaded_by' });
StockMutation.belongsTo(User, { as: 'poster', foreignKey: 'posted_by' });
StockMutation.hasMany(StockMutationItem, { as: 'items', foreignKey: 'stock_mutation_id' });

StockMutationItem.belongsTo(StockMutation, { as: 'stockMutation', foreignKey: 'stock_mutation_id' });
StockMutationItem.belongsTo(StockBatch, { as: 'sourceBatch', foreignKey: 'source_batch_id' });
StockMutationItem.belongsTo(Stapel, { as: 'sourceStapel', foreignKey: 'source_stapel_id' });
StockMutationItem.belongsTo(Stapel, { as: 'targetStapel', foreignKey: 'target_stapel_id' });
StockMutationItem.belongsTo(Commodity, { as: 'commodity', foreignKey: 'commodity_id' });
StockMutationItem.belongsTo(PackagingType, { as: 'packagingType', foreignKey: 'packaging_type_id' });

StockOpname.belongsTo(BulogBranch, { as: 'bulogBranch', foreignKey: 'bulog_branch_id' });
StockOpname.belongsTo(WarehouseComplex, { as: 'complex', foreignKey: 'complex_id' });
StockOpname.belongsTo(WarehouseUnit, { as: 'warehouseUnit', foreignKey: 'warehouse_unit_id' });
StockOpname.belongsTo(User, { as: 'processor', foreignKey: 'processed_by' });
StockOpname.belongsTo(User, { as: 'approver', foreignKey: 'approved_by' });
StockOpname.belongsTo(User, { as: 'docUploader', foreignKey: 'approved_doc_uploaded_by' });
StockOpname.belongsTo(User, { as: 'poster', foreignKey: 'posted_by' });
StockOpname.hasMany(StockOpnameItem, { as: 'items', foreignKey: 'stock_opname_id' });

StockOpnameItem.belongsTo(StockOpname, { as: 'stockOpname', foreignKey: 'stock_opname_id' });
StockOpnameItem.belongsTo(StockBatch, { as: 'stockBatch', foreignKey: 'stock_batch_id' });
StockOpnameItem.belongsTo(Stapel, { as: 'stapel', foreignKey: 'stapel_id' });
StockOpnameItem.belongsTo(Commodity, { as: 'commodity', foreignKey: 'commodity_id' });
StockOpnameItem.belongsTo(PackagingType, { as: 'packagingType', foreignKey: 'packaging_type_id' });

BastDocument.belongsTo(BulogBranch, { as: 'bulogBranch', foreignKey: 'bulog_branch_id' });
BastDocument.belongsTo(WarehouseComplex, { as: 'complex', foreignKey: 'complex_id' });
BastDocument.belongsTo(WarehouseUnit, { as: 'warehouseUnit', foreignKey: 'warehouse_unit_id' });
BastDocument.belongsTo(Counterparty, { as: 'counterparty', foreignKey: 'counterparty_id' });
BastDocument.belongsTo(User, { as: 'processor', foreignKey: 'processed_by' });
BastDocument.belongsTo(User, { as: 'approver', foreignKey: 'approved_by' });
BastDocument.belongsTo(User, { as: 'docUploader', foreignKey: 'approved_doc_uploaded_by' });
BastDocument.hasMany(BastItem, { as: 'items', foreignKey: 'bast_document_id' });

BastItem.belongsTo(BastDocument, { as: 'bastDocument', foreignKey: 'bast_document_id' });
BastItem.belongsTo(Stapel, { as: 'stapel', foreignKey: 'stapel_id' });
BastItem.belongsTo(Commodity, { as: 'commodity', foreignKey: 'commodity_id' });
BastItem.belongsTo(PackagingType, { as: 'packagingType', foreignKey: 'packaging_type_id' });

ActivityLog.belongsTo(User, { as: 'actor', foreignKey: 'actor_id' });
User.hasMany(ActivityLog, { as: 'activityLogs', foreignKey: 'actor_id' });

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
    CctvCamera,
    StockBatch,
    InboundOrder,
    InboundItem,
    OutboundOrder,
    OutboundItem,
    StockMutation,
    StockMutationItem,
    StockOpname,
    StockOpnameItem,
    BastDocument,
    BastItem
};
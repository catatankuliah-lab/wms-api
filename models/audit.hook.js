const ActivityLog = require('./activityLog.model');

const AUDITED_TABLES = new Set([
    'regions',
    'users',
    'bulog_branches',
    'warehouse_unit_types',
    'commodities',
    'packaging_types',
    'counterparties',
    'warehouse_complexes',
    'warehouse_units',
    'warehouse_zones',
    'stapels',
    'cctv_cameras',
    'stock_batches',
    'inbound_orders',
    'inbound_items',
    'outbound_orders',
    'outbound_items',
    'stock_mutations',
    'stock_mutation_items',
    'stock_opnames',
    'stock_opname_items',
    'bast_documents',
    'bast_items'
]);

const sanitizeValues = (rawObj) => {
    if (!rawObj) return null;
    const copy = { ...rawObj };
    delete copy.password_hash;
    return copy;
};

const attachAuditHooks = (model) => {
    const tableName = model.tableName;
    if (!AUDITED_TABLES.has(tableName)) return;

    model.addHook('beforeCreate', (instance, options) => {
        const actorId = options?.auditCtx?.actorId || null;
        if (actorId && !instance.created_by) {
            instance.created_by = actorId;
        }
        if (actorId && !instance.updated_by) {
            instance.updated_by = actorId;
        }
    });

    model.addHook('afterCreate', async (instance, options) => {
        const auditCtx = options?.auditCtx || {};
        await ActivityLog.create({
            table_name: tableName,
            record_id: instance.id,
            action: 'CREATE',
            old_values: null,
            new_values: sanitizeValues(instance.toJSON()),
            actor_id: auditCtx.actorId || instance.created_by || null,
            ip_address: auditCtx.meta?.ipAddress || null,
            user_agent: auditCtx.meta?.userAgent || null
        }, { transaction: options.transaction });
    });

    model.addHook('beforeUpdate', (instance, options) => {
        const actorId = options?.auditCtx?.actorId || null;
        if (actorId) {
            instance.updated_by = actorId;
        }
    });

    model.addHook('afterUpdate', async (instance, options) => {
        const auditCtx = options?.auditCtx || {};
        const changedFields = instance.changed() || [];
        if (changedFields.length === 0) return;

        // Jika perubahan hanya mengisi deleted_at & deleted_by saat soft delete,
        // biarkan afterDestroy yang mencatat aksi DELETE agar tidak dobel log.
        if (changedFields.includes('deleted_at') && changedFields.length <= 2) {
            return;
        }

        const oldValues = {};
        const newValues = {};
        for (const field of changedFields) {
            oldValues[field] = instance._previousDataValues[field];
            newValues[field] = instance.getDataValue(field);
        }

        await ActivityLog.create({
            table_name: tableName,
            record_id: instance.id,
            action: 'UPDATE',
            old_values: sanitizeValues(oldValues),
            new_values: sanitizeValues(newValues),
            actor_id: auditCtx.actorId || instance.updated_by || null,
            ip_address: auditCtx.meta?.ipAddress || null,
            user_agent: auditCtx.meta?.userAgent || null
        }, { transaction: options.transaction });
    });

    model.addHook('beforeDestroy', async (instance, options) => {
        const actorId = options?.auditCtx?.actorId || null;
        if (actorId) {
            instance.deleted_by = actorId;
            instance.updated_by = actorId;
            await instance.save({
                fields: ['deleted_by', 'updated_by'],
                transaction: options.transaction,
                hooks: false
            });
        }
    });

    model.addHook('afterDestroy', async (instance, options) => {
        const auditCtx = options?.auditCtx || {};
        await ActivityLog.create({
            table_name: tableName,
            record_id: instance.id,
            action: 'DELETE',
            old_values: sanitizeValues(instance._previousDataValues || instance.toJSON()),
            new_values: sanitizeValues({
                ...instance.toJSON(),
                deleted_by: instance.deleted_by || auditCtx.actorId || null,
                deleted_at: instance.deleted_at || new Date()
            }),
            actor_id: auditCtx.actorId || instance.deleted_by || null,
            ip_address: auditCtx.meta?.ipAddress || null,
            user_agent: auditCtx.meta?.userAgent || null
        }, { transaction: options.transaction });
    });
};

module.exports = { attachAuditHooks };
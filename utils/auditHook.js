// models/audit.hook.js
const SENSITIVE_FIELDS = ['password', 'password_hash'];

const sanitizeData = (data) => {
    if (!data || typeof data !== 'object') return data;
    const clean = { ...data };
    for (const field of SENSITIVE_FIELDS) {
        if (field in clean) delete clean[field];
    }
    return clean;
};

const writeLog = async (instance, payload, transaction) => {
    const ActivityLog = instance.sequelize.models.ActivityLog;
    if (!ActivityLog) return;

    try {
        await ActivityLog.create(payload, { transaction });
    } catch (error) {
        console.error('[AUDIT-LOG-ERROR] Gagal mencatat ke activity_logs:', error.message);
    }
};

const attachAuditHooks = (Model) => {
    if (!Model) return;

    // 1. Isi otomatis created_by, updated_by, deleted_by pada tabel utama
    Model.addHook('beforeCreate', (instance, options) => {
        const actorId = options.auditCtx?.actorId;
        if (actorId && 'created_by' in instance.rawAttributes) {
            instance.created_by = actorId;
        }
    });

    Model.addHook('beforeUpdate', (instance, options) => {
        const actorId = options.auditCtx?.actorId;
        if (actorId && 'updated_by' in instance.rawAttributes) {
            instance.updated_by = actorId;
        }
    });

    Model.addHook('beforeDestroy', (instance, options) => {
        const actorId = options.auditCtx?.actorId;
        if (actorId && 'deleted_by' in instance.rawAttributes) {
            instance.deleted_by = actorId;
        }
    });

    // 2. Catat CREATE
    Model.addHook('afterCreate', async (instance, options) => {
        if (!options.auditCtx) return;
        const { actorId, meta } = options.auditCtx;

        await writeLog(instance, {
            actor_id: actorId || null,
            action: 'CREATE',
            entity_type: Model.tableName,
            entity_id: String(instance.id),
            old_values: null,
            new_values: sanitizeData(instance.toJSON()),
            ip_address: meta?.ipAddress || null,
            user_agent: meta?.userAgent || null
        }, options.transaction);
    });

    // 3. Catat UPDATE (abaikan jika hanya updated_at atau soft-delete deleted_at)
    Model.addHook('afterUpdate', async (instance, options) => {
        if (!options.auditCtx) return;

        const ignoredFields = ['updated_at', 'updatedAt', 'deleted_at', 'deletedAt'];
        const changedFields = (instance.changed() || []).filter(
            (field) => !ignoredFields.includes(field)
        );
        if (changedFields.length === 0) return;

        const oldValues = {};
        const newValues = {};
        for (const field of changedFields) {
            oldValues[field] = instance._previousDataValues[field];
            newValues[field] = instance.dataValues[field];
        }

        const { actorId, meta } = options.auditCtx;
        await writeLog(instance, {
            actor_id: actorId || null,
            action: 'UPDATE',
            entity_type: Model.tableName,
            entity_id: String(instance.id),
            old_values: sanitizeData(oldValues),
            new_values: sanitizeData(newValues),
            ip_address: meta?.ipAddress || null,
            user_agent: meta?.userAgent || null
        }, options.transaction);
    });

    // 4. Catat DELETE (soft-delete maupun hard-delete)
    Model.addHook('afterDestroy', async (instance, options) => {
        if (!options.auditCtx) return;
        const { actorId, meta } = options.auditCtx;

        await writeLog(instance, {
            actor_id: actorId || null,
            action: 'DELETE',
            entity_type: Model.tableName,
            entity_id: String(instance.id),
            old_values: sanitizeData(instance.toJSON()),
            new_values: null,
            ip_address: meta?.ipAddress || null,
            user_agent: meta?.userAgent || null
        }, options.transaction);
    });
};

module.exports = { attachAuditHooks };
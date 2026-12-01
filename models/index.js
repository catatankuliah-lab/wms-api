const sequelize = require('../config/sequelize');
const Region = require('./region.model');
const User = require('./user.model');
const ActivityLog = require('./activityLog.model');
const { attachAuditHooks } = require('./audit.hook');

Region.belongsTo(Region, {
    as: 'parent',
    foreignKey: 'parent_id'
});

Region.hasMany(Region, {
    as: 'children',
    foreignKey: 'parent_id'
});

ActivityLog.belongsTo(User, {
    as: 'actor',
    foreignKey: 'actor_id'
});

User.hasMany(ActivityLog, {
    as: 'activityLogs',
    foreignKey: 'actor_id'
});

// Otomatis pasang audit hook ke semua model kecuali ActivityLog
Object.values(sequelize.models).forEach((model) => {
    if (model.tableName !== 'activity_logs') {
        attachAuditHooks(model);
    }
});

module.exports = {
    sequelize,
    Region,
    User,
    ActivityLog
};
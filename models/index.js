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

attachAuditHooks(Region);
attachAuditHooks(User);

module.exports = {
    sequelize,
    Region,
    User,
    ActivityLog
};
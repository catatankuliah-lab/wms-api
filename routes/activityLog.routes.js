// routes/activityLog.routes.js
const express = require('express');
const router = express.Router();
const {
    getActivityLogs,
    getActivityLogById
} = require('../controllers/activityLog.controller');

router.get('/', getActivityLogs);
router.get('/:id', getActivityLogById);

module.exports = router;
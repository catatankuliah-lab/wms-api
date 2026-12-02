const express = require('express');
const router = express.Router();
const {
    createWarehouseZone,
    getWarehouseZones,
    getWarehouseZoneById,
    updateWarehouseZone,
    deleteWarehouseZone
} = require('../controllers/warehouseZone.controller');

router.post('/', createWarehouseZone);
router.get('/', getWarehouseZones);
router.get('/:id', getWarehouseZoneById);
router.put('/:id', updateWarehouseZone);
router.delete('/:id', deleteWarehouseZone);

module.exports = router;
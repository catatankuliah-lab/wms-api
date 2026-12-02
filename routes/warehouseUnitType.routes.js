const express = require('express');
const router = express.Router();
const {
    createWarehouseUnitType,
    getWarehouseUnitTypes,
    getWarehouseUnitTypeById,
    updateWarehouseUnitType,
    deleteWarehouseUnitType
} = require('../controllers/warehouseUnitType.controller');

router.post('/', createWarehouseUnitType);
router.get('/', getWarehouseUnitTypes);
router.get('/:id', getWarehouseUnitTypeById);
router.put('/:id', updateWarehouseUnitType);
router.delete('/:id', deleteWarehouseUnitType);

module.exports = router;
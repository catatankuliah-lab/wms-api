const express = require('express');
const router = express.Router();
const {
    createWarehouseUnit,
    getWarehouseUnits,
    getWarehouseUnitById,
    updateWarehouseUnit,
    deleteWarehouseUnit
} = require('../controllers/warehouseUnit.controller');

router.post('/', createWarehouseUnit);
router.get('/', getWarehouseUnits);
router.get('/:id', getWarehouseUnitById);
router.put('/:id', updateWarehouseUnit);
router.delete('/:id', deleteWarehouseUnit);

module.exports = router;
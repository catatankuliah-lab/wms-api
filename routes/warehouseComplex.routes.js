const express = require('express');
const router = express.Router();
const {
    createWarehouseComplex,
    getWarehouseComplexes,
    getWarehouseComplexById,
    updateWarehouseComplex,
    deleteWarehouseComplex
} = require('../controllers/warehouseComplex.controller');

router.post('/', createWarehouseComplex);
router.get('/', getWarehouseComplexes);
router.get('/:id', getWarehouseComplexById);
router.put('/:id', updateWarehouseComplex);
router.delete('/:id', deleteWarehouseComplex);

module.exports = router;
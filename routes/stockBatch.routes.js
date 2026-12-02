const express = require('express');
const router = express.Router();
const {
    createStockBatch,
    getStockBatches,
    getStockBatchById,
    updateStockBatch,
    deleteStockBatch
} = require('../controllers/stockBatch.controller');

router.post('/', createStockBatch);
router.get('/', getStockBatches);
router.get('/:id', getStockBatchById);
router.put('/:id', updateStockBatch);
router.delete('/:id', deleteStockBatch);

module.exports = router;
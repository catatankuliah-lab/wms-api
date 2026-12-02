const express = require('express');
const router = express.Router();
const {
    createCommodity,
    getCommodities,
    getCommodityById,
    updateCommodity,
    deleteCommodity
} = require('../controllers/commodity.controller');

router.post('/', createCommodity);
router.get('/', getCommodities);
router.get('/:id', getCommodityById);
router.put('/:id', updateCommodity);
router.delete('/:id', deleteCommodity);

module.exports = router;
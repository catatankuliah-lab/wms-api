const express = require('express');
const router = express.Router();
const { stockOpnameDocUpload } = require('../middlewares/stockOpnameUpload.middleware');
const {
    createStockOpname,
    getStockOpnames,
    getStockOpnameById,
    updateStockOpname,
    approveStockOpname,
    uploadStockOpnameApprovedDoc,
    postStockOpname,
    cancelStockOpname,
    deleteStockOpname
} = require('../controllers/stockOpname.controller');

router.post('/', createStockOpname);
router.get('/', getStockOpnames);
router.get('/:id', getStockOpnameById);
router.put('/:id', updateStockOpname);
router.patch('/:id/approve', stockOpnameDocUpload.single('document_file'), approveStockOpname);
router.post('/:id/approve', stockOpnameDocUpload.single('document_file'), approveStockOpname);
router.post('/:id/upload-doc', stockOpnameDocUpload.single('document_file'), uploadStockOpnameApprovedDoc);
router.post('/:id/post', postStockOpname);
router.patch('/:id/cancel', cancelStockOpname);
router.delete('/:id', deleteStockOpname);

module.exports = router;
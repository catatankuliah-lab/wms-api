const express = require('express');
const router = express.Router();
const { stockMutationDocUpload } = require('../middlewares/stockMutationUpload.middleware');
const {
    createStockMutation,
    getStockMutations,
    getStockMutationById,
    updateStockMutation,
    approveStockMutation,
    uploadStockMutationApprovedDoc,
    postStockMutation,
    cancelStockMutation,
    deleteStockMutation
} = require('../controllers/stockMutation.controller');

router.post('/', createStockMutation);
router.get('/', getStockMutations);
router.get('/:id', getStockMutationById);
router.put('/:id', updateStockMutation);
router.patch('/:id/approve', stockMutationDocUpload.single('document_file'), approveStockMutation);
router.post('/:id/approve', stockMutationDocUpload.single('document_file'), approveStockMutation);
router.post('/:id/upload-doc', stockMutationDocUpload.single('document_file'), uploadStockMutationApprovedDoc);
router.post('/:id/post', postStockMutation);
router.patch('/:id/cancel', cancelStockMutation);
router.delete('/:id', deleteStockMutation);

module.exports = router;
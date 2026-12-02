const express = require('express');
const router = express.Router();
const { outboundDocUpload } = require('../middlewares/outboundUpload.middleware');
const {
    createOutboundOrder,
    getOutboundOrders,
    getOutboundOrderById,
    updateOutboundOrder,
    approveOutboundOrder,
    uploadOutboundApprovedDoc,
    postOutboundOrder,
    cancelOutboundOrder,
    deleteOutboundOrder
} = require('../controllers/outboundOrder.controller');

router.post('/', createOutboundOrder);
router.get('/', getOutboundOrders);
router.get('/:id', getOutboundOrderById);
router.put('/:id', updateOutboundOrder);
router.patch('/:id/approve', outboundDocUpload.single('document_file'), approveOutboundOrder);
router.post('/:id/approve', outboundDocUpload.single('document_file'), approveOutboundOrder);
router.post('/:id/upload-doc', outboundDocUpload.single('document_file'), uploadOutboundApprovedDoc);
router.post('/:id/post', postOutboundOrder);
router.patch('/:id/cancel', cancelOutboundOrder);
router.delete('/:id', deleteOutboundOrder);

module.exports = router;
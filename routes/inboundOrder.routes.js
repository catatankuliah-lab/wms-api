const express = require('express');
const router = express.Router();
const { inboundDocUpload } = require('../middlewares/inboundUpload.middleware');
const {
    createInboundOrder,
    getInboundOrders,
    getInboundOrderById,
    updateInboundOrder,
    approveInboundOrder,
    uploadInboundApprovedDoc,
    postInboundOrder,
    cancelInboundOrder,
    deleteInboundOrder
} = require('../controllers/inboundOrder.controller');

router.post('/', createInboundOrder);
router.get('/', getInboundOrders);
router.get('/:id', getInboundOrderById);
router.put('/:id', updateInboundOrder);
router.patch('/:id/approve', inboundDocUpload.single('document_file'), approveInboundOrder);
router.post('/:id/upload-doc', inboundDocUpload.single('document_file'), uploadInboundApprovedDoc);
router.post('/:id/post', postInboundOrder);
router.patch('/:id/cancel', cancelInboundOrder);
router.delete('/:id', deleteInboundOrder);

module.exports = router;
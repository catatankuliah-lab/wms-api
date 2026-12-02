const express = require('express');
const router = express.Router();
const { bastDocUpload } = require('../middlewares/bastUpload.middleware');
const {
    createBastDocument,
    getBastDocuments,
    getBastDocumentById,
    updateBastDocument,
    approveBastDocument,
    uploadBastApprovedDoc,
    issueBastDocument,
    cancelBastDocument,
    deleteBastDocument
} = require('../controllers/bastDocument.controller');

router.post('/', createBastDocument);
router.get('/', getBastDocuments);
router.get('/:id', getBastDocumentById);
router.put('/:id', updateBastDocument);
router.patch('/:id/approve', bastDocUpload.single('document_file'), approveBastDocument);
router.post('/:id/approve', bastDocUpload.single('document_file'), approveBastDocument);
router.post('/:id/upload-doc', bastDocUpload.single('document_file'), uploadBastApprovedDoc);
router.post('/:id/issue', issueBastDocument);
router.patch('/:id/cancel', cancelBastDocument);
router.delete('/:id', deleteBastDocument);

module.exports = router;
const express = require('express');
const router = express.Router();
const {
    createCctvCamera,
    getCctvCameras,
    getCctvCameraById,
    updateCctvCamera,
    deleteCctvCamera
} = require('../controllers/cctvCamera.controller');

router.post('/', createCctvCamera);
router.get('/', getCctvCameras);
router.get('/:id', getCctvCameraById);
router.put('/:id', updateCctvCamera);
router.delete('/:id', deleteCctvCamera);

module.exports = router;
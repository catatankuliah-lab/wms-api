const express = require('express');
const router = express.Router();
const {
    createPackagingType,
    getPackagingTypes,
    getPackagingTypeById,
    updatePackagingType,
    deletePackagingType
} = require('../controllers/packagingType.controller');

router.post('/', createPackagingType);
router.get('/', getPackagingTypes);
router.get('/:id', getPackagingTypeById);
router.put('/:id', updatePackagingType);
router.delete('/:id', deletePackagingType);

module.exports = router;
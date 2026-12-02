const express = require('express');
const router = express.Router();
const {
    createBulogBranch,
    getBulogBranches,
    getBulogBranchById,
    updateBulogBranch,
    deleteBulogBranch
} = require('../controllers/bulogBranch.controller');

router.post('/', createBulogBranch);
router.get('/', getBulogBranches);
router.get('/:id', getBulogBranchById);
router.put('/:id', updateBulogBranch);
router.delete('/:id', deleteBulogBranch);

module.exports = router;
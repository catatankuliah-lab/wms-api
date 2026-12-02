const express = require('express');
const router = express.Router();
const {
    createStapel,
    getStapels,
    getStapelById,
    updateStapel,
    deleteStapel
} = require('../controllers/stapel.controller');

router.post('/', createStapel);
router.get('/', getStapels);
router.get('/:id', getStapelById);
router.put('/:id', updateStapel);
router.delete('/:id', deleteStapel);

module.exports = router;
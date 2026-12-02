const express = require('express');
const router = express.Router();
const {
    createCounterparty,
    getCounterparties,
    getCounterpartyById,
    updateCounterparty,
    deleteCounterparty
} = require('../controllers/counterparty.controller');

router.post('/', createCounterparty);
router.get('/', getCounterparties);
router.get('/:id', getCounterpartyById);
router.put('/:id', updateCounterparty);
router.delete('/:id', deleteCounterparty);

module.exports = router;
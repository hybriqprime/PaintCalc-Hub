const express = require('express');
const asyncHandler = require('../middleware/asyncHandler');
const { protect } = require('../middleware/auth');
const { listQuotations, getQuotation, deleteQuotation } = require('../controllers/quotationController');

const router = express.Router();

router.use(protect);

router.get('/', asyncHandler(listQuotations));
router.get('/:id', asyncHandler(getQuotation));
router.delete('/:id', asyncHandler(deleteQuotation));

module.exports = router;
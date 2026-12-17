const express = require('express');
const asyncHandler = require('../middleware/asyncHandler');
const { protect } = require('../middleware/auth');
const { calculate } = require('../controllers/estimateController');

const router = express.Router();

router.post('/calculate', protect, asyncHandler(calculate));

module.exports = router;
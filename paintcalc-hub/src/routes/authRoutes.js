const express = require('express');
const asyncHandler = require('../middleware/asyncHandler');
const { protect } = require('../middleware/auth');
const requireInviteCode = require('../middleware/inviteCode');
const { authLimiter } = require('../middleware/rateLimit');
const { register, login, me, updateMe } = require('../controllers/authController');

const router = express.Router();

router.post('/register', authLimiter, requireInviteCode, asyncHandler(register));
router.post('/login', authLimiter, asyncHandler(login));
router.get('/me', protect, asyncHandler(me));
router.put('/me', protect, asyncHandler(updateMe));

module.exports = router;
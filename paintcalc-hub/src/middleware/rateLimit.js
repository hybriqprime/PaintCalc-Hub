const { rateLimit } = require('express-rate-limit');

// At most 30 FAILED login or register attempts per 15 minutes from one internet
// address, so nobody can try thousands of passwords or invite codes.
// Successful logins are not counted.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please wait a few minutes and try again.' },
});

module.exports = { authLimiter };
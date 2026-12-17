const jwt = require('jsonwebtoken');
const User = require('../models/User');

// "protect" runs BEFORE a route. It checks the login token.
// If it is valid, it attaches the user to req.user and lets the request continue.
async function protect(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.split(' ')[1] : null;

  if (!token) {
    return res.status(401).json({ message: 'Please log in first' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ message: 'This account no longer exists' });
    }
    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Your login has expired. Please log in again' });
  }
}

// "adminOnly" runs AFTER protect. Only admins may continue.
function adminOnly(req, res, next) {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Only an administrator can do this' });
  }
  next();
}

module.exports = { protect, adminOnly };
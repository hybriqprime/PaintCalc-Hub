const jwt = require('jsonwebtoken');
const User = require('../models/User');

function createToken(userId) {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

// Only send back safe fields (never the password)
function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    businessName: user.businessName,
    phone: user.phone,
  };
}

// POST /api/auth/register
async function register(req, res) {
  const { name, email, password, businessName, phone } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Name, email and password are required' });
  }

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    return res.status(409).json({ message: 'An account with this email already exists' });
  }

  // Role is NOT taken from the request, so nobody can register themselves as admin
  const user = await User.create({ name, email, password, businessName, phone });

  res.status(201).json({ token: createToken(user._id), user: publicUser(user) });
}

// POST /api/auth/login
async function login(req, res) {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  // The password is hidden by default, so we ask for it with select('+password')
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  const passwordCorrect = user && (await user.comparePassword(password));

  // Same message for both cases, so attackers can't tell which part was wrong
  if (!passwordCorrect) {
    return res.status(401).json({ message: 'Incorrect email or password' });
  }

  res.json({ token: createToken(user._id), user: publicUser(user) });
}

// GET /api/auth/me
async function me(req, res) {
  res.json({ user: publicUser(req.user) });
}

// PUT /api/auth/me  (name, business name and phone only)
async function updateMe(req, res) {
  const { name, businessName, phone } = req.body;

  if (name !== undefined) {
    if (!String(name).trim()) {
      return res.status(400).json({ message: 'Name cannot be empty' });
    }
    req.user.name = name;
  }
  if (businessName !== undefined) req.user.businessName = businessName;
  if (phone !== undefined) req.user.phone = phone;

  await req.user.save();
  res.json({ user: publicUser(req.user) });
}

module.exports = { register, login, me, updateMe };
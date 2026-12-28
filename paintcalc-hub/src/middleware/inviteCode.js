// Only people who know the invite code can create an account.
//  - On your own computer, with no INVITE_CODE in .env: anyone can register (easy testing).
//  - On the live site (NODE_ENV=production) with no INVITE_CODE: registration is closed.
module.exports = function requireInviteCode(req, res, next) {
  const required = (process.env.INVITE_CODE || '').trim();

  if (!required) {
    if (process.env.NODE_ENV === 'production') {
      return res.status(403).json({ message: 'Registration is closed' });
    }
    return next();
  }

  const given = String((req.body && req.body.inviteCode) || '').trim();
  if (given !== required) {
    return res.status(403).json({ message: 'That invite code is not correct' });
  }
  next();
};
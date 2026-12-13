const config = require('../config');
const { verifyToken } = require('../services/authService');
const { unauthorized } = require('../lib/httpError');

/** Reads the JWT from the HTTP-only cookie and sets req.user = { id }. */
function requireAuth(req, res, next) {
  const userId = verifyToken(req.cookies?.[config.cookieName]);
  if (!userId) return next(unauthorized());
  req.user = { id: userId };
  return next();
}

module.exports = requireAuth;

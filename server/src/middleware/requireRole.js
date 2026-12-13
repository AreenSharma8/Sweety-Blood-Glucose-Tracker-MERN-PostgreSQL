const prisma = require('../db');
const { forbidden, unauthorized } = require('../lib/httpError');

/**
 * Allows the request only for users with the given role. The role is read from the
 * database (not the token), so a role change takes effect immediately.
 * Must run after requireAuth.
 */
function requireRole(role) {
  return async (req, res, next) => {
    const user = await prisma.user.findUnique({ where: { id: req.user.id }, select: { role: true } });
    if (!user) return next(unauthorized());
    if (user.role !== role) return next(forbidden());
    req.user.role = user.role;
    return next();
  };
}

module.exports = requireRole;

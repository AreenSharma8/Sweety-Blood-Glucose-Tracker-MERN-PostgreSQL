const prisma = require('../db');
const { roleCached } = require('../lib/cache');
const { forbidden, unauthorized } = require('../lib/httpError');

/**
 * Allows the request only for users with the given role. The role comes from the
 * database (not the token), cached for up to 60 s when Redis is enabled; the
 * doctor:assign script clears it, so its role changes apply immediately.
 * Must run after requireAuth.
 */
function requireRole(role) {
  return async (req, res, next) => {
    const { value: userRole } = await roleCached(req.user.id, async () => {
      const user = await prisma.user.findUnique({ where: { id: req.user.id }, select: { role: true } });
      return user?.role ?? null;
    });
    if (!userRole) return next(unauthorized());
    if (userRole !== role) return next(forbidden());
    req.user.role = userRole;
    return next();
  };
}

module.exports = requireRole;

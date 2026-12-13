const express = require('express');
const config = require('../config');
const authService = require('../services/authService');
const requireAuth = require('../middleware/requireAuth');
const { unauthorized } = require('../lib/httpError');

const router = express.Router();

const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: config.isProduction,
  path: '/',
};

function setSession(res, user) {
  res.cookie(config.cookieName, authService.signToken(user.id), {
    ...cookieOptions,
    maxAge: config.tokenTtlSeconds * 1000,
  });
}

router.post('/register', async (req, res) => {
  const user = await authService.register(req.body);
  setSession(res, user);
  res.status(201).json({ user });
});

router.post('/login', async (req, res) => {
  const user = await authService.login(req.body);
  setSession(res, user);
  res.json({ user });
});

router.post('/logout', (req, res) => {
  res.clearCookie(config.cookieName, cookieOptions);
  res.status(204).end();
});

router.get('/me', requireAuth, async (req, res) => {
  const user = await authService.getUserById(req.user.id);
  if (!user) throw unauthorized();
  res.json({ user });
});

module.exports = router;

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const prisma = require('../db');
const config = require('../config');
const { HttpError, unauthorized } = require('../lib/httpError');
const { parseOrThrow } = require('../lib/validate');

const BCRYPT_ROUNDS = 10;

const emailField = z
  .string({ error: 'Please enter a valid email address.' })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'Please enter a valid email address.' }));

const registerSchema = z.object({
  name: z
    .string({ error: 'Please enter your name.' })
    .trim()
    .min(1, { error: 'Please enter your name.' })
    .max(100, { error: 'Name must be 100 characters or fewer.' }),
  email: emailField,
  password: z
    .string({ error: 'Password must be at least 8 characters.' })
    .min(8, { error: 'Password must be at least 8 characters.' })
    .max(72, { error: 'Password must be 72 characters or fewer.' }), // bcrypt input limit
});

const loginSchema = z.object({
  email: emailField,
  password: z.string({ error: 'Please enter your password.' }).min(1, { error: 'Please enter your password.' }),
});

/** The only user shape that ever leaves the server. */
const toPublicUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
});

async function register(input) {
  const { name, email, password } = parseOrThrow(registerSchema, input);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new HttpError(409, { email: 'An account with this email already exists.' });

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  try {
    const user = await prisma.user.create({ data: { name, email, passwordHash } });
    return toPublicUser(user);
  } catch (err) {
    if (err.code === 'P2002') throw new HttpError(409, { email: 'An account with this email already exists.' });
    throw err;
  }
}

async function login(input) {
  const { email, password } = parseOrThrow(loginSchema, input);
  const user = await prisma.user.findUnique({ where: { email } });
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) throw unauthorized('Invalid email or password.');
  return toPublicUser(user);
}

async function getUserById(id) {
  const user = await prisma.user.findUnique({ where: { id } });
  return user ? toPublicUser(user) : null;
}

const signToken = (userId, ttlSeconds = config.tokenTtlSeconds) =>
  jwt.sign({ sub: userId }, config.jwtSecret, { expiresIn: ttlSeconds });

function verifyToken(token) {
  try {
    return jwt.verify(token, config.jwtSecret).sub;
  } catch {
    return null;
  }
}

module.exports = { register, login, getUserById, signToken, verifyToken, BCRYPT_ROUNDS };

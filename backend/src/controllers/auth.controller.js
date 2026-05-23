const prisma = require('../config/prisma');
const { hashPassword, comparePassword } = require('../utils/password.utils');
const { signAccessToken } = require('../utils/jwt.utils');
const { HttpError } = require('../middleware/error.middleware');

const GENERIC_AUTH_ERROR = 'Invalid email or password';

function publicUser(user) {
  return { id: user.id, email: user.email, name: user.name, createdAt: user.createdAt };
}

async function register(req, res, next) {
  try {
    const { name, email, password } = req.body;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new HttpError(409, 'An account with this email already exists');
    }
    const hashed = await hashPassword(password);
    const user = await prisma.user.create({
      data: { name, email, password: hashed },
    });
    const token = signAccessToken({ sub: user.id, email: user.email });
    res.status(201).json({ user: publicUser(user), token });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) throw new HttpError(401, GENERIC_AUTH_ERROR);
    const ok = await comparePassword(password, user.password);
    if (!ok) throw new HttpError(401, GENERIC_AUTH_ERROR);
    const token = signAccessToken({ sub: user.id, email: user.email });
    res.json({ user: publicUser(user), token });
  } catch (err) {
    next(err);
  }
}

async function me(req, res, next) {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) throw new HttpError(404, 'User not found');
    res.json({ user: publicUser(user) });
  } catch (err) {
    next(err);
  }
}

module.exports = { register, login, me };

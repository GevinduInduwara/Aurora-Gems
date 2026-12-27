import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { User } from '../models/User.js';
import { HttpError } from './error.js';

const COOKIE = 'aurora_session';
const WEEK = 7 * 24 * 60 * 60 * 1000;
const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: config.isProd, path: '/' };

export function startSession(res, user) {
  const token = jwt.sign({ sub: String(user._id), v: user.tokenVersion }, config.jwtSecret, { expiresIn: '7d' });
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge: WEEK });
}
export const endSession = (res) => res.clearCookie(COOKIE, cookieOptions);

// Sets req.user when a valid session exists; never rejects.
export async function loadUser(req, res, next) {
  const token = req.cookies[COOKIE];
  if (!token) return next();
  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    return next();
  }
  const user = await User.findById(payload.sub);
  if (user && user.tokenVersion === payload.v) req.user = user;
  next();
}

export function requireUser(req, res, next) {
  if (!req.user) throw new HttpError(401, 'Please sign in to continue.');
  next();
}
export function requireAdmin(req, res, next) {
  if (!req.user) throw new HttpError(401, 'Please sign in to continue.');
  if (req.user.role !== 'admin') throw new HttpError(403, 'You do not have access to this.');
  next();
}

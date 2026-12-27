import { rateLimit } from 'express-rate-limit';

const limiter = (minutes, limit) =>
  rateLimit({
    windowMs: minutes * 60_000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
    message: { message: 'Too many attempts. Please wait a few minutes and try again.' },
  });

export const authLimit = limiter(15, 20);
export const lookupLimit = limiter(15, 60);
export const formLimit = limiter(60, 20);

import { ZodError } from 'zod';
import multer from 'multer';

export class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

export const notFound = (req, res) => res.status(404).json({ message: 'Not found' });

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) return res.status(err.status).json({ message: err.message, ...err.extra });
  if (err instanceof ZodError) {
    const fields = {};
    for (const issue of err.issues) fields[issue.path.join('.')] ??= issue.message;
    return res.status(400).json({ message: 'Please check the highlighted fields.', fields });
  }
  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE' ? 'Each image must be under 5 MB.' : 'Too many files, or a wrong file field.';
    return res.status(400).json({ message });
  }
  if (err.name === 'CastError') return res.status(404).json({ message: 'Not found' });
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'value';
    return res.status(409).json({ message: `That ${field} is already in use.`, fields: { [field]: 'Already in use' } });
  }
  if (err.status >= 400 && err.status < 500) return res.status(err.status).json({ message: 'Invalid request' });
  console.error(err);
  res.status(500).json({ message: 'Something went wrong on our side. Please try again.' });
}

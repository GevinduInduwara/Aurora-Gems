import { fileURLToPath } from 'node:url';

export const UPLOAD_DIR = fileURLToPath(new URL('../uploads/', import.meta.url));
export const FRONTEND_DIST = fileURLToPath(new URL('../../frontend/dist/', import.meta.url));

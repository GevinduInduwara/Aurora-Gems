import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { config, paymentMethods } from './config.js';
import { loadUser } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/error.js';
import { FRONTEND_DIST, UPLOAD_DIR } from './paths.js';
import admin from './routes/admin.js';
import auth from './routes/auth.js';
import enquiries from './routes/enquiries.js';
import orders from './routes/orders.js';
import payments from './routes/payments.js';
import products from './routes/products.js';

export const app = express();
app.set('trust proxy', config.trustProxy);
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }, // images may be shown from another domain
    contentSecurityPolicy: {
      directives: {
        'img-src': ["'self'", 'data:', 'blob:'], // blob: pictures rendered in the browser
        'form-action': ["'self'", 'https://www.payhere.lk', 'https://sandbox.payhere.lk'],
        'upgrade-insecure-requests': config.isProd ? [] : null,
      },
    },
  })
);
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '30d', immutable: true, index: false }), notFound);

const api = express.Router();
api.use('/payments', payments); // server-to-server, no cookies or CORS
api.use(cors({ origin: config.clientUrl, credentials: true }));
api.use(express.json({ limit: '100kb' }), cookieParser(), loadUser);
api.get('/health', (req, res) => res.json({ ok: true }));
api.get('/config', (req, res) =>
  res.json({
    store: config.store,
    currency: config.currency,
    shippingFee: config.shippingFee,
    freeShippingOver: config.freeShippingOver,
    paymentMethods: paymentMethods(),
    bankDetails: config.bankDetails,
  })
);
api.use('/auth', auth);
api.use('/products', products);
api.use('/orders', orders);
api.use('/enquiries', enquiries);
api.use('/admin', admin);
api.use(notFound);
app.use('/api', api);

// After "npm run build" in frontend, this server also serves the website.
const indexFile = path.join(FRONTEND_DIST, 'index.html');
if (fs.existsSync(indexFile)) {
  app.use(express.static(FRONTEND_DIST));
  app.get('/{*path}', (req, res) => res.sendFile(indexFile));
}
app.use(notFound);
app.use(errorHandler);

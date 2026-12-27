import 'dotenv/config';

const env = process.env;
const isProd = env.NODE_ENV === 'production';

if (!env.JWT_SECRET || (isProd && env.JWT_SECRET.length < 32)) {
  throw new Error('JWT_SECRET is missing or too short. Set a long random value in backend/.env');
}

const minor = (value, fallback) => Math.round(Number(value || fallback) * 100);

export const config = {
  isProd,
  port: Number(env.PORT || 5050),
  mongoUri: env.MONGODB_URI || 'mongodb://127.0.0.1:27017/aurora_gems',
  jwtSecret: env.JWT_SECRET,
  clientUrl: (env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, ''),
  apiUrl: (env.API_URL || 'http://localhost:5050').replace(/\/$/, ''),
  trustProxy: Number(env.TRUST_PROXY || 0),
  store: {
    name: env.STORE_NAME || 'Aurora Jewelleries',
    email: env.STORE_EMAIL || '',
    phone: env.STORE_PHONE || '',
    address: env.STORE_ADDRESS || '',
  },
  currency: env.CURRENCY || 'LKR',
  // All money in the database and API is an integer number of cents.
  shippingFee: minor(env.SHIPPING_FEE, 750),
  freeShippingOver: minor(env.FREE_SHIPPING_OVER, 50000),
  cod: env.COD_ENABLED !== 'false',
  bankDetails: (env.BANK_DETAILS || '').replace(/\\n/g, '\n'),
  payhere: {
    merchantId: env.PAYHERE_MERCHANT_ID || '',
    secret: env.PAYHERE_MERCHANT_SECRET || '',
    sandbox: env.PAYHERE_SANDBOX !== 'false',
  },
  smtp: {
    host: env.SMTP_HOST || '',
    port: Number(env.SMTP_PORT || 587),
    user: env.SMTP_USER || '',
    pass: env.SMTP_PASS || '',
    from: env.MAIL_FROM || env.STORE_EMAIL || 'no-reply@localhost',
  },
};

export const paymentMethods = () => [
  ...(config.payhere.merchantId && config.payhere.secret ? ['card'] : []),
  ...(config.bankDetails ? ['bank'] : []),
  ...(config.cod ? ['cod'] : []),
];

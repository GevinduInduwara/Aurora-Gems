import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, beforeEach, test } from 'node:test';

// A throwaway database, set before the app loads so the real one is never touched.
Object.assign(process.env, {
  NODE_ENV: 'test', JWT_SECRET: 'test-secret-test-secret-test-secret', CURRENCY: 'LKR',
  MONGODB_URI: `mongodb://127.0.0.1:27017/aurora_test_${process.pid}`,
  SHIPPING_FEE: '750', FREE_SHIPPING_OVER: '50000', COD_ENABLED: 'true', BANK_DETAILS: 'Test Bank',
  PAYHERE_MERCHANT_ID: '121XXXX', PAYHERE_MERCHANT_SECRET: 'shh', SMTP_HOST: '',
});
const { default: request } = await import('supertest');
const { default: mongoose } = await import('mongoose');
const { app } = await import('../src/app.js');
const { User } = await import('../src/models/User.js');
const { Product } = await import('../src/models/Product.js');
const { Order } = await import('../src/models/Order.js');
const { expireUnpaidCardOrders } = await import('../src/services/orders.js');

before(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  await Promise.all([User.init(), Product.init(), Order.init()]);
});
after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

let gem, ring;
beforeEach(async () => {
  await Promise.all([User.deleteMany(), Product.deleteMany(), Order.deleteMany()]);
  [gem, ring] = await Product.create([
    { type: 'gem', name: 'Blue sapphire', slug: 'blue', sku: 'G1', price: 10000000, stock: 1, stone: 'Blue sapphire', carat: 2, origin: 'Sri Lanka' },
    { type: 'jewellery', name: 'Silver ring', slug: 'ring', sku: 'J1', price: 1000000, stock: 5, category: 'rings', metal: 'Silver', sizes: ['12', '14'] },
  ]);
});

const orderBody = (over = {}) => ({
  items: [{ productId: String(gem._id), quantity: 1 }],
  customer: { name: 'Test Buyer', email: 'Buyer@Example.com', phone: '0771234567' },
  address: { line1: '1 Test Rd', city: 'Kandy', country: 'Sri Lanka' },
  paymentMethod: 'cod', expectedTotal: 10000000, ...over,
});
const place = (over) => request(app).post('/api/orders').send(orderBody(over));
async function signIn(role = 'customer') {
  const agent = request.agent(app);
  await agent.post('/api/auth/register').send({ name: 'Someone', email: `${role}@example.com`, password: 'password123' }).expect(201);
  if (role === 'admin') await User.updateOne({ email: 'admin@example.com' }, { role });
  return agent;
}
const stockOf = async (p) => (await Product.findById(p._id)).stock;
const md5 = (v) => crypto.createHash('md5').update(v).digest('hex').toUpperCase();
const notification = (order, over = {}) => {
  const b = { merchant_id: '121XXXX', order_id: order.number, payhere_amount: (order.total / 100).toFixed(2), payhere_currency: 'LKR', status_code: '2', payment_id: 'P1', ...over };
  return { ...b, md5sig: md5(b.merchant_id + b.order_id + b.payhere_amount + b.payhere_currency + b.status_code + md5('shh')) };
};
const notify = (body) => request(app).post('/api/payments/payhere/notify').type('form').send(body);

test('catalogue filters, searches and hides inactive products', async () => {
  const names = async (q) => (await request(app).get(`/api/products?${q}`).expect(200)).body.items.map((p) => p.name);
  assert.deepEqual(await names('type=gem'), ['Blue sapphire']);
  assert.deepEqual(await names('maxPrice=2000000'), ['Silver ring']);
  assert.deepEqual(await names('q=sapphire%20blue'), ['Blue sapphire']);
  assert.deepEqual(await names('q=.*'), []);
  assert.deepEqual(await names('stone[$ne]=x&type=jewellery'), ['Silver ring']);
  await Product.updateOne({ _id: gem._id }, { active: false });
  assert.deepEqual(await names('type=gem'), []);
  await request(app).get('/api/products/blue').expect(404);
});

test('sign up, sign in, sign out', async () => {
  const agent = await signIn();
  assert.equal((await agent.get('/api/auth/me')).body.user.email, 'customer@example.com');
  assert.equal((await agent.get('/api/auth/me')).body.user.passwordHash, undefined);
  await agent.post('/api/auth/logout').expect(200);
  assert.equal((await agent.get('/api/auth/me')).body.user, null);
  await agent.post('/api/auth/login').send({ email: 'customer@example.com', password: 'wrong' }).expect(401);
  await agent.post('/api/auth/login').send({ email: { $ne: null }, password: 'x' }).expect(400);
  await agent.post('/api/auth/login').send({ email: 'customer@example.com', password: 'password123' }).expect(200);
  await agent.post('/api/auth/register').send({ name: 'A', email: 'customer@example.com', password: 'password123' }).expect(409);
});

test('registering cannot grant the admin role', async () => {
  await request(app).post('/api/auth/register').send({ name: 'X', email: 'x@example.com', password: 'password123', role: 'admin' }).expect(201);
  assert.equal((await User.findOne({ email: 'x@example.com' })).role, 'customer');
});

test('changing the password signs out other devices', async () => {
  const one = await signIn();
  const two = request.agent(app);
  await two.post('/api/auth/login').send({ email: 'customer@example.com', password: 'password123' }).expect(200);
  await one.post('/api/auth/change-password').send({ currentPassword: 'password123', newPassword: 'newpassword1' }).expect(200);
  assert.ok((await one.get('/api/auth/me')).body.user);
  assert.equal((await two.get('/api/auth/me')).body.user, null);
});

test('a guest can order, and stock goes down', async () => {
  const { body } = await place().expect(201);
  assert.equal(body.order.total, 10000000);
  assert.equal(await stockOf(gem), 0);
  await request(app).post('/api/orders/lookup').send({ number: body.order.number, email: 'buyer@example.com' }).expect(200);
  await request(app).post('/api/orders/lookup').send({ number: body.order.number, email: 'other@example.com' }).expect(404);
  await request(app).post('/api/orders/lookup').send({ number: body.order.number }).expect(404);
});

test('delivery is charged under the free delivery limit', async () => {
  const items = [{ productId: String(ring._id), quantity: 2, size: '12' }];
  await place({ items, expectedTotal: 2000000 }).expect(409);
  const { body } = await place({ items, expectedTotal: 2075000 }).expect(201);
  assert.equal(body.order.shipping, 75000);
});

test('a one-off gem can only be sold once when two people order together', async () => {
  const results = await Promise.all(Array.from({ length: 6 }, () => place()));
  assert.equal(results.filter((r) => r.status === 201).length, 1);
  assert.equal(await stockOf(gem), 0);
});

test('a failed order returns the stock it had reserved', async () => {
  const items = [{ productId: String(ring._id), quantity: 1, size: '12' }, { productId: String(gem._id), quantity: 2 }];
  await place({ items, expectedTotal: 21000000 }).expect(409);
  assert.equal(await stockOf(ring), 5);
  assert.equal(await stockOf(gem), 1);
});

test('rings need a valid size', async () => {
  await place({ items: [{ productId: String(ring._id), quantity: 1 }], expectedTotal: 1075000 }).expect(400);
});

test('only a correctly signed PayHere message marks an order paid', async () => {
  const { body } = await place({ paymentMethod: 'card' }).expect(201);
  assert.equal(body.payment.fields.hash, md5('121XXXX' + body.order.number + '100000.00' + 'LKR' + md5('shh')));
  await notify({ ...notification(body.order), md5sig: 'F'.repeat(32) }).expect(400);
  await notify(notification(body.order, { payhere_amount: '1.00' })).expect(400);
  await notify(notification(body.order, { status_code: '-2' })).expect(200);
  assert.equal((await Order.findById(body.order._id)).paymentStatus, 'unpaid');
  await notify(notification(body.order)).expect(200);
  await notify(notification(body.order)).expect(200);
  const order = await Order.findById(body.order._id);
  assert.equal(order.paymentStatus, 'paid');
  assert.equal(order.status, 'confirmed');
  assert.equal(order.history.filter((h) => /received/.test(h.text)).length, 1);
});

test('unpaid card orders expire and release stock; paid and cash orders do not', async () => {
  const card = (await place({ paymentMethod: 'card' }).expect(201)).body.order;
  const cod = (await place({ items: [{ productId: String(ring._id), quantity: 1, size: '12' }], expectedTotal: 1075000 }).expect(201)).body.order;
  await Order.collection.updateMany({}, { $set: { createdAt: new Date(Date.now() - 2 * 3600_000) } });
  assert.equal(await expireUnpaidCardOrders(), 1);
  assert.equal(await stockOf(gem), 1);
  assert.equal((await Order.findById(cod._id)).status, 'pending');
  await notify(notification(card)).expect(200);
  const late = await Order.findById(card._id);
  assert.equal(late.status, 'cancelled');
  assert.equal(late.paymentStatus, 'paid');
  assert.match(late.history.at(-1).text, /after this order was cancelled/);
});

test('admin routes are closed to guests and customers', async () => {
  await request(app).get('/api/admin/stats').expect(401);
  const customer = await signIn();
  for (const p of ['stats', 'products', 'orders', 'enquiries']) await customer.get(`/api/admin/${p}`).expect(403);
  await customer.post('/api/admin/products').send({}).expect(403);
});

test('admin manages products, and an edit does not undo a sale', async () => {
  const admin = await signIn('admin');
  const input = { type: 'jewellery', name: 'Silver ring', sku: 'j2', price: 500000, stock: 4, category: 'rings', metal: 'Silver' };
  await admin.post('/api/admin/products').send({ ...input, category: '' }).expect(400);
  await admin.post('/api/admin/products').send({ ...input, sku: 'J1' }).expect(409);
  const { product } = (await admin.post('/api/admin/products').send(input).expect(201)).body;
  assert.notEqual(product.slug, 'ring');
  await Product.updateOne({ _id: product._id }, { $inc: { stock: -1 } });
  const saved = await admin.put(`/api/admin/products/${product._id}`).send({ ...input, name: 'Renamed', stockWas: 4 }).expect(200);
  assert.equal(saved.body.product.stock, 3);
  assert.equal(saved.body.product.name, 'Renamed');
  await admin.delete(`/api/admin/products/${product._id}`).expect(200);
  await admin.get('/api/admin/stats').expect(200);
});

test('uploads accept only real images', async () => {
  const admin = await signIn('admin');
  await admin.post('/api/admin/uploads').attach('images', Buffer.from('<svg onload=alert(1)>'), 'x.png').expect(400);
});

test('admin moves an order through its steps; cancelling returns stock once', async () => {
  const admin = await signIn('admin');
  const { order } = (await place().expect(201)).body;
  const to = (status) => admin.patch(`/api/admin/orders/${order._id}/status`).send({ status });
  await to('delivered').expect(409);
  await to('confirmed').expect(200);
  const results = await Promise.all([to('cancelled'), to('cancelled')]);
  assert.equal(results.filter((r) => r.status === 200).length, 1);
  assert.equal(await stockOf(gem), 1);
  await admin.patch(`/api/admin/orders/${order._id}/payment`).send({ paymentStatus: 'refunded' }).expect(409);
});

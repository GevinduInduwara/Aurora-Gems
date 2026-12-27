import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { GEM_CUTS, JEWELLERY_CATEGORIES, NEXT_STATUS, ORDER_STATUSES } from '../constants.js';
import { requireAdmin } from '../middleware/auth.js';
import { HttpError } from '../middleware/error.js';
import { Enquiry } from '../models/Enquiry.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { UPLOAD_DIR } from '../paths.js';
import { sendOrderUpdate } from '../services/mail.js';
import { cancelOrder, markPaid } from '../services/orders.js';
import { objectId, required, text } from '../validation.js';
import { searchFilter } from './products.js';

const router = Router();
router.use(requireAdmin);

const PAGE_SIZE = 20;
const pageOf = (req) => z.coerce.number().int().min(1).max(10000).catch(1).parse(req.query.page);
const searchOf = (req) => z.string().trim().max(80).catch('').parse(req.query.q);
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
async function paged(res, query, count, page) {
  const [items, total] = await Promise.all([query.skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean(), count]);
  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) });
}

router.get('/stats', async (req, res) => {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60_000);
  const [sales, toHandle, enquiries, lowStock, recent, products] = await Promise.all([
    Order.aggregate([
      { $match: { paymentStatus: 'paid', status: { $ne: 'cancelled' }, paidAt: { $gte: since } } },
      { $group: { _id: null, total: { $sum: '$total' }, count: { $sum: 1 } } },
    ]),
    Order.countDocuments({ status: { $in: ['pending', 'confirmed', 'processing'] } }),
    Enquiry.countDocuments({ handled: false }),
    // One-off gems are meant to have a stock of 1, so only jewellery counts as "low".
    Product.find({ active: true, $or: [{ stock: 0 }, { type: 'jewellery', stock: { $lte: 2 } }] }).sort({ stock: 1 }).limit(8).select('name sku stock').lean(),
    Order.find().sort({ createdAt: -1 }).limit(8).lean(),
    Product.countDocuments({ active: true }),
  ]);
  res.json({ paidTotal: sales[0]?.total ?? 0, paidCount: sales[0]?.count ?? 0, toHandle, enquiries, lowStock, recent, products });
});

// Products
const cents = z.number().int().min(0).max(1e12);
const optionalNumber = z.number().min(0).max(1e6).nullable().default(null);
const short = text(120).default('');
const productSchema = z
  .object({
    type: z.enum(['jewellery', 'gem']),
    name: required('Name', 160),
    sku: required('SKU', 40),
    description: text(5000).default(''),
    price: cents.min(1, 'Price is required'),
    compareAtPrice: cents.nullable().default(null),
    stock: z.number().int().min(0).max(100000),
    images: z.array(z.string().regex(/^\/uploads\/[\w-]+\.(jpg|png|webp)$/)).max(8).default([]),
    featured: z.boolean().default(false),
    active: z.boolean().default(true),
    stone: short,
    stoneColor: z.string().regex(/^(#[0-9a-f]{6})?$/i).default(''),
    cut: z.enum(['', ...GEM_CUTS]).default(''),
    carat: optionalNumber,
    category: z.enum(['', ...JEWELLERY_CATEGORIES]).default(''),
    metal: short,
    weightGrams: optionalNumber,
    sizes: z.array(z.string().trim().min(1).max(20)).max(40).default([]),
    color: short, clarity: short, origin: short, treatment: short, dimensions: short,
    certificateLab: short, certificateNumber: short,
  })
  .superRefine((p, ctx) => {
    const issue = (field, message) => ctx.addIssue({ code: 'custom', path: [field], message });
    if (p.type === 'jewellery' && !p.category) issue('category', 'Choose a category');
    if (p.type === 'gem' && !p.stone) issue('stone', 'Enter the gem variety');
    if (p.compareAtPrice != null && p.compareAtPrice <= p.price) issue('compareAtPrice', 'Must be higher than the price');
  });

export const slugify = (name) =>
  name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'item';

router.get('/products', (req, res) => {
  const q = searchOf(req);
  const filter = q ? searchFilter(q) : {};
  if (['jewellery', 'gem'].includes(req.query.type)) filter.type = req.query.type;
  return paged(res, Product.find(filter).sort({ createdAt: -1, _id: 1 }), Product.countDocuments(filter), pageOf(req));
});
router.get('/products/:id', async (req, res) => {
  const product = await Product.findById(objectId.parse(req.params.id)).lean();
  if (!product) throw new HttpError(404, 'Product not found');
  res.json({ product });
});
router.post('/products', async (req, res) => {
  const data = productSchema.parse(req.body);
  let slug = slugify(data.name);
  if (await Product.exists({ slug })) slug += '-' + crypto.randomBytes(3).toString('hex');
  res.status(201).json({ product: await Product.create({ ...data, slug }) });
});
router.put('/products/:id', async (req, res) => {
  const { stock, ...data } = productSchema.parse(req.body);
  // Stock is applied as a change from what the admin saw, so a sale made meanwhile is not undone.
  const { stockWas } = z.object({ stockWas: z.number().int().min(0) }).parse(req.body);
  const change = stock - stockWas;
  const product = await Product.findOneAndUpdate(
    { _id: objectId.parse(req.params.id), ...(change < 0 && { stock: { $gte: -change } }) },
    { $set: data, $inc: { stock: change } },
    { returnDocument: 'after', runValidators: true }
  );
  if (!product) throw new HttpError(409, 'This product changed while you were editing it. Reload the page and try again.');
  res.json({ product });
});
router.delete('/products/:id', async (req, res) => {
  const product = await Product.findByIdAndDelete(objectId.parse(req.params.id));
  if (!product) throw new HttpError(404, 'Product not found');
  await Promise.all(product.images.map((i) => fs.rm(path.join(UPLOAD_DIR, path.basename(i)), { force: true })));
  res.json({ ok: true });
});

// Images: the type is read from the file itself, not from its name.
function imageType(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 8 } });
router.post('/uploads', upload.array('images', 8), async (req, res) => {
  const files = (req.files ?? []).map((f) => ({ buffer: f.buffer, ext: imageType(f.buffer) }));
  if (!files.length || files.some((f) => !f.ext)) throw new HttpError(400, 'Images must be JPG, PNG or WebP files.');
  const paths = await Promise.all(
    files.map(async ({ buffer, ext }) => {
      const name = `${crypto.randomUUID()}.${ext}`;
      await fs.writeFile(path.join(UPLOAD_DIR, name), buffer);
      return `/uploads/${name}`;
    })
  );
  res.status(201).json({ images: paths });
});

// Orders
router.get('/orders', (req, res) => {
  const q = searchOf(req);
  const filter = {};
  if (ORDER_STATUSES.includes(req.query.status)) filter.status = req.query.status;
  if (q) {
    const match = { $regex: escapeRegex(q), $options: 'i' };
    filter.$or = [{ number: match }, { 'customer.name': match }, { 'customer.email': match }, { 'customer.phone': match }];
  }
  return paged(res, Order.find(filter).sort({ createdAt: -1 }), Order.countDocuments(filter), pageOf(req));
});
const getOrder = async (id) => {
  const order = await Order.findById(objectId.parse(id));
  if (!order) throw new HttpError(404, 'Order not found');
  return order;
};
const withNext = (order) => ({ order, nextStatuses: NEXT_STATUS[order.status] });

router.get('/orders/:id', async (req, res) => res.json(withNext(await getOrder(req.params.id))));

router.patch('/orders/:id/status', async (req, res) => {
  const { status, trackingNumber } = z.object({ status: z.enum(ORDER_STATUSES), trackingNumber: text(80).default('') }).parse(req.body);
  const order = await getOrder(req.params.id);
  if (!NEXT_STATUS[order.status].includes(status)) throw new HttpError(409, `An order that is ${order.status} cannot be changed to ${status}.`);
  const updated =
    status === 'cancelled'
      ? await cancelOrder(order._id, 'Cancelled by the shop')
      : await Order.findOneAndUpdate(
          { _id: order._id, status: order.status },
          { $set: { status, ...(trackingNumber && { trackingNumber }) }, $push: { history: { at: new Date(), text: `Marked as ${status}` } } },
          { returnDocument: 'after' }
        );
  if (!updated) throw new HttpError(409, 'This order was just changed by someone else. Reload and try again.');
  sendOrderUpdate(updated, `Your order is ${status}`);
  res.json(withNext(updated));
});

router.patch('/orders/:id/payment', async (req, res) => {
  const { paymentStatus } = z.object({ paymentStatus: z.enum(['paid', 'refunded']) }).parse(req.body);
  const { _id } = await getOrder(req.params.id);
  const updated =
    paymentStatus === 'paid'
      ? await markPaid(_id, '', 'Payment recorded by the shop')
      : await Order.findOneAndUpdate(
          { _id, paymentStatus: 'paid' },
          { $set: { paymentStatus: 'refunded' }, $push: { history: { at: new Date(), text: 'Refund recorded by the shop' } } },
          { returnDocument: 'after' }
        );
  if (!updated) throw new HttpError(409, 'That payment change is not possible for this order.');
  res.json(withNext(updated));
});

// Enquiries
router.get('/enquiries', (req, res) =>
  paged(res, Enquiry.find().sort({ handled: 1, createdAt: -1 }).populate('product', 'name slug'), Enquiry.countDocuments(), pageOf(req))
);
router.patch('/enquiries/:id', async (req, res) => {
  const { handled } = z.object({ handled: z.boolean() }).parse(req.body);
  const enquiry = await Enquiry.findByIdAndUpdate(objectId.parse(req.params.id), { handled }, { returnDocument: 'after' });
  if (!enquiry) throw new HttpError(404, 'Enquiry not found');
  res.json({ enquiry });
});

export default router;

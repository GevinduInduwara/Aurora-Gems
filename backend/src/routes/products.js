import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../middleware/error.js';
import { Product } from '../models/Product.js';
import { objectId } from '../validation.js';

const router = Router();

const SORTS = {
  newest: { createdAt: -1, _id: 1 },
  'price-asc': { price: 1, _id: 1 },
  'price-desc': { price: -1, _id: 1 },
  'carat-desc': { carat: -1, _id: 1 },
};
const FACETS = { jewellery: ['category', 'metal', 'stone'], gem: ['stone', 'cut', 'origin', 'treatment'] };
const LIST_FIELDS = ['category', 'metal', 'stone', 'cut', 'origin', 'treatment'];

// "?stone=Ruby,Spinel" means Ruby or Spinel
const list = z.string().max(500).optional().transform((v) => (v ? v.split(',').filter(Boolean).slice(0, 30) : []));
const num = z.coerce.number().min(0).optional().catch(undefined);
const querySchema = z.object({
  type: z.enum(['jewellery', 'gem']).optional().catch(undefined),
  q: z.string().trim().max(80).optional().catch(undefined),
  ...Object.fromEntries(LIST_FIELDS.map((f) => [f, list])),
  minPrice: num, maxPrice: num, minCarat: num, maxCarat: num,
  featured: z.enum(['true']).optional().catch(undefined),
  inStock: z.enum(['true']).optional().catch(undefined),
  sort: z.enum(Object.keys(SORTS)).catch('newest'),
  page: z.coerce.number().int().min(1).max(1000).catch(1),
  limit: z.coerce.number().int().min(1).max(48).catch(12),
});

const range = (min, max) => ({ ...(min != null && { $gte: min }), ...(max != null && { $lte: max }) });

export function searchFilter(q) {
  // Every word must appear somewhere; escaped so input is never treated as a pattern.
  const words = q.split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const fields = ['name', 'sku', 'stone', 'metal', 'category', 'origin', 'color', 'cut'];
  return { $and: words.map((w) => ({ $or: fields.map((f) => ({ [f]: { $regex: w, $options: 'i' } })) })) };
}

router.get('/', async (req, res) => {
  const q = querySchema.parse(req.query);
  const filter = { active: true };
  if (q.type) filter.type = q.type;
  if (q.featured) filter.featured = true;
  if (q.inStock) filter.stock = { $gt: 0 };
  for (const f of LIST_FIELDS) if (q[f].length) filter[f] = { $in: q[f] };
  if (q.minPrice != null || q.maxPrice != null) filter.price = range(q.minPrice, q.maxPrice);
  if (q.minCarat != null || q.maxCarat != null) filter.carat = range(q.minCarat, q.maxCarat);
  if (q.q) Object.assign(filter, searchFilter(q.q));

  const [items, total] = await Promise.all([
    Product.find(filter).sort(SORTS[q.sort]).skip((q.page - 1) * q.limit).limit(q.limit).lean(),
    Product.countDocuments(filter),
  ]);
  res.json({ items, total, page: q.page, pages: Math.max(1, Math.ceil(total / q.limit)) });
});

// The values that actually exist, for the filter panel
router.get('/facets', async (req, res) => {
  const type = z.enum(['jewellery', 'gem']).parse(req.query.type);
  const entries = await Promise.all(
    FACETS[type].map(async (f) => {
      const rows = await Product.aggregate([
        { $match: { active: true, type, [f]: { $nin: ['', null] } } },
        { $group: { _id: `$${f}`, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]);
      return [f, rows.map((r) => ({ value: r._id, count: r.count }))];
    })
  );
  res.json(Object.fromEntries(entries));
});

// Refreshes prices and stock for the items in a shopper's bag
router.post('/by-ids', async (req, res) => {
  const { ids } = z.object({ ids: z.array(objectId).max(60) }).parse(req.body);
  res.json({ items: await Product.find({ _id: { $in: ids }, active: true }).lean() });
});

router.get('/:slug', async (req, res) => {
  const product = await Product.findOne({ slug: String(req.params.slug), active: true }).lean();
  if (!product) throw new HttpError(404, 'Product not found');
  const related = await Product.find({
    _id: { $ne: product._id }, active: true, stock: { $gt: 0 },
    $or: [{ stone: product.stone || '-' }, { type: product.type, ...(product.category && { category: product.category }) }],
  }).limit(4).lean();
  res.json({ product, related });
});

export default router;

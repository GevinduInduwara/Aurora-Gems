import { Router } from 'express';
import { z } from 'zod';
import { paymentMethods } from '../config.js';
import { HttpError } from '../middleware/error.js';
import { formLimit, lookupLimit } from '../middleware/limits.js';
import { Order } from '../models/Order.js';
import { sendOrderPlaced } from '../services/mail.js';
import { placeOrder } from '../services/orders.js';
import { buildCheckout } from '../services/payhere.js';
import { address, contact, email, objectId, text } from '../validation.js';

const router = Router();

const orderSchema = z.object({
  items: z.array(z.object({ productId: objectId, quantity: z.number().int().min(1).max(20), size: z.string().max(20).default('') })).min(1, 'Your bag is empty').max(30),
  customer: contact,
  address,
  note: text(500).default(''),
  paymentMethod: z.enum(['card', 'bank', 'cod']),
  expectedTotal: z.number().int(),
});

router.post('/', formLimit, async (req, res) => {
  const data = orderSchema.parse(req.body);
  if (!paymentMethods().includes(data.paymentMethod)) throw new HttpError(400, 'That payment method is not available.');
  const order = await placeOrder(data, req.user);
  if (req.user && !req.user.address?.line1) {
    req.user.set({ address: data.address, phone: req.user.phone || data.customer.phone });
    await req.user.save();
  }
  sendOrderPlaced(order);
  res.status(201).json({ order, payment: order.paymentMethod === 'card' ? buildCheckout(order) : null });
});

// Works for guests: the order number and the email must both match.
async function findOwn(req) {
  const data = z.object({ number: z.string().trim().toUpperCase().max(20), email: email.optional() }).parse(req.body);
  const owner = [...(data.email ? [{ 'customer.email': data.email }] : []), ...(req.user ? [{ user: req.user._id }] : [])];
  const order = owner.length ? await Order.findOne({ number: data.number, $or: owner }) : null;
  if (!order) throw new HttpError(404, 'We could not find an order with that number and email.');
  return order;
}

router.post('/lookup', lookupLimit, async (req, res) => {
  res.json({ order: await findOwn(req) });
});

router.post('/pay', lookupLimit, async (req, res) => {
  const order = await findOwn(req);
  if (order.paymentMethod !== 'card' || order.paymentStatus !== 'unpaid' || order.status !== 'pending' || !paymentMethods().includes('card')) {
    throw new HttpError(409, 'This order can no longer be paid online.');
  }
  res.json({ payment: buildCheckout(order) });
});

export default router;

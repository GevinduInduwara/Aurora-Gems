import crypto from 'node:crypto';
import { config } from '../config.js';
import { HttpError } from '../middleware/error.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';

// Card orders hold their stock this long while waiting for payment.
export const CARD_HOLD_MINUTES = 60;

// No 0/O/1/I, so numbers are easy to read out over the phone.
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const newNumber = () => 'AUR-' + Array.from(crypto.randomBytes(8), (b) => ALPHABET[b % 32]).join('');

export const shippingFor = (subtotal) => (subtotal >= config.freeShippingOver ? 0 : config.shippingFee);

const restock = (items) =>
  Promise.all(items.map((i) => Product.updateOne({ _id: i.product }, { $inc: { stock: i.quantity } })));

export async function placeOrder({ items, customer, address, note, paymentMethod, expectedTotal }, user) {
  const products = await Product.find({ _id: { $in: items.map((i) => i.productId) }, active: true }).lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));

  // Prices always come from the database, never from the browser.
  const lines = items.map(({ productId, quantity, size }) => {
    const p = byId.get(productId);
    if (!p) throw new HttpError(409, 'An item in your bag is no longer available. Please remove it and try again.', { productId });
    if (p.sizes.length && !p.sizes.includes(size)) throw new HttpError(400, `Please choose a size for ${p.name}.`, { productId });
    return { product: p._id, name: p.name, slug: p.slug, sku: p.sku, image: p.images[0] || '', size: p.sizes.length ? size : '', price: p.price, quantity };
  });
  const subtotal = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);
  const shipping = shippingFor(subtotal);
  const total = subtotal + shipping;
  if (expectedTotal !== total) {
    throw new HttpError(409, 'Prices have changed since you opened your bag. Please review the new total and try again.', { code: 'TOTAL_CHANGED' });
  }

  // Each update only succeeds if enough stock is left, so a one-off gem cannot be sold twice.
  const reserved = [];
  try {
    for (const line of lines) {
      const ok = await Product.updateOne(
        { _id: line.product, active: true, stock: { $gte: line.quantity } },
        { $inc: { stock: -line.quantity } }
      );
      if (!ok.modifiedCount) throw new HttpError(409, `${line.name} is sold out or has fewer left than you asked for.`, { productId: String(line.product) });
      reserved.push(line);
    }
    return await Order.create({
      number: newNumber(), user: user?._id ?? null, customer, address, note, items: lines,
      currency: config.currency, subtotal, shipping, total, paymentMethod,
      history: [{ text: 'Order placed' }],
    });
  } catch (err) {
    await restock(reserved);
    throw err;
  }
}

// Returns the cancelled order, or null if it was no longer cancellable.
// The status check and change are one atomic step, so stock is only returned once.
export async function cancelOrder(id, reason, extraFilter = {}) {
  const order = await Order.findOneAndUpdate(
    { _id: id, status: { $in: ['pending', 'confirmed', 'processing'] }, ...extraFilter },
    { $set: { status: 'cancelled' }, $push: { history: { at: new Date(), text: reason } } },
    { returnDocument: 'after' }
  );
  if (order) await restock(order.items);
  return order;
}

export async function markPaid(id, reference, text) {
  return Order.findOneAndUpdate(
    { _id: id, paymentStatus: 'unpaid' },
    { $set: { paymentStatus: 'paid', paidAt: new Date(), paymentRef: reference }, $push: { history: { at: new Date(), text } } },
    { returnDocument: 'after' }
  );
}

export async function expireUnpaidCardOrders() {
  const cutoff = new Date(Date.now() - CARD_HOLD_MINUTES * 60_000);
  const filter = { paymentMethod: 'card', paymentStatus: 'unpaid', status: 'pending', createdAt: { $lt: cutoff } };
  const stale = await Order.find(filter).select('_id').lean();
  for (const { _id } of stale) await cancelOrder(_id, 'Cancelled: payment was not completed in time', filter);
  return stale.length;
}

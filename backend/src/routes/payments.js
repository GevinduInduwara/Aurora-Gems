import express, { Router } from 'express';
import { Order } from '../models/Order.js';
import { sendMail, sendOrderUpdate } from '../services/mail.js';
import { markPaid } from '../services/orders.js';
import { isValidNotification, matchesOrder } from '../services/payhere.js';
import { config } from '../config.js';

const router = Router();

// PayHere calls this from its servers. It is the only thing that marks a card order as paid.
router.post('/payhere/notify', express.urlencoded({ extended: false, limit: '20kb' }), async (req, res) => {
  const body = req.body ?? {};
  if (!isValidNotification(body)) return res.status(400).send('Invalid signature');
  const order = await Order.findOne({ number: String(body.order_id) });
  if (!order || !matchesOrder(body, order)) return res.status(400).send('Order mismatch');

  const reference = String(body.payment_id || '');
  if (body.status_code === '2') {
    const paid = await markPaid(order._id, reference, `Card payment received (PayHere ${reference})`);
    if (paid) {
      const confirmed = await Order.findOneAndUpdate({ _id: paid._id, status: 'pending' }, { $set: { status: 'confirmed' } }, { returnDocument: 'after' });
      if (confirmed) sendOrderUpdate(confirmed, 'Payment received');
      if (paid.status === 'cancelled') {
        // Stock was already released, so a person has to decide between refund and re-order.
        const text = 'Payment arrived after this order was cancelled. Refund it or arrange a replacement.';
        await Order.updateOne({ _id: paid._id }, { $push: { history: { at: new Date(), text } } });
        sendMail(config.store.email, `Action needed: ${paid.number}`, text);
      }
    }
  } else if (body.status_code === '-3') {
    await Order.updateOne({ _id: order._id, paymentStatus: 'paid' }, { $push: { history: { at: new Date(), text: `Chargeback reported by PayHere (${reference})` } } });
  }
  res.send('OK');
});

export default router;

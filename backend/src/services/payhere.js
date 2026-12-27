// PayHere Checkout API: https://support.payhere.lk/api-&-mobile-sdk/checkout-api
import crypto from 'node:crypto';
import { config } from '../config.js';

const md5 = (value) => crypto.createHash('md5').update(value).digest('hex').toUpperCase();
const amountOf = (cents) => (cents / 100).toFixed(2);

export function buildCheckout(order) {
  const { merchantId, secret, sandbox } = config.payhere;
  const amount = amountOf(order.total);
  const [firstName, ...rest] = order.customer.name.split(' ');
  return {
    action: `https://${sandbox ? 'sandbox' : 'www'}.payhere.lk/pay/checkout`,
    fields: {
      merchant_id: merchantId,
      return_url: `${config.clientUrl}/order/${order.number}?payment=returned`,
      cancel_url: `${config.clientUrl}/order/${order.number}?payment=cancelled`,
      notify_url: `${config.apiUrl}/api/payments/payhere/notify`,
      order_id: order.number,
      items: `Order ${order.number}`,
      currency: order.currency,
      amount,
      first_name: firstName,
      last_name: rest.join(' ') || firstName,
      email: order.customer.email,
      phone: order.customer.phone,
      address: [order.address.line1, order.address.line2].filter(Boolean).join(', '),
      city: order.address.city,
      country: order.address.country,
      hash: md5(merchantId + order.number + amount + order.currency + md5(secret)),
    },
  };
}

export function isValidNotification(body) {
  const { merchantId, secret } = config.payhere;
  if (!merchantId || !secret) return false;
  const s = (key) => String(body[key] ?? '');
  const expected = md5(s('merchant_id') + s('order_id') + s('payhere_amount') + s('payhere_currency') + s('status_code') + md5(secret));
  const given = s('md5sig').toUpperCase();
  return (
    s('merchant_id') === merchantId &&
    given.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected))
  );
}

export const matchesOrder = (body, order) =>
  String(body.payhere_amount) === amountOf(order.total) && body.payhere_currency === order.currency;

import nodemailer from 'nodemailer';
import { config } from '../config.js';

const { smtp, store } = config;
const transport = smtp.host
  ? nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.port === 465,
      auth: smtp.user ? { user: smtp.user, pass: smtp.pass } : undefined,
    })
  : null;

// Email problems are logged and never break the request that triggered them.
export async function sendMail(to, subject, text) {
  if (!to) return;
  if (!transport) {
    if (process.env.NODE_ENV !== 'test') console.log(`\n[email not sent: SMTP not configured]\nTo: ${to}\nSubject: ${subject}\n\n${text}\n`);
    return;
  }
  try {
    await transport.sendMail({ from: { name: store.name, address: smtp.from }, to, subject, text });
  } catch (err) {
    console.error(`Email to customer failed (${subject}):`, err.message);
  }
}

export const formatMoney = (cents, currency = config.currency) =>
  `${currency} ${(cents / 100).toLocaleString('en-LK', { minimumFractionDigits: 2 })}`;

export function sendOrderPlaced(order) {
  const lines = order.items.map((i) => `- ${i.name}${i.size ? ` (size ${i.size})` : ''} x ${i.quantity}: ${formatMoney(i.price * i.quantity, order.currency)}`);
  const pay = {
    card: 'You chose to pay by card. Your order is confirmed once the payment goes through.',
    bank: `Please transfer the total and use ${order.number} as the reference:\n${config.bankDetails}`,
    cod: 'You will pay in cash when your order is delivered.',
  }[order.paymentMethod];
  const text = `Hello ${order.customer.name},\n\nThank you for your order ${order.number}.\n\n${lines.join('\n')}\n\nDelivery: ${formatMoney(order.shipping, order.currency)}\nTotal: ${formatMoney(order.total, order.currency)}\n\n${pay}\n\nFollow your order: ${config.clientUrl}/order/${order.number}\n\n${store.name}`;
  return Promise.all([
    sendMail(order.customer.email, `Your order ${order.number}`, text),
    sendMail(store.email, `New order ${order.number} (${formatMoney(order.total, order.currency)})`, `${order.customer.name}, ${order.customer.phone}\n\n${lines.join('\n')}\n\n${config.clientUrl}/admin/orders/${order._id}`),
  ]);
}

export function sendOrderUpdate(order, message) {
  return sendMail(order.customer.email, `Order ${order.number}: ${message}`, `Hello ${order.customer.name},\n\nUpdate on your order ${order.number}: ${message}\n${order.trackingNumber ? `Tracking number: ${order.trackingNumber}\n` : ''}\n${config.clientUrl}/order/${order.number}\n\n${store.name}`);
}

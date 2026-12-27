let currency = 'LKR';
export const setCurrency = (c) => (currency = c);

export const money = (cents) =>
  new Intl.NumberFormat('en-LK', {
    style: 'currency', currency, currencyDisplay: 'code',
    minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2,
  }).format(cents / 100).replace(/\u00a0/g, ' ');

export const date = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const dateTime = (d) => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const cap = (s = '') => s.charAt(0).toUpperCase() + s.slice(1);
export const PAYMENT_NAMES = { card: 'Card', bank: 'Bank transfer', cod: 'Cash on delivery' };
export const CATEGORIES = ['rings', 'necklaces', 'pendants', 'earrings', 'bracelets'];
export const CUTS = ['round', 'oval', 'cushion', 'emerald', 'pear', 'princess', 'marquise', 'heart', 'cabochon'];

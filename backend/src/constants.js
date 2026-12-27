export const JEWELLERY_CATEGORIES = ['rings', 'necklaces', 'pendants', 'earrings', 'bracelets'];
export const GEM_CUTS = ['round', 'oval', 'cushion', 'emerald', 'pear', 'princess', 'marquise', 'heart', 'cabochon'];
export const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
export const PAYMENT_STATUSES = ['unpaid', 'paid', 'refunded'];
export const NEXT_STATUS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

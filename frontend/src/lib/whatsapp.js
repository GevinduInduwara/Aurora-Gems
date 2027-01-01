import { money } from './format.js';

export function cleanWhatsAppPhone(phone = '') {
  return String(phone || import.meta.env.VITE_WHATSAPP_NUMBER || '').replace(/[^\d]/g, '');
}

export function whatsappUrl(product, { phone, size, storeName = 'Aurora Jewelleries' } = {}) {
  const digits = cleanWhatsAppPhone(phone);
  const lines = [`Hello ${storeName}, I would like to inquire about:`];
  if (product) {
    lines.push(`• ${product.name}`);
    if (product.sku) lines.push(`• SKU: ${product.sku}`);
    if (typeof product.price === 'number') lines.push(`• Price: ${money(product.price)}`);
    if (size) lines.push(`• Size: ${size}`);
    const details = [product.stone, product.carat && `${product.carat} ct`, product.metal].filter(Boolean);
    if (details.length) lines.push(`• Details: ${details.join(', ')}`);
    if (typeof window !== 'undefined' && product.slug) {
      lines.push(`• Link: ${window.location.origin}/product/${product.slug}`);
    }
  }
  const text = encodeURIComponent(lines.join('\n'));
  return digits ? `https://wa.me/${digits}?text=${text}` : `https://wa.me/?text=${text}`;
}

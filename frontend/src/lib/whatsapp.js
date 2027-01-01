import { money } from './format.js';

export const DEFAULT_WHATSAPP_NUMBER = '94701667275';

export function cleanWhatsAppPhone(phone = '') {
  const raw = String(phone || import.meta.env.VITE_WHATSAPP_NUMBER || DEFAULT_WHATSAPP_NUMBER).replace(/[^\d]/g, '');
  if (!raw) return DEFAULT_WHATSAPP_NUMBER;
  // Convert 10-digit local Sri Lankan numbers (e.g. 0701667275) to international format (94701667275)
  if (raw.length === 10 && raw.startsWith('0')) return `94${raw.slice(1)}`;
  return raw;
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
  return `https://wa.me/${digits}?text=${text}`;
}

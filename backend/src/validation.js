import { z } from 'zod';

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const text = (max) => z.string().trim().max(max, `Keep this under ${max} characters`);
const required = (label, max = 120) => text(max).min(1, `${label} is required`);
export const email = z.string().trim().toLowerCase().max(200).pipe(z.email('Enter a valid email address'));
export const phone = text(25).regex(/^\+?[\d\s()-]{7,}$/, 'Enter a valid phone number');
// bcrypt ignores everything after 72 bytes
export const password = z.string().min(8, 'Use at least 8 characters').refine((v) => Buffer.byteLength(v) <= 72, 'Use a shorter password');

export const address = z.object({
  line1: required('Address', 200),
  line2: text(200).default(''),
  city: required('City'),
  postalCode: text(20).default(''),
  country: required('Country', 60),
});
export const contact = z.object({ name: required('Name'), email, phone });
export { required, text };

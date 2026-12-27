import mongoose from 'mongoose';
import { pathToFileURL } from 'node:url';
import { config } from './config.js';
import { User } from './models/User.js';
import { email, password } from './validation.js';

// Creates the admin, or promotes an existing account. Never changes an existing password.
export async function ensureAdmin() {
  const address = email.parse(process.env.ADMIN_EMAIL ?? '');
  const existing = await User.findOne({ email: address });
  if (existing) {
    if (existing.role !== 'admin') await User.updateOne({ _id: existing._id }, { role: 'admin' });
    return console.log(`Admin ready: ${address} (existing account, password unchanged)`);
  }
  const passwordHash = await User.hashPassword(password.parse(process.env.ADMIN_PASSWORD ?? ''));
  await User.create({ name: 'Shop admin', email: address, passwordHash, role: 'admin' });
  console.log(`Admin created: ${address} (password is ADMIN_PASSWORD in backend/.env)`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await mongoose.connect(config.mongoUri);
  await ensureAdmin();
  await mongoose.disconnect();
}

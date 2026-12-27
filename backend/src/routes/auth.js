import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { endSession, requireUser, startSession } from '../middleware/auth.js';
import { HttpError } from '../middleware/error.js';
import { authLimit } from '../middleware/limits.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { User } from '../models/User.js';
import { sendMail } from '../services/mail.js';
import { address, email, objectId, password, phone, required } from '../validation.js';

const router = Router();
const sha256 = (v) => crypto.createHash('sha256').update(v).digest('hex');
// Compared against when the account does not exist, so timing does not reveal it.
const dummyHash = await User.hashPassword(crypto.randomUUID());

router.get('/me', (req, res) => res.json({ user: req.user?.toPublic() ?? null }));

router.post('/register', authLimit, async (req, res) => {
  const data = z.object({ name: required('Name'), email, password }).parse(req.body);
  const user = await User.create({ name: data.name, email: data.email, passwordHash: await User.hashPassword(data.password) });
  startSession(res, user);
  res.status(201).json({ user: user.toPublic() });
});

router.post('/login', authLimit, async (req, res) => {
  const data = z.object({ email, password: z.string().min(1, 'Password is required').max(200) }).parse(req.body);
  const user = await User.findOne({ email: data.email }).select('+passwordHash');
  const ok = await (user ?? new User({ passwordHash: dummyHash })).checkPassword(data.password);
  if (!user || !ok) throw new HttpError(401, 'Email or password is incorrect.');
  startSession(res, user);
  res.json({ user: user.toPublic() });
});

router.post('/logout', (req, res) => {
  endSession(res);
  res.json({ ok: true });
});

router.patch('/me', requireUser, async (req, res) => {
  const data = z.object({ name: required('Name'), phone: phone.or(z.literal('')), address: address.optional() }).parse(req.body);
  req.user.set(data);
  await req.user.save();
  res.json({ user: req.user.toPublic() });
});

router.post('/change-password', authLimit, requireUser, async (req, res) => {
  const data = z.object({ currentPassword: z.string().max(200), newPassword: password }).parse(req.body);
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!(await user.checkPassword(data.currentPassword))) {
    throw new HttpError(400, 'Your current password is incorrect.', { fields: { currentPassword: 'Incorrect password' } });
  }
  user.passwordHash = await User.hashPassword(data.newPassword);
  user.tokenVersion += 1;
  await user.save();
  startSession(res, user);
  res.json({ ok: true });
});

router.post('/forgot-password', authLimit, async (req, res) => {
  const data = z.object({ email }).parse(req.body);
  const user = await User.findOne({ email: data.email });
  if (user) {
    const token = crypto.randomBytes(32).toString('hex');
    user.resetTokenHash = sha256(token);
    user.resetTokenExpires = new Date(Date.now() + 60 * 60_000);
    await user.save();
    sendMail(user.email, 'Reset your password', `Hello ${user.name},\n\nChoose a new password with this link. It works for one hour:\n${config.clientUrl}/reset-password?token=${token}\n\nIf you did not ask for this, you can ignore this email.`);
  }
  res.json({ message: 'If that email has an account, a reset link is on its way.' });
});

router.post('/reset-password', authLimit, async (req, res) => {
  const data = z.object({ token: z.string().length(64), password }).parse(req.body);
  const user = await User.findOneAndUpdate(
    { resetTokenHash: sha256(data.token), resetTokenExpires: { $gt: new Date() } },
    { $set: { passwordHash: await User.hashPassword(data.password) }, $unset: { resetTokenHash: 1, resetTokenExpires: 1 }, $inc: { tokenVersion: 1 } },
    { returnDocument: 'after' }
  );
  if (!user) throw new HttpError(400, 'This reset link has expired or was already used. Please request a new one.');
  startSession(res, user);
  res.json({ user: user.toPublic() });
});

router.get('/wishlist', requireUser, async (req, res) => {
  res.json({ items: await Product.find({ _id: { $in: req.user.wishlist }, active: true }).lean() });
});
router.put('/wishlist/:id', requireUser, async (req, res) => {
  const id = objectId.parse(req.params.id);
  if (!(await Product.exists({ _id: id, active: true }))) throw new HttpError(404, 'Product not found');
  const user = await User.findByIdAndUpdate(req.user._id, { $addToSet: { wishlist: id } }, { returnDocument: 'after' });
  res.json({ user: user.toPublic() });
});
router.delete('/wishlist/:id', requireUser, async (req, res) => {
  const user = await User.findByIdAndUpdate(req.user._id, { $pull: { wishlist: objectId.parse(req.params.id) } }, { returnDocument: 'after' });
  res.json({ user: user.toPublic() });
});

router.get('/orders', requireUser, async (req, res) => {
  res.json({ items: await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(100).lean() });
});

export default router;

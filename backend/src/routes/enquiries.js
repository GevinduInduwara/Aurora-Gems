import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { formLimit } from '../middleware/limits.js';
import { Enquiry } from '../models/Enquiry.js';
import { Product } from '../models/Product.js';
import { sendMail } from '../services/mail.js';
import { email, objectId, phone, required } from '../validation.js';

const router = Router();

router.post('/', formLimit, async (req, res) => {
  const data = z.object({
    name: required('Name'), email, phone: phone.or(z.literal('')).default(''),
    message: required('Message', 2000), product: objectId.nullish(),
  }).parse(req.body);
  const product = data.product ? await Product.findById(data.product).select('name sku').lean() : null;
  await Enquiry.create({ ...data, product: product?._id ?? null });
  sendMail(config.store.email, `New enquiry${product ? `: ${product.name}` : ''}`, `${data.name}\n${data.email}\n${data.phone}\n\n${data.message}`);
  res.status(201).json({ ok: true });
});

export default router;

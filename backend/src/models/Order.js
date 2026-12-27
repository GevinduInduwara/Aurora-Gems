import mongoose from 'mongoose';
import { ORDER_STATUSES, PAYMENT_STATUSES } from '../constants.js';

const schema = new mongoose.Schema(
  {
    number: { type: String, required: true, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    customer: { name: String, email: { type: String, lowercase: true, index: true }, phone: String },
    address: { line1: String, line2: String, city: String, postalCode: String, country: String },
    // A copy of each product as sold, so later edits never change past orders.
    items: [
      {
        _id: false,
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
        name: String,
        slug: String,
        sku: String,
        image: String,
        size: String,
        price: Number,
        quantity: Number,
      },
    ],
    note: { type: String, default: '' },
    currency: String,
    subtotal: Number,
    shipping: Number,
    total: Number,
    paymentMethod: { type: String, enum: ['card', 'bank', 'cod'], required: true },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'unpaid' },
    paymentRef: { type: String, default: '' },
    paidAt: Date,
    status: { type: String, enum: ORDER_STATUSES, default: 'pending', index: true },
    trackingNumber: { type: String, default: '' },
    history: [{ _id: false, at: { type: Date, default: Date.now }, text: String }],
  },
  { timestamps: true }
);
schema.index({ createdAt: -1 });

export const Order = mongoose.model('Order', schema);

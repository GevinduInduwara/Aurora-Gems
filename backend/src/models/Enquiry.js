import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    name: String,
    email: String,
    phone: { type: String, default: '' },
    message: String,
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', default: null },
    handled: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Enquiry = mongoose.model('Enquiry', schema);

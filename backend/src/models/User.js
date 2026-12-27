import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, default: '' },
    address: {
      line1: { type: String, default: '' },
      line2: { type: String, default: '' },
      city: { type: String, default: '' },
      postalCode: { type: String, default: '' },
      country: { type: String, default: 'Sri Lanka' },
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
    wishlist: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
    // Raised on password change, which signs out every existing session.
    tokenVersion: { type: Number, default: 0 },
    resetTokenHash: { type: String, select: false },
    resetTokenExpires: { type: Date, select: false },
  },
  { timestamps: true }
);

schema.statics.hashPassword = (password) => bcrypt.hash(password, 12);
schema.methods.checkPassword = function (password) {
  return bcrypt.compare(password, this.passwordHash);
};
schema.methods.toPublic = function () {
  const { _id, name, email, phone, address, role, wishlist } = this;
  return { id: _id, name, email, phone, address, role, wishlist };
};

export const User = mongoose.model('User', schema);

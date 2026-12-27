import mongoose from 'mongoose';
import { GEM_CUTS, JEWELLERY_CATEGORIES } from '../constants.js';

const schema = new mongoose.Schema(
  {
    type: { type: String, enum: ['jewellery', 'gem'], required: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: { type: String, default: '' },
    price: { type: Number, required: true, min: 0 }, // cents
    compareAtPrice: { type: Number, default: null }, // cents
    stock: { type: Number, required: true, min: 0, default: 1 },
    images: [String], // "/uploads/..." paths
    featured: { type: Boolean, default: false },
    active: { type: Boolean, default: true },

    // Shared: the stone itself, or the main stone set in a piece of jewellery
    stone: { type: String, default: '', trim: true }, // Blue sapphire, Ruby...
    stoneColor: { type: String, default: '' }, // hex, used for the illustration
    cut: { type: String, enum: ['', ...GEM_CUTS], default: '' },
    carat: { type: Number, default: null, min: 0 },

    // Jewellery only
    category: { type: String, enum: ['', ...JEWELLERY_CATEGORIES], default: '' },
    metal: { type: String, default: '', trim: true }, // 18K yellow gold...
    weightGrams: { type: Number, default: null, min: 0 },
    sizes: [String],

    // Loose gems only
    color: { type: String, default: '', trim: true },
    clarity: { type: String, default: '', trim: true },
    origin: { type: String, default: '', trim: true },
    treatment: { type: String, default: '', trim: true },
    dimensions: { type: String, default: '', trim: true },
    certificateLab: { type: String, default: '', trim: true },
    certificateNumber: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

schema.index({ active: 1, type: 1, category: 1, createdAt: -1 });
schema.index({ active: 1, price: 1 });

export const Product = mongoose.model('Product', schema);

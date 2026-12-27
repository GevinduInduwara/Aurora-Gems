// Sample catalogue so the shop has something to show. Safe to run again: existing products are left alone.
import mongoose from 'mongoose';
import { config } from './config.js';
import { ensureAdmin } from './createAdmin.js';
import { Product } from './models/Product.js';
import { slugify } from './routes/admin.js';

const C = { blue: '#1f49b8', royal: '#16308f', pink: '#e0669a', yellow: '#efb928', padparadscha: '#f58a6c', ruby: '#c3133d', emerald: '#0f8a5b', spinel: '#d83a66', alex: '#2f7f78', garnet: '#8c1f33', moon: '#c9d8ec', tsav: '#2f9a4a', aqua: '#7cc9da', amethyst: '#7d4bb0', diamond: '#dfe8f0', topaz: '#4aa3d8', white: '#eceff3' };

// name, variety, colour, hex, cut, carat, clarity, origin, treatment, dimensions, rupees, featured
const gems = [
  ['Cornflower blue sapphire', 'Blue sapphire', 'Cornflower blue', C.blue, 'cushion', 3.12, 'Eye clean', 'Sri Lanka', 'Unheated', '8.4 x 7.9 x 5.2 mm', 1850000, true],
  ['Royal blue sapphire', 'Blue sapphire', 'Royal blue', C.royal, 'oval', 2.05, 'Eye clean', 'Sri Lanka', 'Heated', '8.1 x 6.3 x 4.4 mm', 780000],
  ['Padparadscha sapphire', 'Padparadscha sapphire', 'Pinkish orange', C.padparadscha, 'oval', 1.58, 'Eye clean', 'Sri Lanka', 'Unheated', '7.3 x 6.0 x 4.1 mm', 2400000, true],
  ['Pink sapphire', 'Pink sapphire', 'Vivid pink', C.pink, 'pear', 1.34, 'Slightly included', 'Sri Lanka', 'Heated', '8.0 x 5.6 x 3.6 mm', 320000],
  ['Yellow sapphire', 'Yellow sapphire', 'Golden yellow', C.yellow, 'emerald', 4.21, 'Eye clean', 'Sri Lanka', 'Heated', '9.6 x 7.5 x 5.6 mm', 690000, true],
  ['Pigeon blood ruby', 'Ruby', 'Deep red', C.ruby, 'oval', 1.12, 'Slightly included', 'Mozambique', 'Unheated', '6.8 x 5.4 x 3.5 mm', 1450000],
  ['Raspberry spinel', 'Spinel', 'Raspberry pink', C.spinel, 'round', 1.76, 'Eye clean', 'Sri Lanka', 'Untreated', '7.2 x 7.2 x 4.8 mm', 295000],
  ['Colour change alexandrite', 'Alexandrite', 'Green to purple red', C.alex, 'cushion', 0.94, 'Slightly included', 'Sri Lanka', 'Untreated', '5.8 x 5.5 x 3.6 mm', 980000],
  ['Blue sheen moonstone', 'Moonstone', 'Colourless, blue sheen', C.moon, 'cabochon', 6.4, 'Translucent', 'Sri Lanka', 'Untreated', '12.1 x 10.0 x 6.2 mm', 48000],
  ['Tsavorite garnet', 'Garnet', 'Vivid green', C.tsav, 'round', 1.21, 'Eye clean', 'Kenya', 'Untreated', '6.4 x 6.4 x 4.2 mm', 365000],
  ['Rhodolite garnet heart', 'Garnet', 'Purplish red', C.garnet, 'heart', 2.88, 'Eye clean', 'Sri Lanka', 'Untreated', '8.5 x 8.8 x 5.0 mm', 72000],
  ['Aquamarine', 'Aquamarine', 'Light sea blue', C.aqua, 'emerald', 3.67, 'Eye clean', 'Brazil', 'Heated', '10.2 x 8.0 x 5.7 mm', 158000],
];

// name, category, metal, stone, hex, cut, carat, grams, rupees, stock, sizes?, featured
const RINGS = ['10', '12', '14', '16', '18'];
const jewellery = [
  ['Halo sapphire ring', 'rings', '18K white gold', 'Blue sapphire', C.blue, 'oval', 1.5, 4.2, 485000, 3, true],
  ['Solitaire ruby ring', 'rings', '18K yellow gold', 'Ruby', C.ruby, 'cushion', 0.9, 3.6, 398000, 2],
  ['Padparadscha promise ring', 'rings', '18K rose gold', 'Padparadscha sapphire', C.padparadscha, 'round', 0.7, 3.1, 720000, 1, true],
  ['Emerald cut statement ring', 'rings', '18K yellow gold', 'Emerald', C.emerald, 'emerald', 1.8, 5.4, 865000, 2],
  ['Sapphire station necklace', 'necklaces', '18K yellow gold', 'Blue sapphire', C.blue, 'round', 2.4, 8.9, 640000, 2, true],
  ['Moonstone collar', 'necklaces', 'Sterling silver', 'Moonstone', C.moon, 'cabochon', 9.0, 18.2, 96000, 4],
  ['Pear drop pendant', 'pendants', '18K white gold', 'Pink sapphire', C.pink, 'pear', 1.2, 2.8, 268000, 5],
  ['Yellow sapphire pendant', 'pendants', '22K yellow gold', 'Yellow sapphire', C.yellow, 'cushion', 2.1, 4.6, 412000, 3],
  ['Garnet heart pendant', 'pendants', '18K rose gold', 'Garnet', C.garnet, 'heart', 1.6, 2.9, 145000, 6],
  ['Emerald drop earrings', 'earrings', '18K yellow gold', 'Emerald', C.emerald, 'pear', 2.0, 5.1, 535000, 2, true],
  ['Amethyst studs', 'earrings', 'Sterling silver', 'Amethyst', C.amethyst, 'round', 1.8, 3.0, 38000, 10],
  ['Blue topaz drops', 'earrings', '18K white gold', 'Topaz', C.topaz, 'emerald', 3.4, 4.8, 178000, 4],
  ['Ruby line bracelet', 'bracelets', '18K yellow gold', 'Ruby', C.ruby, 'round', 4.5, 12.6, 1120000, 1],
  ['White sapphire tennis bracelet', 'bracelets', '18K white gold', 'White sapphire', C.white, 'round', 6.0, 13.4, 890000, 2, true],
];

const docs = [
  ...gems.map(([name, stone, color, stoneColor, cut, carat, clarity, origin, treatment, dimensions, rupees, featured = false], i) => ({
    type: 'gem', name: `${name}, ${carat} ct`, sku: `SAMPLE-G${String(i + 1).padStart(2, '0')}`, stone, color, stoneColor, cut, carat, clarity, origin, treatment, dimensions,
    price: rupees * 100, stock: 1, featured,
    description: `Sample listing. A ${carat} carat ${stone.toLowerCase()} in ${color.toLowerCase()}, ${cut === 'cabochon' ? 'polished as a cabochon' : `${cut} cut`}. Replace this text with the real details of the stone.`,
  })),
  ...jewellery.map(([name, category, metal, stone, stoneColor, cut, carat, weightGrams, rupees, stock, featured = false], i) => ({
    type: 'jewellery', name, sku: `SAMPLE-J${String(i + 1).padStart(2, '0')}`, category, metal, stone, stoneColor, cut, carat, weightGrams, stock, featured,
    price: rupees * 100, sizes: category === 'rings' ? RINGS : [],
    description: `Sample listing. ${metal} set with ${carat} carats of ${stone.toLowerCase()}. Replace this text with the real details of the piece.`,
  })),
].map((d) => ({ ...d, slug: slugify(d.name) }));

await mongoose.connect(config.mongoUri);
await Product.init();
const result = await Product.bulkWrite(docs.map((d) => ({ updateOne: { filter: { sku: d.sku }, update: { $setOnInsert: d }, upsert: true } })));
console.log(`Sample products added: ${result.upsertedCount}, already there: ${result.matchedCount}`);
await ensureAdmin();
await mongoose.disconnect();

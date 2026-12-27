import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ProductImage } from '../../components/Picture.jsx';
import { Alert, Field, useTitle } from '../../components/ui.jsx';
import { api } from '../../lib/api.js';
import { cap, CATEGORIES, CUTS } from '../../lib/format.js';
import { useStore } from '../../lib/store.jsx';

const BLANK = {
  type: 'jewellery', name: '', sku: '', description: '', price: '', compareAtPrice: '', stock: 1, images: [], featured: false, active: true,
  stone: '', stoneColor: '#1f49b8', cut: '', carat: '', category: '', metal: '', weightGrams: '', sizes: '', color: '', clarity: '', origin: '', treatment: '', dimensions: '', certificateLab: '', certificateNumber: '',
};
const toForm = (p) => ({ ...BLANK, ...p, price: p.price / 100, compareAtPrice: p.compareAtPrice ? p.compareAtPrice / 100 : '', carat: p.carat ?? '', weightGrams: p.weightGrams ?? '', sizes: p.sizes.join(', '), stoneColor: p.stoneColor || BLANK.stoneColor });
const cents = (v) => Math.round(Number(v) * 100);
const orNull = (v) => (v === '' ? null : Number(v));

export default function ProductForm({ product }) {
  const { config, notify } = useStore();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [f, setF] = useState(() => (product ? toForm(product) : BLANK));
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState('');
  useTitle(product ? product.name : 'Add product');
  const gem = f.type === 'gem';
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const bind = (k, extra) => ({ value: f[k], onChange: (e) => set(k, e.target.value), error: error?.fields[k], ...extra });
  const refresh = () => { for (const k of ['admin', 'products', 'product', 'facets']) qc.invalidateQueries({ queryKey: [k], refetchType: 'none' }); };

  const run = async (name, fn) => {
    setBusy(name); setError(null);
    try { await fn(); } catch (e) { setError(e); window.scrollTo(0, 0); } finally { setBusy(''); }
  };
  const save = (e) => {
    e.preventDefault();
    run('save', async () => {
      const body = {
        ...f, price: cents(f.price), compareAtPrice: f.compareAtPrice === '' ? null : cents(f.compareAtPrice), stock: Number(f.stock),
        carat: orNull(f.carat), weightGrams: gem ? null : orNull(f.weightGrams), sizes: gem ? [] : [...new Set(f.sizes.split(',').map((s) => s.trim()).filter(Boolean))],
        ...(gem ? { category: '', metal: '' } : { color: '', clarity: '', origin: '', treatment: '', dimensions: '' }), ...(product && { stockWas: product.stock }),
      };
      await api(product ? `/admin/products/${product._id}` : '/admin/products', { method: product ? 'PUT' : 'POST', body });
      refresh(); notify('Product saved'); navigate('/admin/products');
    });
  };
  const upload = (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    if (!files.length) return;
    run('upload', async () => {
      const body = new FormData();
      files.forEach((x) => body.append('images', x));
      const { images } = await api('/admin/uploads', { method: 'POST', body });
      setF((p) => ({ ...p, images: [...p.images, ...images].slice(0, 8) }));
    });
  };
  const remove = () => window.confirm(`Delete ${product.name}? This cannot be undone. To take it off the shop for now, untick “Show in the shop” instead.`)
    && run('delete', async () => { await api(`/admin/products/${product._id}`, { method: 'DELETE' }); refresh(); notify('Product deleted'); navigate('/admin/products'); });

  return (
    <form className="stack form" onSubmit={save}>
      <p><Link to="/admin/products">All products</Link></p>
      <h1>{product ? product.name : 'Add product'}</h1>
      <Alert>{error?.message}</Alert>
      <section><h2>Basics</h2><div className="fields">
        <Field label="Type" as="select" {...bind('type')}><option value="jewellery">Jewellery</option><option value="gem">Loose gem</option></Field>
        <Field label="SKU" required maxLength={40} {...bind('sku')} hint="Your own stock code" />
        <Field label="Name" required maxLength={160} className="full" {...bind('name')} />
        <Field label="Description" as="textarea" rows="5" className="full" {...bind('description')} />
        <Field label={`Price (${config.currency})`} type="number" min="0.01" step="0.01" required {...bind('price')} />
        <Field label="Old price (optional)" type="number" min="0" step="0.01" {...bind('compareAtPrice')} hint="Shown crossed out" />
        <Field label="Stock" type="number" min="0" step="1" required {...bind('stock')} hint={gem ? 'Use 1 for a one-of-a-kind stone' : undefined} />
      </div></section>
      <section><h2>{gem ? 'The gem' : 'The piece'}</h2><div className="fields">
        {!gem && <><Field label="Category" as="select" required {...bind('category')}><option value="">Choose…</option>{CATEGORIES.map((c) => <option key={c} value={c}>{cap(c)}</option>)}</Field>
          <Field label="Metal" {...bind('metal')} placeholder="18K yellow gold" /><Field label="Weight (g)" type="number" min="0" step="0.01" {...bind('weightGrams')} /><Field label="Sizes" {...bind('sizes')} hint="Separate with commas. Leave empty if there are none." /></>}
        <Field label={gem ? 'Variety' : 'Main gemstone'} required={gem} {...bind('stone')} placeholder="Blue sapphire" /><Field label="Carats" type="number" min="0" step="0.001" {...bind('carat')} />
        <Field label="Cut" as="select" {...bind('cut')}><option value="">Not set</option>{CUTS.map((c) => <option key={c} value={c}>{cap(c)}</option>)}</Field>
        <Field label="Stone colour in the 3D picture" type="color" {...bind('stoneColor')} hint="Used only until you add photos" />
        {gem && <><Field label="Colour" {...bind('color')} /><Field label="Clarity" {...bind('clarity')} /><Field label="Origin" {...bind('origin')} /><Field label="Treatment" {...bind('treatment')} placeholder="Unheated, heated…" /><Field label="Dimensions" {...bind('dimensions')} placeholder="8.4 x 7.9 x 5.2 mm" /></>}
        <Field label="Certificate lab" {...bind('certificateLab')} /><Field label="Certificate number" {...bind('certificateNumber')} />
      </div></section>
      <section><h2>Photos</h2>
        <div className="photos">{f.images.length ? f.images.map((src, i) => <figure key={src}><img src={src} alt={`Photo ${i + 1}`} /><figcaption>{i > 0 ? <button type="button" className="link" onClick={() => set('images', [src, ...f.images.filter((x) => x !== src)])}>Make main</button> : 'Main'}<button type="button" className="link" onClick={() => set('images', f.images.filter((x) => x !== src))}>Remove</button></figcaption></figure>) : <figure><ProductImage product={{ ...f, sizes: [] }} /><figcaption>3D picture</figcaption></figure>}</div>
        <Field label={busy === 'upload' ? 'Uploading…' : 'Add photos'} type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={Boolean(busy) || f.images.length >= 8} onChange={upload} hint="JPG, PNG or WebP, up to 5 MB each, 8 in total" />
      </section>
      <section>
        <label className="check"><input type="checkbox" checked={f.active} onChange={(e) => set('active', e.target.checked)} />Show in the shop</label>
        <label className="check"><input type="checkbox" checked={f.featured} onChange={(e) => set('featured', e.target.checked)} />Show on the home page</label>
      </section>
      <div className="row"><button className="btn" disabled={Boolean(busy)}>{busy === 'save' ? 'Saving…' : 'Save product'}</button>{product && <button type="button" className="btn danger" disabled={Boolean(busy)} onClick={remove}>Delete</button>}</div>
    </form>
  );
}

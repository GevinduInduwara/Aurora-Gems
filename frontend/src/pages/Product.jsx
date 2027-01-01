import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Reveal } from '../components/Motion.jsx';
import { ProductImage, Viewer } from '../components/Picture.jsx';
import { Alert, Empty, Failed, Loading, Price, ProductGrid, useTitle, WishButton } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { flyToBag } from '../lib/fly.js';
import { cap, money } from '../lib/format.js';
import { useStore } from '../lib/store.jsx';

export default function Product() {
  const { slug } = useParams();
  const known = useLocation().state?.product; // from the card, so the page appears at once
  const { add, config } = useStore();
  const [shot, setShot] = useState(0);
  const [size, setSize] = useState('');
  const [error, setError] = useState('');
  const q = useQuery({ queryKey: ['product', slug], queryFn: () => api(`/products/${encodeURIComponent(slug)}`), placeholderData: known?.slug === slug ? { product: known, related: [] } : undefined });
  const p = q.data?.product;
  useTitle(p?.name);
  useEffect(() => { setShot(0); setSize(''); setError(''); }, [slug]);

  if (q.isPending) return <Loading />;
  if (q.error?.status === 404) return <Empty title="This piece is no longer listed"><Link className="btn" to="/">Back to the shop</Link></Empty>;
  if (q.error) return <Failed error={q.error} retry={q.refetch} />;

  const gem = p.type === 'gem';
  const facts = [
    ['Metal', p.metal], [gem ? 'Variety' : 'Gemstone', p.stone], ['Carat weight', p.carat && `${p.carat} ct`], ['Cut', cap(p.cut)], ['Colour', p.color], ['Clarity', p.clarity],
    ['Origin', p.origin], ['Treatment', p.treatment], ['Dimensions', p.dimensions], ['Weight', p.weightGrams && `${p.weightGrams} g`],
    ['Certificate', [p.certificateLab, p.certificateNumber].filter(Boolean).join(' ')], ['SKU', p.sku],
  ].filter(([, v]) => v);
  const buy = () => {
    if (p.sizes.length && !size) return setError('Please choose a size first.');
    setError('');
    add(p, size);
    flyToBag(document.querySelector('.product .art img'));
  };
  return (
    <div className="wrap">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link viewTransition to="/">Home</Link><span>/</span>
        <Link viewTransition to={gem ? '/gems' : '/jewellery'}>{gem ? 'Loose gems' : 'Jewellery'}</Link>
        {!gem && <><span>/</span><Link viewTransition to={`/jewellery?category=${p.category}`}>{cap(p.category)}</Link></>}
      </nav>
      <div className="product">
        <div className="shot">
          {p.images.length ? <ProductImage key={shot} product={p} index={shot} className="big" style={{ viewTransitionName: 'product-image' }} /> : <Viewer key={p._id} product={p} />}
          {!p.images.length && <p className="muted small" style={{ marginTop: '12px' }}>Interactive 3D render preview. Natural stone inclusions and lustre vary uniquely in person.</p>}
          {p.images.length > 1 && <div className="thumbs">{p.images.map((src, i) => <button key={src} aria-label={`Photo ${i + 1}`} aria-pressed={i === shot} onClick={() => setShot(i)}><img src={src} alt="" /></button>)}</div>}
        </div>
        <div className="info">
          <span className="eyebrow">{gem ? (p.origin || 'Natural Loose Gem') : cap(p.category || 'Fine Jewellery')}</span>
          <h1>{p.name}</h1>
          <Price product={p} />
          <p className={p.stock ? 'stock' : 'stock out'}>{!p.stock ? 'Sold out' : p.stock === 1 ? (gem ? 'One of a kind · Available now' : 'Only one left') : 'In stock · Ready to dispatch'}</p>
          {p.sizes.length > 0 && (
            <fieldset className="sizes"><legend>Select size</legend>{p.sizes.map((s) => <label key={s}><input type="radio" name="size" value={s} checked={size === s} onChange={() => { setSize(s); setError(''); }} /><span>{s}</span></label>)}</fieldset>
          )}
          <Alert>{error}</Alert>
          <div className="row">
            <button className="btn primary wide" disabled={!p.stock} onClick={buy}>{p.stock ? 'Add to bag' : 'Sold out'}</button>
            <WishButton product={p} withText />
          </div>
          <p className="muted small" style={{ marginTop: '14px' }}>
            Delivery {p.price >= config.freeShippingOver ? 'is complimentary for this piece' : `is ${money(config.shippingFee)}, or complimentary over ${money(config.freeShippingOver)}`}.{' '}
            <Link viewTransition to={`/contact?product=${p.slug}`}>Ask our concierge</Link>
          </p>
          <div className="perks-mini">
            <div><strong>Natural Stone</strong>Verified provenance</div>
            <div><strong>Insured Courier</strong>Tracked dispatch</div>
            <div><strong>Bespoke Care</strong>Custom sizing &amp; settings</div>
          </div>
          {p.description && <p className="desc">{p.description}</p>}
          {facts.length > 0 && <dl className="facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
        </div>
      </div>
      {q.data.related.length > 0 && (
        <Reveal as="section" className="related">
          <span className="eyebrow">Curated Pairing</span>
          <h2>You may also like</h2>
          <ProductGrid items={q.data.related} />
        </Reveal>
      )}
    </div>
  );
}

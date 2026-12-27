import { useEffect, useId } from 'react';
import { Link, useNavigate, useViewTransitionState } from 'react-router-dom';
import { cap, money } from '../lib/format.js';
import { useStore } from '../lib/store.jsx';
import { ProductImage } from './Picture.jsx';

export function useTitle(title) {
  const { config } = useStore();
  useEffect(() => { document.title = title ? `${title} | ${config.store.name}` : config.store.name; }, [title, config.store.name]);
}

const PATHS = {
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M15.5 15.5 21 21',
  user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4.5 20.5c.8-4 3.700-6 7.500-6s6.700 2 7.500 6',
  bag: 'M5 8h14l1 13H4zM8.500 10.500V7a3.500 3.500 0 0 1 7 0v3.500',
  heart: 'M12 20.500C5 16 3 12.500 3 9.200A4.700 4.700 0 0 1 12 7a4.700 4.700 0 0 1 9 2.200c0 3.300-2 6.800-9 11.300z',
  menu: 'M3 7h18M3 12h18M3 17h18',
  close: 'M5 5l14 14M19 5 5 19',
};
export const Icon = ({ name, filled }) => (
  <svg className="icon" viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>
);

export function Field({ label, error, hint, as: Tag = 'input', children, className = '', ...props }) {
  const id = useId();
  const note = error || hint;
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>{label}</label>
      <Tag id={id} aria-invalid={error ? true : undefined} aria-describedby={note ? `${id}-n` : undefined} {...props}>{children}</Tag>
      {note && <small id={`${id}-n`} className={error ? 'error' : ''}>{note}</small>}
    </div>
  );
}
export const Alert = ({ children, kind = 'bad' }) => (children ? <p className={`alert ${kind}`} role={kind === 'bad' ? 'alert' : 'status'}>{children}</p> : null);
export const Loading = () => <p className="loading" role="status">Loading…</p>;
export const Failed = ({ error, retry }) => (
  <div className="empty"><h2>This page did not load</h2><p>{error?.message}</p>{retry && <button className="btn" onClick={() => retry()}>Try again</button>}</div>
);
export const Empty = ({ title, children }) => <div className="empty"><h2>{title}</h2>{children}</div>;
export const Badge = ({ value }) => <span className={`badge b-${value}`}>{cap(value)}</span>;

export function Pager({ page, pages, onPage }) {
  if (pages < 2) return null;
  return (
    <nav className="pager" aria-label="Pages">
      <button className="btn ghost" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      <span>Page {page} of {pages}</span>
      <button className="btn ghost" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </nav>
  );
}

export function WishButton({ product, withText }) {
  const { user, toggleWish } = useStore();
  const navigate = useNavigate();
  const on = Boolean(user?.wishlist.includes(product._id));
  const label = on ? 'Remove from wishlist' : 'Save to wishlist';
  return (
    <button type="button" className={withText ? 'btn ghost' : 'wish'} aria-pressed={on} aria-label={`${label}: ${product.name}`}
      onClick={() => (user ? toggleWish(product) : navigate(`/login?next=${encodeURIComponent(`/product/${product.slug}`)}`))}>
      <Icon name="heart" filled={on} />{withText && (on ? 'Saved' : 'Save')}
    </button>
  );
}

export function Price({ product }) {
  return <span className="price">{money(product.price)}{product.compareAtPrice > product.price && <s>{money(product.compareAtPrice)}</s>}</span>;
}

export function ProductCard({ product: p }) {
  const facts = p.type === 'gem' ? [p.origin, p.treatment] : [p.metal];
  const to = `/product/${p.slug}`, morphing = useViewTransitionState(to);
  const tilt = (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    for (const [k, v] of [['--rx', `${(0.5 - y) * 9}deg`], ['--ry', `${(x - 0.5) * 9}deg`], ['--mx', `${x * 100}%`], ['--my', `${y * 100}%`]]) e.currentTarget.style.setProperty(k, v);
  };
  return (
    <article className="card">
      <Link viewTransition to={to} state={{ product: p }}>
        <div className="tilt" onPointerMove={tilt}><ProductImage product={p} turn style={morphing ? { viewTransitionName: 'product-image' } : undefined} /></div>
        <h3>{p.name}</h3>
        <p className="muted">{facts.filter(Boolean).join(', ')}</p>
        <Price product={p} />
      </Link>
      <WishButton product={p} />
      {p.stock === 0 && <span className="sold">Sold out</span>}
    </article>
  );
}
export const GridSkeleton = ({ n = 4 }) => <div className="grid" role="status" aria-label="Loading">{Array.from({ length: n }, (_, i) => <div key={i} className="skeleton"><span className="art" /><i /><i /></div>)}</div>;
export const ProductGrid = ({ items }) => <div className="grid">{items.map((p) => <ProductCard key={p._id} product={p} />)}</div>;

export function Totals({ subtotal, shipping, total }) {
  return (
    <dl className="totals">
      <div><dt>Subtotal</dt><dd>{money(subtotal)}</dd></div>
      <div><dt>Delivery</dt><dd>{shipping ? money(shipping) : 'Free'}</dd></div>
      <div className="sum"><dt>Total</dt><dd>{money(total)}</dd></div>
    </dl>
  );
}

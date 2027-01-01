import { useEffect, useId, useState } from 'react';
import { Link, useNavigate, useViewTransitionState } from 'react-router-dom';
import { cap, money } from '../lib/format.js';
import { useStore } from '../lib/store.jsx';
import { Reveal } from './Motion.jsx';
import { ProductImage } from './Picture.jsx';

export function useTitle(title) {
  const { config } = useStore();
  useEffect(() => { document.title = title ? `${title} | ${config.store.name}` : config.store.name; }, [title, config.store.name]);
}

const PATHS = {
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M15.5 15.5 21 21',
  user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4.5 20.5c.8-4 3.7-6 7.5-6s6.7 2 7.5 6',
  bag: 'M5 8h14l1 13H4zM8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5',
  heart: 'M12 20.5C5 16 3 12.5 3 9.2A4.7 4.7 0 0 1 12 7a4.7 4.7 0 0 1 9 2.2c0 3.3-2 6.8-9 11.3z',
  menu: 'M3 7h18M3 12h18M3 17h18',
  close: 'M5 5l14 14M19 5 5 19',
  eye: 'M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6ZM12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6Z',
  eyeOff: 'M3 3l18 18M10.6 10.6a2.8 2.8 0 0 0 3.8 3.8M9.5 6.3A9.4 9.4 0 0 1 12 6c6 0 9.5 6 9.5 6a16.8 16.8 0 0 1-3.3 3.9M6.2 8.1A16.5 16.5 0 0 0 2.5 12s3.5 6 9.5 6c1.5 0 2.8-.3 4-.9',
  sparkle: 'M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2Z',
  shield: 'M12 3l7 3v5.5c0 4.5-3 8-7 9.5-4-1.5-7-5-7-9.5V6l7-3Zm-2.5 9.2 1.8 1.8 3.6-4',
  gem: 'M6 4h12l4 5-10 12L2 9l4-5Zm-4 5h20M9.5 4l-1.5 5 4 12 4-12-1.5-5',
  truck: 'M3 6h11v10H3V6Zm11 4h4l3 3v3h-7v-6ZM7 18.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm10 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  arrowRight: 'M5 12h14m-5-5 5 5-5 5',
};

export const Icon = ({ name, filled }) => (
  <svg className="icon" viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
);

export const BrandMark = () => (
  <svg className="brand-mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 2 20 9.5 12 22 4 9.5 12 2Z" />
    <path d="M4 9.5h16M12 2l3 7.5L12 22 9 9.5 12 2Z" opacity="0.65" />
  </svg>
);

export function Field({ label, error, hint, as: Tag = 'input', children, className = '', type, ...props }) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const isPassword = Tag === 'input' && type === 'password';
  const note = error || hint;
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>{label}</label>
      {isPassword ? (
        <div className="input-wrap">
          <input id={id} type={shown ? 'text' : 'password'} aria-invalid={error ? true : undefined} aria-describedby={note ? `${id}-n` : undefined} {...props} />
          <button
            type="button"
            className="pw-toggle"
            aria-label={shown ? 'Hide password' : 'Show password'}
            onClick={() => setShown((s) => !s)}
          >
            <Icon name={shown ? 'eyeOff' : 'eye'} />
          </button>
        </div>
      ) : (
        <Tag id={id} type={type} aria-invalid={error ? true : undefined} aria-describedby={note ? `${id}-n` : undefined} {...props}>{children}</Tag>
      )}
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

export function ProductCard({ product: p, index = 0 }) {
  const facts = p.type === 'gem' ? [p.origin, p.treatment] : [p.metal];
  const to = `/product/${p.slug}`, morphing = useViewTransitionState(to);
  const tilt = (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    for (const [k, v] of [['--rx', `${(0.5 - y) * 8}deg`], ['--ry', `${(x - 0.5) * 8}deg`], ['--mx', `${x * 100}%`], ['--my', `${y * 100}%`]]) e.currentTarget.style.setProperty(k, v);
  };
  return (
    <Reveal as="article" className="card" delay={(index % 4) * 55}>
      <Link viewTransition to={to} state={{ product: p }}>
        <div className="tilt" onPointerMove={tilt}><ProductImage product={p} turn style={morphing ? { viewTransitionName: 'product-image' } : undefined} /></div>
        <div className="card-body">
          <h3>{p.name}</h3>
          <p className="muted">{facts.filter(Boolean).join(' · ') || '\u00A0'}</p>
          <Price product={p} />
        </div>
      </Link>
      <WishButton product={p} />
      {p.stock === 0 && <span className="sold">Sold out</span>}
    </Reveal>
  );
}

export const GridSkeleton = ({ n = 4 }) => (
  <div className="grid" role="status" aria-label="Loading">
    {Array.from({ length: n }, (_, i) => <div key={i} className="skeleton"><span className="art" /><i /><i /></div>)}
  </div>
);

export const ProductGrid = ({ items }) => (
  <div className="grid">{items.map((p, i) => <ProductCard key={p._id} product={p} index={i} />)}</div>
);

export function Totals({ subtotal, shipping, total }) {
  return (
    <dl className="totals">
      <div><dt>Subtotal</dt><dd>{money(subtotal)}</dd></div>
      <div><dt>Delivery</dt><dd>{shipping ? money(shipping) : 'Free'}</dd></div>
      <div className="sum"><dt>Total</dt><dd>{money(total)}</dd></div>
    </dl>
  );
}

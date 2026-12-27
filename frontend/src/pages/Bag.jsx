import { Link } from 'react-router-dom';
import { ProductImage } from '../components/Picture.jsx';
import { Alert, Empty, Failed, Loading, Totals, useTitle } from '../components/ui.jsx';
import { money } from '../lib/format.js';
import { useBagLines, useStore } from '../lib/store.jsx';

export default function Bag() {
  useTitle('Your bag');
  const { setQuantity, remove, bag } = useStore();
  const b = useBagLines();
  if (!bag.length) return <Empty title="Your bag is empty"><p>Pieces you add will wait for you here.</p><Link className="btn" to="/jewellery">Shop jewellery</Link></Empty>;
  if (b.loading) return <Loading />;
  if (b.error) return <Failed error={b.error} retry={b.refetch} />;
  return (
    <div className="wrap">
      <h1>Your bag</h1>
      <div className="two">
        <ul className="lines">
          {b.lines.map(({ id, size, quantity, product: p }) => (
            <li key={id + size}>
              {p ? <Link viewTransition to={`/product/${p.slug}`}><ProductImage product={p} /></Link> : <span className="art gone" />}
              <div>
                {p ? <Link viewTransition to={`/product/${p.slug}`}><strong>{p.name}</strong></Link> : <strong>No longer available</strong>}
                {size && <p className="muted">Size {size}</p>}
                {p && p.stock < b.wanted[id] && <p className="error">{p.stock ? `Only ${p.stock} available. Please lower the quantity.` : 'Sold out. Please remove it to continue.'}</p>}
                <div className="row">
                  {p && (p.stock > 1 || quantity > 1) && <label className="qty">Quantity <select value={quantity} onChange={(e) => setQuantity(id, size, Number(e.target.value))}>{Array.from({ length: Math.max(quantity, Math.min(p.stock, 20)) }, (_, i) => <option key={i}>{i + 1}</option>)}</select></label>}
                  <button className="link" onClick={() => remove(id, size)}>Remove</button>
                </div>
              </div>
              {p && <span className="price">{money(p.price * quantity)}</span>}
            </li>
          ))}
        </ul>
        <aside className="panel">
          <h2>Summary</h2>
          <Totals {...b} />
          {b.problem ? <Alert>Please fix the marked items before checking out.</Alert> : <Link className="btn wide" to="/checkout" viewTransition>Check out</Link>}
        </aside>
      </div>
    </div>
  );
}

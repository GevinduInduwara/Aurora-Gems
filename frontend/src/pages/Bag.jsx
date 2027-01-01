import { Link } from 'react-router-dom';
import { ProductImage } from '../components/Picture.jsx';
import { Alert, Empty, Failed, Loading, Totals, useTitle } from '../components/ui.jsx';
import { money } from '../lib/format.js';
import { useBagLines, useStore } from '../lib/store.jsx';

export default function Bag() {
  useTitle('Your bag');
  const { setQuantity, remove, bag, config } = useStore();
  const b = useBagLines();
  if (!bag.length) return <Empty title="Your bag is empty"><p>Pieces and loose gemstones you select will wait for you here.</p><Link viewTransition className="btn primary" to="/jewellery">Shop jewellery</Link></Empty>;
  if (b.loading) return <Loading />;
  if (b.error) return <Failed error={b.error} retry={b.refetch} />;

  const freeOver = config.freeShippingOver || 0;
  const remaining = Math.max(0, freeOver - b.subtotal);
  const progress = freeOver > 0 ? Math.min(100, Math.round((b.subtotal / freeOver) * 100)) : 100;

  return (
    <div className="wrap">
      <span className="eyebrow">Shopping Bag</span>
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
                  {p && (p.stock > 1 || quantity > 1) && <label className="qty">Qty <select value={quantity} onChange={(e) => setQuantity(id, size, Number(e.target.value))}>{Array.from({ length: Math.max(quantity, Math.min(p.stock, 20)) }, (_, i) => <option key={i}>{i + 1}</option>)}</select></label>}
                  <button className="link small" onClick={() => remove(id, size)}>Remove</button>
                </div>
              </div>
              {p && <span className="price">{money(p.price * quantity)}</span>}
            </li>
          ))}
        </ul>
        <aside className="panel">
          <h2>Order summary</h2>
          {freeOver > 0 && (
            <div className="ship-meter">
              {remaining > 0
                ? <>Add <strong>{money(remaining)}</strong> more for complimentary insured delivery.</>
                : <>You have unlocked <strong>complimentary insured delivery</strong>.</>}
              <div className="ship-meter-bar" aria-hidden="true"><i style={{ width: `${progress}%` }} /></div>
            </div>
          )}
          <Totals {...b} />
          {b.problem ? <Alert>Please fix the marked items before checking out.</Alert> : <Link className="btn primary wide" to="/checkout" viewTransition>Proceed to checkout</Link>}
        </aside>
      </div>
    </div>
  );
}

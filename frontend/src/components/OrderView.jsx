import { Link } from 'react-router-dom';
import { money, PAYMENT_NAMES } from '../lib/format.js';
import { Totals } from './ui.jsx';

export default function OrderView({ order: o }) {
  return (
    <div className="two">
      <ul className="lines simple">
        {o.items.map((i) => <li key={i.sku + i.size}><div><Link to={`/product/${i.slug}`}><strong>{i.name}</strong></Link><p className="muted">{[i.sku, i.size && `Size ${i.size}`, `Quantity ${i.quantity}`].filter(Boolean).join(', ')}</p></div><span className="price">{money(i.price * i.quantity)}</span></li>)}
      </ul>
      <aside className="panel">
        <Totals {...o} />
        <h3>Delivery to</h3>
        <p>{o.customer.name}<br />{o.address.line1}<br />{o.address.line2 && <>{o.address.line2}<br /></>}{o.address.city} {o.address.postalCode}<br />{o.address.country}</p>
        <h3>Payment</h3><p>{PAYMENT_NAMES[o.paymentMethod]}</p>
        {o.trackingNumber && <><h3>Tracking number</h3><p>{o.trackingNumber}</p></>}
      </aside>
    </div>
  );
}

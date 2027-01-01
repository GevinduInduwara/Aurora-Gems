import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert, Empty, Failed, Field, Loading, Totals, useTitle } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { money } from '../lib/format.js';
import { rememberOrder, submitPayment } from '../lib/orders.js';
import { useBagLines, useStore } from '../lib/store.jsx';

const METHODS = {
  card: ['Card', 'Pay securely on the PayHere checkout page.'],
  bank: ['Bank transfer', 'We show our bank details immediately after you place the order.'],
  cod: ['Cash on delivery', 'Pay when your insured courier delivery arrives.'],
};

export default function Checkout() {
  const store = useStore();
  if (!store.bag.length) return <Empty title="Your bag is empty"><Link className="btn primary" to="/jewellery">Shop jewellery</Link></Empty>;
  if (store.userLoading || !store.configReady) return <Loading />; // the form starts from saved details
  return <Form />;
}

function Form() {
  useTitle('Checkout');
  const { user, config, bag, clearBag } = useStore();
  const b = useBagLines();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [method, setMethod] = useState(config.paymentMethods[0]);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const a = user?.address ?? {};
  const err = (k) => error?.fields?.[k];

  const submit = async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError(null);
    try {
      const { order, payment } = await api('/orders', { method: 'POST', body: {
        items: bag.map((l) => ({ productId: l.id, size: l.size, quantity: l.quantity })),
        customer: { name: f.name, email: f.email, phone: f.phone },
        address: { line1: f.line1, line2: f.line2, city: f.city, postalCode: f.postalCode, country: f.country },
        note: f.note, paymentMethod: method, expectedTotal: b.total,
      } });
      rememberOrder(order.number, order.customer.email);
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['product'] });
      qc.invalidateQueries({ queryKey: ['my-orders'] });
      if (payment) { submitPayment(payment); clearBag(); return; }
      navigate(`/order/${order.number}?placed=1`, { replace: true });
      clearBag();
    } catch (e2) {
      setError(e2);
      setBusy(false);
      if (e2.status === 409) b.refetch();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  if (b.loading) return <Loading />;
  if (b.error) return <Failed error={b.error} retry={b.refetch} />;
  return (
    <form className="wrap" onSubmit={submit}>
      <span className="eyebrow">Secure Checkout</span>
      <h1>Checkout</h1>
      <Alert>{error?.message}</Alert>
      {!user && <p className="muted" style={{ marginBottom: '24px' }}>You can order as a guest, or <Link viewTransition to="/login?next=/checkout">sign in</Link> to keep all your orders together.</p>}
      <div className="two">
        <div className="stack">
          <section className="checkout-card">
            <div className="checkout-step-head"><span className="step-num">01</span><h2>Your details</h2></div>
            <div className="fields">
              <Field label="Full name" name="name" autoComplete="name" required defaultValue={user?.name} error={err('customer.name')} className="full" />
              <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={user?.email} error={err('customer.email')} />
              <Field label="Phone" name="phone" type="tel" autoComplete="tel" required defaultValue={user?.phone} error={err('customer.phone')} />
            </div>
          </section>
          <section className="checkout-card">
            <div className="checkout-step-head"><span className="step-num">02</span><h2>Delivery address</h2></div>
            <div className="fields">
              <Field label="Address" name="line1" autoComplete="address-line1" required defaultValue={a.line1} error={err('address.line1')} className="full" />
              <Field label="Apartment, floor (optional)" name="line2" autoComplete="address-line2" defaultValue={a.line2} className="full" />
              <Field label="City" name="city" autoComplete="address-level2" required defaultValue={a.city} error={err('address.city')} />
              <Field label="Postal code (optional)" name="postalCode" autoComplete="postal-code" defaultValue={a.postalCode} error={err('address.postalCode')} />
              <Field label="Country" name="country" autoComplete="country-name" required defaultValue={a.country || 'Sri Lanka'} error={err('address.country')} />
              <Field label="Note for us (optional)" name="note" as="textarea" rows="2" maxLength={500} className="full" />
            </div>
          </section>
          <section className="checkout-card">
            <div className="checkout-step-head"><span className="step-num">03</span><h2>Payment method</h2></div>
            {config.paymentMethods.length ? config.paymentMethods.map((m) => (
              <label key={m} className="choice"><input type="radio" name="method" checked={method === m} onChange={() => setMethod(m)} /><span><strong>{METHODS[m][0]}</strong><small>{METHODS[m][1]}</small></span></label>
            )) : <Alert>No payment method is set up yet. Please contact us to order.</Alert>}
          </section>
        </div>
        <aside className="panel">
          <h2>Your order</h2>
          <ul className="mini">{b.lines.filter((l) => l.product).map((l) => <li key={l.id + l.size}><span>{l.product.name}{l.size && `, size ${l.size}`}{l.quantity > 1 && ` × ${l.quantity}`}</span><span>{money(l.product.price * l.quantity)}</span></li>)}</ul>
          <Totals {...b} />
          {b.problem ? <Alert>Something in your bag has sold out. <Link to="/bag">Review your bag</Link></Alert>
            : <button className="btn primary wide" disabled={busy || !method}>{busy && <span className="spinner" aria-hidden="true" />}{busy ? 'Placing order…' : method === 'card' ? 'Continue to payment' : 'Place order'}</button>}
        </aside>
      </div>
    </form>
  );
}

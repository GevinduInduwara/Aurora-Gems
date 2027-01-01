import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import OrderView from '../components/OrderView.jsx';
import { GemCutout } from '../components/Picture.jsx';
import { Alert, Badge, Failed, Field, Loading, useTitle } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { date, money } from '../lib/format.js';
import { rememberedEmail, rememberOrder, submitPayment } from '../lib/orders.js';
import { useStore } from '../lib/store.jsx';

const SET = [['cushion', '#1f49b8'], ['oval', '#f58a6c'], ['emerald', '#efb928'], ['oval', '#c3133d'], ['round', '#d83a66'], ['emerald', '#7cc9da']];
const RAIN = [...SET, ...SET, ...SET];
const STEPS = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];
const STEP_NAMES = ['Received', 'Confirmed', 'Preparing', 'Shipped', 'Delivered'];

export default function Order() {
  const { number } = useParams();
  const { user, userLoading, config } = useStore();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [email, setEmail] = useState(() => rememberedEmail(number));
  const [payError, setPayError] = useState('');
  useTitle(number ? `Order ${number}` : 'Track an order');
  const body = { number, ...(email && { email }) };
  const returned = params.get('payment') === 'returned';
  const q = useQuery({
    queryKey: ['order', number, email, user?.id], enabled: Boolean(number && !userLoading && (email || user)),
    queryFn: () => api('/orders/lookup', { method: 'POST', body }),
    // PayHere confirms to our server separately, sometimes a few seconds after the shopper is back.
    refetchInterval: (s) => (returned && s.state.data?.order.paymentStatus === 'unpaid' && s.state.dataUpdateCount < 20 ? 3000 : false),
  });

  const find = (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const n = f.get('number').trim().toUpperCase(), m = f.get('email').trim();
    rememberOrder(n, m);
    setEmail(m);
    if (n === number && m === email) q.refetch();
    navigate(`/order/${encodeURIComponent(n)}`);
  };
  const pay = async () => {
    setPayError('');
    try { submitPayment((await api('/orders/pay', { method: 'POST', body })).payment); } catch (e) { setPayError(e.message); q.refetch(); }
  };

  if (userLoading || q.isLoading) return <Loading />;
  if (q.error && q.error.status !== 404 && q.error.status !== 400) return <Failed error={q.error} retry={q.refetch} />;
  const o = q.data?.order;
  if (!o) {
    return (
      <div className="wrap narrow">
        <form className="form-card stack" onSubmit={find}>
          <span className="eyebrow">Order Tracking</span>
          <h1>Track your order</h1>
          <p className="muted">Enter the order number from your confirmation email to check live status.</p>
          <Alert>{q.error?.message}</Alert>
          <Field label="Order number" name="number" required defaultValue={number} placeholder="AUR-" autoCapitalize="characters" />
          <Field label="Email used for the order" name="email" type="email" autoComplete="email" required defaultValue={email || user?.email} />
          <button className="btn primary wide">Find order</button>
        </form>
      </div>
    );
  }
  const step = STEPS.indexOf(o.status);
  const awaiting = o.status !== 'cancelled' && o.paymentStatus === 'unpaid';
  return (
    <div className="wrap">
      {params.get('placed') && <div className="rain" aria-hidden="true">{RAIN.map(([cut, c], i) => <GemCutout key={i} cut={cut} color={c} className={`d${i}`} />)}</div>}
      <span className="eyebrow">{params.get('placed') ? 'Order Confirmed' : 'Order Status'}</span>
      <h1>{params.get('placed') ? 'Thank you for your order' : `Order ${o.number}`}</h1>
      <p className="row">{params.get('placed') && <strong>{o.number}</strong>}<span>Placed on {date(o.createdAt)}</span><Badge value={o.status} /><Badge value={o.paymentStatus} /></p>
      {o.status === 'cancelled' ? <Alert>This order was cancelled.</Alert> : <ol className="steps">{STEP_NAMES.map((s, i) => <li key={s} className={i <= step ? 'done' : ''} aria-current={i === step ? 'step' : undefined}>{s}</li>)}</ol>}
      {awaiting && o.paymentMethod === 'card' && o.status === 'pending' && (
        <div className="notice">
          <p>{returned ? 'We are waiting for PayHere to confirm your payment. This page updates automatically.' : 'This order has not been paid yet. We hold the pieces for one hour.'}</p>
          <Alert>{payError}</Alert>{!returned && <button className="btn primary" onClick={pay}>Pay {money(o.total)}</button>}
        </div>
      )}
      {awaiting && o.paymentMethod === 'bank' && <div className="notice"><h2>Transfer {money(o.total)}</h2><p className="pre">{config.bankDetails}</p><p>Use <strong>{o.number}</strong> as the reference.</p></div>}
      <OrderView order={o} />
    </div>
  );
}

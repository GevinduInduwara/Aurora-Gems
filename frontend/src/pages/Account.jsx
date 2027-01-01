import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, NavLink, useParams } from 'react-router-dom';
import { Alert, Badge, Empty, Failed, Field, Loading, ProductGrid, useTitle } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { date, money } from '../lib/format.js';
import { useStore } from '../lib/store.jsx';

function Orders() {
  const q = useQuery({ queryKey: ['my-orders'], queryFn: () => api('/auth/orders') });
  if (q.isPending) return <Loading />;
  if (q.error) return <Failed error={q.error} retry={q.refetch} />;
  if (!q.data.items.length) return <Empty title="No orders yet"><p>Your placed orders and live delivery updates will appear here.</p><Link viewTransition className="btn primary" to="/jewellery">Shop jewellery</Link></Empty>;
  return <ul className="lines simple">{q.data.items.map((o) => <li key={o._id}><div><Link viewTransition to={`/order/${o.number}`}><strong>{o.number}</strong></Link><p className="muted">{date(o.createdAt)} · {o.items.map((i) => i.name).join(', ')}</p></div><Badge value={o.status} /><span className="price">{money(o.total)}</span></li>)}</ul>;
}
function Wishlist() {
  const q = useQuery({ queryKey: ['wishlist'], queryFn: () => api('/auth/wishlist') });
  if (q.isPending) return <Loading />;
  if (q.error) return <Failed error={q.error} retry={q.refetch} />;
  return q.data.items.length ? <ProductGrid items={q.data.items} /> : <Empty title="Nothing saved yet"><p>Tap the heart on any stone or ring to keep it in your private wishlist.</p><Link viewTransition className="btn primary" to="/gems">Explore loose gems</Link></Empty>;
}
function Details() {
  const { user, setUser, notify } = useStore();
  const [error, setError] = useState(null);
  const [passError, setPassError] = useState(null);
  const a = user.address ?? {};
  const save = async (e) => {
    e.preventDefault();
    const { name, phone, ...address } = Object.fromEntries(new FormData(e.currentTarget));
    setError(null);
    try {
      const hasAddress = address.line1 || address.city;
      setUser((await api('/auth/me', { method: 'PATCH', body: { name, phone, ...(hasAddress && { address }) } })).user);
      notify('Your details are saved');
    } catch (e2) { setError(e2); }
  };
  const change = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    setPassError(null);
    try { await api('/auth/change-password', { method: 'POST', body: Object.fromEntries(new FormData(form)) }); form.reset(); notify('Password changed. Other devices are signed out.'); } catch (e2) { setPassError(e2); }
  };
  const err = error?.fields ?? {};
  return (
    <div className="stack details">
      <form className="form-card stack" onSubmit={save}>
        <h2>Your details</h2>
        <Alert>{error?.message}</Alert>
        <div className="fields">
          <Field label="Full name" name="name" required defaultValue={user.name} error={err.name} />
          <Field label="Phone" name="phone" type="tel" defaultValue={user.phone} error={err.phone} />
          <Field label="Address" name="line1" defaultValue={a.line1} error={err['address.line1']} className="full" />
          <Field label="Apartment, floor" name="line2" defaultValue={a.line2} className="full" />
          <Field label="City" name="city" defaultValue={a.city} error={err['address.city']} />
          <Field label="Postal code" name="postalCode" defaultValue={a.postalCode} />
          <Field label="Country" name="country" defaultValue={a.country || 'Sri Lanka'} error={err['address.country']} />
        </div>
        <button className="btn primary">Save details</button>
      </form>
      <form className="form-card stack" onSubmit={change}>
        <h2>Change password</h2>
        <Alert>{passError?.message}</Alert>
        <div className="fields">
          <Field label="Current password" name="currentPassword" type="password" autoComplete="current-password" required error={passError?.fields.currentPassword} />
          <Field label="New password" name="newPassword" type="password" autoComplete="new-password" minLength={8} required error={passError?.fields.newPassword} />
        </div>
        <button className="btn ghost">Change password</button>
      </form>
    </div>
  );
}
export default function Account() {
  useTitle('Your account');
  const { tab = 'orders' } = useParams();
  const { user, logout, notify } = useStore();
  const initial = (user.name || user.email || 'A').trim().charAt(0).toUpperCase();
  return (
    <div className="wrap">
      <div className="account-hero">
        <div className="account-id">
          <span className="avatar" aria-hidden="true">{initial}</span>
          <div>
            <h1>Hello, {user.name}</h1>
            <p>{user.email}</p>
          </div>
        </div>
        <div className="row">
          {user.role === 'admin' && <Link className="btn ghost" to="/admin">Shop admin</Link>}
          <button className="btn ghost" onClick={() => logout().catch((e) => notify(e.message))}>Sign out</button>
        </div>
      </div>
      <nav className="tabs" aria-label="Account">
        <NavLink to="/account" end>Orders</NavLink>
        <NavLink to="/account/wishlist">Wishlist</NavLink>
        <NavLink to="/account/details">Details</NavLink>
      </nav>
      <div key={tab} className="page-enter">
        {tab === 'wishlist' ? <Wishlist /> : tab === 'details' ? <Details /> : <Orders />}
      </div>
    </div>
  );
}

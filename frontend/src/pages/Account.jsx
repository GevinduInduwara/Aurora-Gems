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
  if (!q.data.items.length) return <Empty title="No orders yet"><Link className="btn" to="/jewellery">Shop jewellery</Link></Empty>;
  return <ul className="lines simple">{q.data.items.map((o) => <li key={o._id}><div><Link to={`/order/${o.number}`}><strong>{o.number}</strong></Link><p className="muted">{date(o.createdAt)}, {o.items.map((i) => i.name).join(', ')}</p></div><Badge value={o.status} /><span className="price">{money(o.total)}</span></li>)}</ul>;
}
function Wishlist() {
  const q = useQuery({ queryKey: ['wishlist'], queryFn: () => api('/auth/wishlist') });
  if (q.isPending) return <Loading />;
  if (q.error) return <Failed error={q.error} retry={q.refetch} />;
  return q.data.items.length ? <ProductGrid items={q.data.items} /> : <Empty title="Nothing saved yet"><p>Tap the heart on any piece to keep it here.</p></Empty>;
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
      <form className="stack" onSubmit={save}><h2>Your details</h2><Alert>{error?.message}</Alert><div className="fields">
        <Field label="Full name" name="name" required defaultValue={user.name} error={err.name} /><Field label="Phone" name="phone" type="tel" defaultValue={user.phone} error={err.phone} />
        <Field label="Address" name="line1" defaultValue={a.line1} error={err['address.line1']} className="full" /><Field label="Apartment, floor" name="line2" defaultValue={a.line2} className="full" />
        <Field label="City" name="city" defaultValue={a.city} error={err['address.city']} /><Field label="Postal code" name="postalCode" defaultValue={a.postalCode} />
        <Field label="Country" name="country" defaultValue={a.country || 'Sri Lanka'} error={err['address.country']} /></div><button className="btn">Save details</button></form>
      <form className="stack" onSubmit={change}><h2>Change password</h2><Alert>{passError?.message}</Alert><div className="fields">
        <Field label="Current password" name="currentPassword" type="password" autoComplete="current-password" required error={passError?.fields.currentPassword} />
        <Field label="New password" name="newPassword" type="password" autoComplete="new-password" minLength={8} required error={passError?.fields.newPassword} /></div><button className="btn ghost">Change password</button></form>
    </div>
  );
}
export default function Account() {
  useTitle('Your account');
  const { tab = 'orders' } = useParams();
  const { user, logout, notify } = useStore();
  return (
    <div className="wrap">
      <div className="head"><h1>Hello, {user.name}</h1><button className="link" onClick={() => logout().catch((e) => notify(e.message))}>Sign out</button></div>
      <nav className="tabs" aria-label="Account"><NavLink to="/account" end>Orders</NavLink><NavLink to="/account/wishlist">Wishlist</NavLink><NavLink to="/account/details">Details</NavLink>{user.role === 'admin' && <Link to="/admin">Shop admin</Link>}</nav>
      {tab === 'wishlist' ? <Wishlist /> : tab === 'details' ? <Details /> : <Orders />}
    </div>
  );
}

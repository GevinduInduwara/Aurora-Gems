import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, NavLink, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ProductImage } from '../../components/Picture.jsx';
import OrderView from '../../components/OrderView.jsx';
import { Alert, Badge, BrandMark, Empty, Failed, Field, Loading, Pager, useTitle } from '../../components/ui.jsx';
import { api } from '../../lib/api.js';
import { cap, dateTime, money } from '../../lib/format.js';
import { useStore } from '../../lib/store.jsx';
import ProductForm from './ProductForm.jsx';

const STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];

// Search, filter and page live in the address bar, so Back and reload keep your place.
function useList(name) {
  const [params, setParams] = useSearchParams();
  const q = useQuery({ queryKey: ['admin', name, params.toString()], queryFn: () => api(`/admin/${name}?${params}`), placeholderData: (p) => p });
  const set = (k, v) => setParams((prev) => { const n = new URLSearchParams(prev); if (k !== 'page') n.delete('page'); v ? n.set(k, v) : n.delete(k); return n; });
  return { q, params, set };
}
const Search = ({ params, set, label }) => (
  <form role="search" className="row" onSubmit={(e) => { e.preventDefault(); set('q', new FormData(e.currentTarget).get('q').trim()); }}>
    <input name="q" type="search" aria-label={label} placeholder={label} defaultValue={params.get('q') || ''} /><button className="btn ghost">Search</button>
  </form>
);
const Body = ({ q, empty, children }) => (q.isPending ? <Loading /> : q.error ? <Failed error={q.error} retry={q.refetch} /> : q.data.items.length ? children(q.data.items) : <Empty title={empty} />);

const OrderTable = ({ items }) => (
  <div className="table"><table><thead><tr><th>Order</th><th>Customer</th><th>Placed</th><th>Status</th><th>Payment</th><th className="num">Total</th></tr></thead>
    <tbody>{items.map((o) => <tr key={o._id}><td><Link to={`/admin/orders/${o._id}`}>{o.number}</Link></td><td>{o.customer.name}</td><td>{dateTime(o.createdAt)}</td><td><Badge value={o.status} /></td><td><Badge value={o.paymentStatus} /></td><td className="num">{money(o.total)}</td></tr>)}</tbody></table></div>
);

function Overview() {
  useTitle('Admin');
  const q = useQuery({ queryKey: ['admin', 'stats'], queryFn: () => api('/admin/stats') });
  if (q.isPending) return <Loading />;
  if (q.error) return <Failed error={q.error} retry={q.refetch} />;
  const s = q.data;
  return (
    <>
      <h1>Overview</h1>
      <dl className="stats">
        <div><dt>Paid in the last 30 days</dt><dd>{money(s.paidTotal)}</dd></div><div><dt>Paid orders, 30 days</dt><dd>{s.paidCount}</dd></div>
        <div><dt>Orders to handle</dt><dd>{s.toHandle}</dd></div><div><dt>New enquiries</dt><dd>{s.enquiries}</dd></div>
      </dl>
      <h2>Latest orders</h2>{s.recent.length ? <OrderTable items={s.recent} /> : <p className="muted">Orders will show here as they come in.</p>}
      <h2>Low stock</h2>{s.lowStock.length ? <ul className="mini">{s.lowStock.map((p) => <li key={p._id}><Link to={`/admin/products/${p._id}`}>{p.name}</Link><span>{p.stock ? `${p.stock} left` : 'Sold out'}</span></li>)}</ul> : <p className="muted">Everything is well stocked.</p>}
    </>
  );
}
function Products() {
  useTitle('Products');
  const { q, params, set } = useList('products');
  return (
    <>
      <div className="head"><h1>Products</h1><Link className="btn" to="/admin/products/new">Add product</Link></div>
      <div className="row bar"><Search params={params} set={set} label="Search products" /><select aria-label="Type" value={params.get('type') || ''} onChange={(e) => set('type', e.target.value)}><option value="">All types</option><option value="jewellery">Jewellery</option><option value="gem">Loose gems</option></select></div>
      <Body q={q} empty="No products found">{(items) => <div className="table"><table><thead><tr><th>Product</th><th>SKU</th><th>Type</th><th className="num">Stock</th><th className="num">Price</th><th>Shown</th></tr></thead>
        <tbody>{items.map((p) => <tr key={p._id}><td><Link className="prod" to={`/admin/products/${p._id}`}><ProductImage product={p} />{p.name}</Link></td><td>{p.sku}</td><td>{p.type === 'gem' ? 'Gem' : cap(p.category)}</td><td className="num">{p.stock}</td><td className="num">{money(p.price)}</td><td>{p.active ? 'Yes' : 'Hidden'}</td></tr>)}</tbody></table></div>}</Body>
      {q.data && <Pager page={q.data.page} pages={q.data.pages} onPage={(p) => set('page', String(p))} />}
    </>
  );
}
function Orders() {
  useTitle('Orders');
  const { q, params, set } = useList('orders');
  return (
    <>
      <h1>Orders</h1>
      <div className="row bar"><Search params={params} set={set} label="Number, name, email or phone" /><select aria-label="Status" value={params.get('status') || ''} onChange={(e) => set('status', e.target.value)}><option value="">All statuses</option>{STATUSES.map((s) => <option key={s} value={s}>{cap(s)}</option>)}</select></div>
      <Body q={q} empty="No orders found">{(items) => <OrderTable items={items} />}</Body>
      {q.data && <Pager page={q.data.page} pages={q.data.pages} onPage={(p) => set('page', String(p))} />}
    </>
  );
}
function OrderDetail() {
  const { id } = useParams();
  const qc = useQueryClient();
  const [tracking, setTracking] = useState('');
  const q = useQuery({ queryKey: ['admin', 'order', id], queryFn: () => api(`/admin/orders/${id}`) });
  const change = useMutation({
    mutationFn: ([what, body]) => api(`/admin/orders/${id}/${what}`, { method: 'PATCH', body }),
    onSettled: () => qc.invalidateQueries({ queryKey: ['admin'] }),
  });
  useTitle(q.data?.order.number ?? 'Order');
  if (q.isPending) return <Loading />;
  if (q.error) return <Failed error={q.error} retry={q.refetch} />;
  const { order: o, nextStatuses } = q.data;
  const go = (status) => {
    if (status === 'cancelled' && !window.confirm(`Cancel order ${o.number}? The items go back into stock and the customer is emailed.`)) return;
    change.mutate(['status', { status, trackingNumber: status === 'shipped' ? tracking : '' }]);
  };
  return (
    <>
      <p><Link to="/admin/orders">All orders</Link></p>
      <h1>{o.number}</h1>
      <p>{dateTime(o.createdAt)} <Badge value={o.status} /> <Badge value={o.paymentStatus} /></p>
      <p><a href={`mailto:${o.customer.email}`}>{o.customer.email}</a>, <a href={`tel:${o.customer.phone}`}>{o.customer.phone}</a></p>
      {o.note && <div className="notice"><strong>Customer note</strong><p className="pre">{o.note}</p></div>}
      <Alert>{change.error?.message}</Alert>
      {nextStatuses.includes('shipped') && <Field label="Tracking number (optional)" value={tracking} maxLength={80} onChange={(e) => setTracking(e.target.value)} className="short" />}
      <div className="row bar">
        {nextStatuses.map((s) => <button key={s} className={s === 'cancelled' ? 'btn danger' : 'btn'} disabled={change.isPending} onClick={() => go(s)}>{s === 'cancelled' ? 'Cancel order' : `Mark as ${s}`}</button>)}
        {o.paymentStatus === 'unpaid' && o.status !== 'cancelled' && <button className="btn ghost" disabled={change.isPending} onClick={() => window.confirm(`Record ${money(o.total)} as received?`) && change.mutate(['payment', { paymentStatus: 'paid' }])}>Record payment</button>}
        {o.paymentStatus === 'paid' && <button className="btn ghost" disabled={change.isPending} onClick={() => window.confirm('Record this order as refunded? This does not send money: make the refund with PayHere or your bank.') && change.mutate(['payment', { paymentStatus: 'refunded' }])}>Record refund</button>}
      </div>
      <OrderView order={o} />
      <h2>History</h2><ul className="mini">{[...o.history].reverse().map((h, i) => <li key={i}><span>{h.text}</span><span className="muted">{dateTime(h.at)}</span></li>)}</ul>
    </>
  );
}
function Enquiries() {
  useTitle('Enquiries');
  const qc = useQueryClient();
  const { q, set } = useList('enquiries');
  const mark = useMutation({ mutationFn: (e) => api(`/admin/enquiries/${e._id}`, { method: 'PATCH', body: { handled: !e.handled } }), onSettled: () => qc.invalidateQueries({ queryKey: ['admin'] }) });
  return (
    <>
      <h1>Enquiries</h1><Alert>{mark.error?.message}</Alert>
      <Body q={q} empty="No enquiries yet">{(items) => <ul className="lines simple">{items.map((e) => <li key={e._id} className={e.handled ? 'handled' : ''}><div>
        <strong>{e.name}</strong> <span className="muted">{dateTime(e.createdAt)}</span><p><a href={`mailto:${e.email}`}>{e.email}</a>{e.phone && <>, <a href={`tel:${e.phone}`}>{e.phone}</a></>}</p>
        {e.product && <p>About <Link to={`/product/${e.product.slug}`}>{e.product.name}</Link></p>}<p className="pre">{e.message}</p></div>
        <button className="btn ghost" onClick={() => mark.mutate(e)}>{e.handled ? 'Reopen' : 'Mark handled'}</button></li>)}</ul>}</Body>
      {q.data && <Pager page={q.data.page} pages={q.data.pages} onPage={(p) => set('page', String(p))} />}
    </>
  );
}
function EditProduct() {
  const { id } = useParams();
  const q = useQuery({ queryKey: ['admin', 'product', id], queryFn: () => api(`/admin/products/${id}`), enabled: id !== 'new', gcTime: 0, refetchOnWindowFocus: false });
  if (id === 'new') return <ProductForm />;
  if (q.isPending) return <Loading />;
  if (q.error) return <Failed error={q.error} retry={q.refetch} />;
  return <ProductForm key={q.data.product.updatedAt} product={q.data.product} />;
}
export default function Admin() {
  const { config, logout, notify } = useStore();
  const navigate = useNavigate();
  return (
    <div className="admin">
      <header>
        <Link to="/" className="brand"><BrandMark /><span>{config.store.name}</span></Link>
        <nav aria-label="Admin"><NavLink to="/admin" end>Overview</NavLink><NavLink to="/admin/orders">Orders</NavLink><NavLink to="/admin/products">Products</NavLink><NavLink to="/admin/enquiries">Enquiries</NavLink></nav>
        <div className="row"><Link to="/">View shop</Link><button className="link" onClick={() => logout().then(() => navigate('/')).catch((e) => notify(e.message))}>Sign out</button></div>
      </header>
      <main><Routes>
        <Route index element={<Overview />} /><Route path="orders" element={<Orders />} /><Route path="orders/:id" element={<OrderDetail />} />
        <Route path="products" element={<Products />} /><Route path="products/:id" element={<EditProduct />} /><Route path="enquiries" element={<Enquiries />} />
        <Route path="*" element={<Empty title="We could not find that page" />} />
      </Routes></main>
    </div>
  );
}

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Alert, Field, useTitle } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { useStore } from '../lib/store.jsx';

export default function Contact() {
  useTitle('Contact');
  const { user, config: { store } } = useStore();
  const slug = useSearchParams()[0].get('product');
  const product = useQuery({ queryKey: ['product', slug], queryFn: () => api(`/products/${encodeURIComponent(slug)}`), enabled: Boolean(slug) }).data?.product;
  const [state, setState] = useState({});
  const submit = async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    setState({ busy: true });
    try { await api('/enquiries', { method: 'POST', body: { ...f, product: product?._id } }); setState({ sent: true }); } catch (error) { setState({ error }); }
  };
  if (state.sent) return <div className="empty"><h1>Message sent</h1><p>Thank you. We will reply by email or phone.</p></div>;
  const err = state.error?.fields ?? {};
  return (
    <form className="wrap narrow stack" onSubmit={submit}>
      <h1>{product ? 'Ask about this piece' : 'Contact us'}</h1>
      {product ? <p><strong>{product.name}</strong> ({product.sku})</p> : <p>Ask about a piece, a loose gem or a custom setting.{store.phone && <> You can also call <a href={`tel:${store.phone}`}>{store.phone}</a>.</>}</p>}
      <Alert>{state.error?.message}</Alert>
      <Field key={`n${user?.id}`} label="Name" name="name" autoComplete="name" required defaultValue={user?.name} error={err.name} />
      <Field key={`e${user?.id}`} label="Email" name="email" type="email" autoComplete="email" required defaultValue={user?.email} error={err.email} />
      <Field key={`p${user?.id}`} label="Phone (optional)" name="phone" type="tel" autoComplete="tel" defaultValue={user?.phone} error={err.phone} />
      <Field label="Message" name="message" as="textarea" rows="6" required maxLength={2000} error={err.message} />
      <button className="btn" disabled={state.busy}>{state.busy ? 'Sending…' : 'Send message'}</button>
    </form>
  );
}

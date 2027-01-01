import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Alert, Field, useTitle, WhatsAppButton } from '../components/ui.jsx';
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
  if (state.sent) {
    return (
      <div className="empty">
        <span className="eyebrow">Concierge</span>
        <h1>Message sent</h1>
        <p>Thank you for reaching out. Our gemologist will reply by email or phone shortly.</p>
        <Link viewTransition className="btn primary" to="/">Return to shop</Link>
      </div>
    );
  }
  const err = state.error?.fields ?? {};
  return (
    <div className="wrap">
      <div className="split-page">
        <aside className="concierge-card aurora">
          <span className="eyebrow">Aurora Concierge</span>
          <h1>{product ? 'Ask about this piece' : 'Speak with our atelier'}</h1>
          <p>{product
            ? `Have questions about ${product.name}, sizing, certification, or bespoke adjustments? Send us a note and we will respond promptly.`
            : 'Looking for a rare loose sapphire, custom engagement ring, or private viewing? Tell us what you have in mind.'}</p>
          <dl className="concierge-list">
            {store.address && <div><dt>Atelier</dt><dd>{store.address}</dd></div>}
            {store.phone && <div><dt>Telephone</dt><dd><a href={`tel:${store.phone.replace(/\s/g, '')}`}>{store.phone}</a></dd></div>}
            {store.email && <div><dt>Email</dt><dd><a href={`mailto:${store.email}`}>{store.email}</a></dd></div>}
          </dl>
          <div style={{ marginTop: '24px' }}>
            <WhatsAppButton product={product} label="Chat on WhatsApp" className="wide" />
          </div>
        </aside>

        <form className="form-card stack" onSubmit={submit}>
          {product && <p className="notice" style={{ marginBottom: 0 }}>Enquiring about <strong>{product.name}</strong> <span className="muted">({product.sku})</span></p>}
          <Alert>{state.error?.message}</Alert>
          <Field key={`n${user?.id}`} label="Name" name="name" autoComplete="name" placeholder="Your full name" required defaultValue={user?.name} error={err.name} />
          <div className="fields">
            <Field key={`e${user?.id}`} label="Email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required defaultValue={user?.email} error={err.email} />
            <Field key={`p${user?.id}`} label="Phone (optional)" name="phone" type="tel" autoComplete="tel" placeholder="+94 …" defaultValue={user?.phone} error={err.phone} />
          </div>
          <Field label="Message" name="message" as="textarea" rows="5" placeholder="Tell us about the stone, setting, carat weight, or budget you have in mind…" required maxLength={2000} error={err.message} />
          <button className="btn primary wide" disabled={state.busy}>
            {state.busy && <span className="spinner" aria-hidden="true" />}
            {state.busy ? 'Sending…' : 'Send message'}
          </button>
        </form>
      </div>
    </div>
  );
}

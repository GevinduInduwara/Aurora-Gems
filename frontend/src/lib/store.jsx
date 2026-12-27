import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api.js';
import { setCurrency } from './format.js';

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

const KEY = 'aurora_bag';
function readBag() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(v) ? v.filter((l) => l?.id && l.quantity > 0) : [];
  } catch {
    return [];
  }
}

const DEFAULTS = { store: { name: 'Aurora Jewelleries' }, currency: 'LKR', shippingFee: 0, freeShippingOver: 0, paymentMethods: [], bankDetails: '' };

export function StoreProvider({ children }) {
  const qc = useQueryClient();
  const [bag, setBag] = useState(readBag); // [{ id, size, quantity }]
  const [toast, setToast] = useState(null);

  const me = useQuery({ queryKey: ['me'], queryFn: () => api('/auth/me'), staleTime: Infinity });
  const cfg = useQuery({ queryKey: ['config'], queryFn: () => api('/config'), staleTime: Infinity });
  const config = cfg.data ?? DEFAULTS;
  setCurrency(config.currency);
  const user = me.data?.user ?? null;

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(bag)); } catch { /* private mode: bag lasts for this visit */ }
  }, [bag]);
  useEffect(() => { // keep several open tabs in step
    const onStorage = (e) => e.key === KEY && setBag(readBag());
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const notify = useCallback((text, link) => setToast({ text, link }), []);
  const setUser = useCallback((u) => qc.setQueryData(['me'], { user: u }), [qc]);
  const same = (l, id, size) => l.id === id && l.size === size;

  const value = useMemo(() => ({
    user, userLoading: me.isPending, setUser, config, configReady: cfg.isSuccess, bag, toast, notify,
    count: bag.reduce((n, l) => n + l.quantity, 0),
    add(product, size = '', quantity = 1) {
      setBag((b) => {
        const max = Math.min(product.stock, 20);
        const found = b.find((l) => same(l, product._id, size));
        if (found) return b.map((l) => (l === found ? { ...l, quantity: Math.min(max, l.quantity + quantity) } : l));
        return [...b, { id: product._id, size, quantity: Math.min(max, quantity) }];
      });
      notify(`${product.name} is in your bag`, { to: '/bag', text: 'View bag' });
    },
    setQuantity: (id, size, quantity) => setBag((b) => b.map((l) => (same(l, id, size) ? { ...l, quantity } : l))),
    remove: (id, size) => setBag((b) => b.filter((l) => !same(l, id, size))),
    clearBag: () => setBag([]),
    async logout() {
      await api('/auth/logout', { method: 'POST' });
      qc.removeQueries({ predicate: (q) => !['me', 'config'].includes(q.queryKey[0]) });
      setUser(null);
    },
    async toggleWish(product) {
      const on = user.wishlist.includes(product._id);
      try {
        const res = await api(`/auth/wishlist/${product._id}`, { method: on ? 'DELETE' : 'PUT' });
        setUser(res.user);
        qc.invalidateQueries({ queryKey: ['wishlist'] });
        notify(on ? 'Removed from your wishlist' : 'Saved to your wishlist', on ? null : { to: '/account/wishlist', text: 'View' });
      } catch (e) { notify(e.message); }
    },
  }), [user, me.isPending, config, cfg.isSuccess, bag, toast, notify, setUser, qc]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// The bag joined with live prices and stock
export function useBagLines() {
  const { bag, config } = useStore();
  const ids = [...new Set(bag.map((l) => l.id))].sort();
  const q = useQuery({
    queryKey: ['bag', ids], enabled: ids.length > 0, staleTime: 0, placeholderData: (prev) => prev,
    queryFn: () => api('/products/by-ids', { method: 'POST', body: { ids } }),
  });
  const products = new Map((q.data?.items ?? []).map((p) => [p._id, p]));
  const lines = bag.map((l) => ({ ...l, product: products.get(l.id) }));
  const wanted = {};
  for (const l of bag) wanted[l.id] = (wanted[l.id] || 0) + l.quantity;
  const ok = lines.filter((l) => l.product);
  const subtotal = ok.reduce((s, l) => s + l.product.price * l.quantity, 0);
  const shipping = !subtotal || subtotal >= config.freeShippingOver ? 0 : config.shippingFee;
  const problem = lines.some((l) => !l.product || l.product.stock < wanted[l.id]);
  return { lines, wanted, subtotal, shipping, total: subtotal + shipping, problem, loading: ids.length > 0 && q.isPending, error: q.error, refetch: q.refetch };
}

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api.js';
import { setCurrency } from './format.js';

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

const DEFAULTS = { store: { name: 'Aurora Jewelleries' }, currency: 'LKR', shippingFee: 0, freeShippingOver: 0, paymentMethods: [], bankDetails: '' };

export function StoreProvider({ children }) {
  const qc = useQueryClient();
  const [toast, setToast] = useState(null);

  const me = useQuery({ queryKey: ['me'], queryFn: () => api('/auth/me'), staleTime: Infinity });
  const cfg = useQuery({ queryKey: ['config'], queryFn: () => api('/config'), staleTime: Infinity });
  const config = cfg.data ?? DEFAULTS;
  setCurrency(config.currency);
  const user = me.data?.user ?? null;

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const notify = useCallback((text, link) => setToast({ text, link }), []);
  const setUser = useCallback((u) => qc.setQueryData(['me'], { user: u }), [qc]);

  const value = useMemo(() => ({
    user, userLoading: me.isPending, setUser, config, configReady: cfg.isSuccess, toast, notify,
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
  }), [user, me.isPending, config, cfg.isSuccess, toast, notify, setUser, qc]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

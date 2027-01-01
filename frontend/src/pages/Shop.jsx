import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Empty, Failed, GridSkeleton, Pager, ProductGrid, useTitle } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { cap } from '../lib/format.js';
import { useStore } from '../lib/store.jsx';

const LABELS = { category: 'Category', metal: 'Metal', stone: 'Gemstone', cut: 'Cut', origin: 'Origin', treatment: 'Treatment' };

function Range({ label, minKey, maxKey, params, set, factor = 1, step = 1 }) {
  const show = (k) => (params.get(k) ? String(Number(params.get(k)) / factor) : '');
  const submit = (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const val = (k) => (f.get(k) ? String(Math.round(Number(f.get(k)) * factor * 100) / 100) : '');
    set({ [minKey]: val(minKey), [maxKey]: val(maxKey) });
  };
  return (
    <form className="range" onSubmit={submit} key={`${params.get(minKey)}-${params.get(maxKey)}`}>
      <fieldset><legend>{label}</legend>
        <input name={minKey} type="number" min="0" step={step} placeholder="Min" aria-label={`${label}, minimum`} defaultValue={show(minKey)} />
        <input name={maxKey} type="number" min="0" step={step} placeholder="Max" aria-label={`${label}, maximum`} defaultValue={show(maxKey)} />
        <button className="btn ghost">Apply</button>
      </fieldset>
    </form>
  );
}

export default function Shop({ type }) {
  const { config } = useStore();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(false);
  const term = params.get('q') || '';
  const title = type === 'gem' ? 'Loose gemstones' : type === 'jewellery' ? 'Fine jewellery' : `Results for “${term}”`;
  const subtitle = type === 'gem'
    ? 'Individually curated natural stones with transparent origin, cut and treatment.'
    : type === 'jewellery'
      ? 'Finished rings, necklaces, pendants, earrings and bracelets crafted to endure.'
      : 'Explore matching stones and handcrafted pieces across the collection.';
  useTitle(title);

  const query = new URLSearchParams(params);
  if (type) query.set('type', type);
  const q = useQuery({ queryKey: ['products', query.toString()], queryFn: () => api(`/products?${query}`), placeholderData: (p) => p });
  const facets = useQuery({ queryKey: ['facets', type], queryFn: () => api(`/products/facets?type=${type}`), enabled: Boolean(type) });

  const set = (changes) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    if (!('page' in changes)) next.delete('page');
    for (const [k, v] of Object.entries(changes)) v ? next.set(k, v) : next.delete(k);
    return next;
  }, { preventScrollReset: true, flushSync: true });
  const chosen = (k) => (params.get(k) || '').split(',').filter(Boolean);
  const toggle = (k, v) => { const c = chosen(k); set({ [k]: (c.includes(v) ? c.filter((x) => x !== v) : [...c, v]).join(',') }); };
  const activeKeys = [...params.keys()].filter((k) => !['q', 'sort', 'page'].includes(k));
  const active = activeKeys.length;
  const clear = () => setParams(term ? { q: term } : {});

  const chips = [];
  for (const k of activeKeys) {
    if (LABELS[k]) {
      for (const v of chosen(k)) chips.push({ key: `${k}:${v}`, label: `${LABELS[k]}: ${cap(v)}`, remove: () => toggle(k, v) });
    } else if (k === 'inStock') {
      chips.push({ key: k, label: 'Available now', remove: () => set({ inStock: '' }) });
    } else if (k === 'minPrice' || k === 'maxPrice') {
      const label = k === 'minPrice' ? `Min ${config.currency} ${Number(params.get(k)) / 100}` : `Max ${config.currency} ${Number(params.get(k)) / 100}`;
      chips.push({ key: k, label, remove: () => set({ [k]: '' }) });
    } else if (k === 'minCarat' || k === 'maxCarat') {
      chips.push({ key: k, label: `${k === 'minCarat' ? 'Min' : 'Max'} ${params.get(k)} ct`, remove: () => set({ [k]: '' }) });
    }
  }

  return (
    <>
      <section className="shop-banner">
        <div className="shop-banner-inner">
          <div>
            <span className="eyebrow">{type === 'gem' ? 'Gem Vault' : type === 'jewellery' ? 'Atelier Collection' : 'Search'}</span>
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </div>
          <label className="sort">Sort by <select value={params.get('sort') || 'newest'} onChange={(e) => set({ sort: e.target.value })}>
            <option value="newest">Newest</option>
            <option value="price-asc">Price, low to high</option>
            <option value="price-desc">Price, high to low</option>
            {type === 'gem' && <option value="carat-desc">Largest first</option>}
          </select></label>
        </div>
      </section>

      <div className="wrap">
        <div className={type ? 'shop' : ''}>
          {type && (
            <aside>
              <button className="btn ghost filter-toggle" aria-expanded={open} aria-controls="filters" onClick={() => setOpen(!open)}>Filters{active ? ` (${active})` : ''}</button>
              <div id="filters" className={open ? 'filters open' : 'filters'}>
                {Object.entries(facets.data ?? {}).map(([k, values]) => values.length > 0 && (
                  <fieldset key={k}><legend>{LABELS[k]}</legend>
                    {values.map(({ value, count }) => <label key={value} className="check"><input type="checkbox" checked={chosen(k).includes(value)} onChange={() => toggle(k, value)} />{cap(value)}<span className="muted">{count}</span></label>)}
                  </fieldset>
                ))}
                <Range label={`Price (${config.currency})`} minKey="minPrice" maxKey="maxPrice" params={params} set={set} factor={100} />
                {type === 'gem' && <Range label="Carats" minKey="minCarat" maxKey="maxCarat" params={params} set={set} step={0.01} />}
                <label className="check"><input type="checkbox" checked={params.get('inStock') === 'true'} onChange={(e) => set({ inStock: e.target.checked ? 'true' : '' })} />Available now</label>
                {active > 0 && <button className="link" onClick={clear}>Clear all filters</button>}
              </div>
            </aside>
          )}
          <div>
            {chips.length > 0 && (
              <div className="chips" aria-label="Active filters">
                {chips.map((c) => <button key={c.key} type="button" className="chip" onClick={c.remove}>{c.label}<span aria-hidden="true">×</span></button>)}
                <button type="button" className="link small" onClick={clear}>Clear all</button>
              </div>
            )}
            {q.isPending ? <GridSkeleton n={6} /> : q.error ? <Failed error={q.error} retry={q.refetch} /> : q.data.items.length ? (
              <>
                <p className="muted small" style={{ marginBottom: '20px' }} role="status">Showing {q.data.total} {q.data.total === 1 ? 'piece' : 'pieces'}</p>
                <ProductGrid items={q.data.items} />
                <Pager page={q.data.page} pages={q.data.pages} onPage={(p) => { set({ page: String(p) }); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
              </>
            ) : <Empty title="Nothing matches yet"><p>{active ? 'Try removing a filter to widen the selection.' : 'Try a different word, such as a gem, metal or place.'}</p>{active > 0 && <button className="btn" onClick={clear}>Clear filters</button>}</Empty>}
          </div>
        </div>
      </div>
    </>
  );
}

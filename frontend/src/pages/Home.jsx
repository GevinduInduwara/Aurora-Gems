import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import Hero from '../components/Hero.jsx';
import { GemCutout, ProductImage } from '../components/Picture.jsx';
import { Failed, GridSkeleton, ProductGrid, useTitle } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { cap, CATEGORIES, money } from '../lib/format.js';
import { useStore } from '../lib/store.jsx';

const VARIETIES = [
  ['Blue sapphire', '#1f49b8', 'cushion'], ['Padparadscha sapphire', '#f58a6c', 'oval'], ['Yellow sapphire', '#efb928', 'emerald'],
  ['Ruby', '#c3133d', 'oval'], ['Spinel', '#d83a66', 'round'], ['Garnet', '#8c1f33', 'heart'], ['Alexandrite', '#2f7f78', 'cushion'], ['Aquamarine', '#7cc9da', 'emerald'],
];
const SAMPLE = {
  rings: { metal: 'white gold', stoneColor: '#1f49b8', cut: 'oval' }, necklaces: { metal: 'yellow gold', stoneColor: '#c3133d', cut: 'round' },
  pendants: { metal: 'rose gold', stoneColor: '#e0669a', cut: 'pear' }, earrings: { metal: 'yellow gold', stoneColor: '#0f8a5b', cut: 'pear' },
  bracelets: { metal: 'white gold', stoneColor: '#7d4bb0', cut: 'round' },
};

export default function Home() {
  useTitle('');
  const { config } = useStore();
  const q = useQuery({ queryKey: ['products', 'featured'], queryFn: () => api('/products?featured=true&limit=8') });
  const facets = useQuery({ queryKey: ['facets', 'gem'], queryFn: () => api('/products/facets?type=gem') });
  const available = facets.data ? new Set(facets.data.stone.map((s) => s.value)) : null;
  const varieties = VARIETIES.filter(([name]) => !available || available.has(name));
  return (
    <>
      <Hero available={available} />

      {varieties.length > 0 && (
        <section className="band">
          <h2>Find a gem by its colour</h2>
          <div className="varieties">
            {varieties.map(([name, color, cut], i) => <Link viewTransition key={name} style={{ '--i': i }} to={`/gems?stone=${encodeURIComponent(name)}`}><GemCutout cut={cut} color={color} /><span>{name}</span></Link>)}
          </div>
        </section>
      )}

      <section className="band">
        <div className="head"><h2>Chosen pieces</h2><Link viewTransition to="/jewellery">See all jewellery</Link></div>
        {q.isPending ? <GridSkeleton /> : q.error ? <Failed error={q.error} retry={q.refetch} /> : <ProductGrid items={q.data.items} />}
      </section>

      <section className="band">
        <h2>Jewellery</h2>
        <div className="cats">
          {CATEGORIES.map((c) => <Link viewTransition key={c} to={`/jewellery?category=${c}`}><ProductImage product={{ name: c, type: 'jewellery', category: c, ...SAMPLE[c] }} /><span>{cap(c)}</span></Link>)}
        </div>
      </section>

      <section className="ask aurora">
        <GemCutout className="float" cut="oval" color="#f58a6c" />
        <div>
          <h2>Looking for a particular stone?</h2>
          <p>Tell us the variety, size and budget you have in mind and we will get back to you.</p>
          <Link viewTransition className="btn light" to="/contact">Ask us</Link>
          {config.freeShippingOver > 0 && <p className="small">Delivery is free on orders over {money(config.freeShippingOver)}.</p>}
        </div>
      </section>
    </>
  );
}

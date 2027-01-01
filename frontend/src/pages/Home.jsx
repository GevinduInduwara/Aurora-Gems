import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import Hero from '../components/Hero.jsx';
import { Reveal } from '../components/Motion.jsx';
import { GemCutout, ProductImage } from '../components/Picture.jsx';
import { Failed, GridSkeleton, Icon, ProductGrid, useTitle } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { cap, CATEGORIES, money } from '../lib/format.js';
import { useStore } from '../lib/store.jsx';

const VARIETIES = [
  ['Blue sapphire', '#1f49b8', 'cushion'], ['Padparadscha sapphire', '#f58a6c', 'oval'], ['Yellow sapphire', '#efb928', 'emerald'],
  ['Ruby', '#c3133d', 'oval'], ['Spinel', '#d83a66', 'round'], ['Garnet', '#8c1f33', 'heart'], ['Alexandrite', '#2f7f78', 'cushion'], ['Aquamarine', '#7cc9da', 'emerald'],
];
const SAMPLE = {
  rings: { metal: 'white gold', stoneColor: '#1f49b8', cut: 'oval' },
  necklaces: { metal: 'yellow gold', stoneColor: '#c3133d', cut: 'round' },
  pendants: { metal: 'rose gold', stoneColor: '#e0669a', cut: 'pear' },
  earrings: { metal: 'yellow gold', stoneColor: '#0f8a5b', cut: 'pear' },
  bracelets: { metal: 'white gold', stoneColor: '#7d4bb0', cut: 'round' },
};

const PILLARS = [
  ['gem', 'Natural gemstones', 'Hand-selected stones with transparent origin & treatment'],
  ['sparkle', 'Bespoke settings', 'Custom gold & silver craft tailored around your stone'],
  ['shield', 'Certified provenance', 'Independent gemological details on every listing'],
  ['truck', 'Insured delivery', 'Tracked, secure courier dispatch from our atelier'],
];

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

      <div className="trust-strip">
        <div className="trust-inner">
          {PILLARS.map(([icon, title, copy], i) => (
            <Reveal key={title} className="trust-item" delay={i * 60} y={14}>
              <span className="trust-icon"><Icon name={icon} /></span>
              <div><strong>{title}</strong><span>{copy}</span></div>
            </Reveal>
          ))}
        </div>
      </div>

      {varieties.length > 0 && (
        <section className="band">
          <Reveal className="band-head">
            <span className="eyebrow">Explore by Stone</span>
            <h2>Find a gem by its colour</h2>
          </Reveal>
          <div className="varieties">
            {varieties.map(([name, color, cut], i) => (
              <Reveal key={name} delay={i * 45} y={18}>
                <Link viewTransition style={{ '--i': i, '--gem-c': color }} to={`/gems?stone=${encodeURIComponent(name)}`}>
                  <GemCutout cut={cut} color={color} />
                  <span>{name}</span>
                </Link>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      <section className="band">
        <Reveal className="head">
          <div>
            <span className="eyebrow">Curated Collection</span>
            <h2>Chosen pieces</h2>
          </div>
          <Link viewTransition className="head-link" to="/jewellery">See all jewellery <Icon name="arrowRight" /></Link>
        </Reveal>
        {q.isPending ? <GridSkeleton /> : q.error ? <Failed error={q.error} retry={q.refetch} /> : <ProductGrid items={q.data.items} />}
      </section>

      <section className="band">
        <Reveal className="band-head">
          <span className="eyebrow">Fine Craft</span>
          <h2>Shop by jewellery</h2>
        </Reveal>
        <div className="cats">
          {CATEGORIES.map((c, i) => (
            <Reveal key={c} delay={i * 55}>
              <Link viewTransition to={`/jewellery?category=${c}`}>
                <ProductImage product={{ name: c, type: 'jewellery', category: c, ...SAMPLE[c] }} />
                <span className="cat-caption"><span>{cap(c)}</span><span className="cat-arrow" aria-hidden="true">→</span></span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      <div className="ask-wrap">
        <Reveal as="section" className="ask aurora">
          <div className="ask-gem">
            <GemCutout className="float" cut="oval" color="#f58a6c" />
          </div>
          <div>
            <span className="eyebrow">Private Sourcing</span>
            <h2>Looking for a particular stone?</h2>
            <p>Tell us the variety, carat range, cut and budget you have in mind. Our gemologists will source options directly and reply with photos and details.</p>
            <div className="row">
              <Link viewTransition className="btn light" to="/contact">Ask our concierge</Link>
              <Link viewTransition className="btn clear" to="/gems">Browse loose gems</Link>
            </div>
            {config.freeShippingOver > 0 && <p className="small">Complimentary insured delivery on orders over {money(config.freeShippingOver)}.</p>}
          </div>
        </Reveal>
      </div>
    </>
  );
}

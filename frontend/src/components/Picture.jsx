// Shows product photos, or a realistic 3D render until photos are uploaded.
import { useEffect, useRef, useState } from 'react';
import { lookKey, lookOf } from '../lib/cuts.js';
import ready from '../lib/stills.json';

const have = new Set(ready);
const made = new Map(); // renders made in this visit, for looks without a ready picture
let queue = Promise.resolve();
const render = (look, id, view) => {
  if (!made.has(id)) {
    const job = queue.catch(() => {}).then(async () => URL.createObjectURL(await (await import('../three/still.js')).renderStill(look, { view })));
    queue = job; made.set(id, job);
    job.catch(() => made.delete(id));
  }
  return made.get(id);
};

function useStill(look, view, wanted = true) {
  const id = `${lookKey(look)}-${view}`, isReady = have.has(id);
  const [url, setUrl] = useState(null);
  useEffect(() => {
    setUrl(null);
    if (isReady || !wanted) return;
    let live = true;
    const t = setTimeout(() => render(look, id, view).then((u) => live && setUrl(u)).catch(() => {}), 200);
    return () => { live = false; clearTimeout(t); };
  }, [id, wanted]); // eslint-disable-line react-hooks/exhaustive-deps
  return isReady ? (wanted ? `/stills/${id}.webp` : null) : url;
}

export function ProductImage({ product: p, index = 0, className = '', turn = false, style }) {
  const photo = p.images?.[index], look = lookOf(p);
  const [near, setNear] = useState(false);
  const main = useStill(look, 0, !photo), other = useStill(look, 1, !photo && turn && near);
  const second = photo ? (turn && p.images[1]) || null : other;
  return (
    <span className={`art ${className}`} style={{ '--tint': look.color, ...style }} onPointerEnter={turn ? () => setNear(true) : undefined}>
      {(photo || main) && <img src={photo || main} alt={p.name} loading="lazy" draggable="false" />}
      {second && <img className="second" src={second} alt="" draggable="false" />}
    </span>
  );
}

// A gem on its own, without a background
export const GemCutout = ({ cut, color, className = '', alt = '' }) => <img className={className} src={`/stills/cut-${cut}-${color.slice(1)}.webp`} alt={alt} draggable="false" />;

export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Viewer({ product }) {
  const canvas = useRef(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (calm()) return;
    let stop, gone = false;
    import('../three/live.js').then(({ startViewer }) => {
      if (gone) return;
      stop = startViewer(canvas.current, lookOf(product));
      setOn(true);
    }).catch(() => {}); // without WebGL the still picture simply stays
    return () => { gone = true; stop?.(); };
  }, [product._id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={`viewer ${on ? 'on' : ''}`} style={{ viewTransitionName: 'product-image' }}>
      <ProductImage product={product} />
      <canvas ref={canvas} tabIndex={on ? 0 : -1} aria-label={`3D view of ${product.name}. Drag, or use the left and right arrow keys, to turn it.`} role="img" />
      {on && <span className="hint">Drag to turn</span>}
    </div>
  );
}

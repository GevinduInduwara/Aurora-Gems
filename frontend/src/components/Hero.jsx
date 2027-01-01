import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { calm, GemCutout } from './Picture.jsx';

const COLORS = [
  ['Blue sapphire', '#1f49b8'],
  ['Padparadscha sapphire', '#f58a6c'],
  ['Ruby', '#c3133d'],
  ['Yellow sapphire', '#efb928'],
  ['Alexandrite', '#2f7f78'],
  ['Spinel', '#d83a66'],
];

export default function Hero({ available }) {
  const root = useRef(null), canvas = useRef(null), color = useRef(COLORS[0][1]);
  const [pick, setPick] = useState(COLORS[0]);
  const [live, setLive] = useState(false);
  const [step, setStep] = useState(0);
  const colors = COLORS.filter(([n]) => !available || available.has(n));
  color.current = pick[1];

  useEffect(() => {
    const el = root.current, html = document.documentElement;
    const progress = () => { const r = el.getBoundingClientRect(); return Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - window.innerHeight))); };
    const onScroll = () => {
      html.classList.toggle('on-hero', el.getBoundingClientRect().bottom > 90);
      const p = progress(); setStep(p < 0.16 ? 0 : p < 0.38 ? -1 : p < 0.64 ? 1 : p < 0.8 ? -1 : 2);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    let stop, gone = false;
    if (!calm()) {
      import('../three/live.js').then(({ startHero }) => {
        if (gone) return;
        stop = startHero(canvas.current, { getProgress: progress, getColor: () => color.current });
        setLive(true);
      }).catch(() => {});
    }
    return () => { gone = true; stop?.(); window.removeEventListener('scroll', onScroll); html.classList.remove('on-hero'); };
  }, []);

  const panel = (i) => ({ className: `hero-panel panel-${i} ${!live || step === i ? 'show' : ''}`, inert: live && step !== i });
  const activeChapter = step === 2 ? 2 : step === 1 ? 1 : 0;

  return (
    <section ref={root} className={`hero ${live ? 'live' : ''}`}>
      <div className="stage">
        <canvas ref={canvas} aria-hidden="true" />
        <GemCutout className="poster" cut="oval" color={pick[1]} />
        <div {...panel(0)}>
          <span className="hero-badge"><span className="hero-badge-dot" aria-hidden="true" />Fine Gemstones & Bespoke Settings</span>
          <h1><span><i>Jewellery that</i></span> <span><i>starts with</i></span> <span><i>the stone</i></span></h1>
          <p>Choose a finished piece, or discover a rare loose gem and let us craft the setting around it.</p>
          <div className="row">
            <Link viewTransition className="btn light" to="/jewellery">Shop jewellery</Link>
            <Link viewTransition className="btn clear" to="/gems">Browse loose gems</Link>
          </div>
          {colors.length > 1 && (
            <div className="swatches" role="group" aria-label="Change the stone">
              {colors.map((c) => <button key={c[0]} aria-pressed={c[0] === pick[0]} aria-label={c[0]} style={{ '--c': c[1] }} onClick={() => setPick(c)} />)}
              <Link viewTransition key={pick[0]} to={`/gems?stone=${encodeURIComponent(pick[0])}`}>{pick[0]} →</Link>
            </div>
          )}
        </div>
        {live && <>
          <div {...panel(1)}>
            <span className="hero-badge"><span className="hero-badge-dot" aria-hidden="true" />Chapter 02 · The Setting</span>
            <h2>Give it a setting</h2>
            <p>18K yellow gold, rose gold, white gold or silver. The metal transforms how a stone catches light, so take your time with it.</p>
            <Link viewTransition className="btn clear" to="/contact">Talk to us about a setting</Link>
          </div>
          <div {...panel(2)}>
            <span className="hero-badge"><span className="hero-badge-dot" aria-hidden="true" />Chapter 03 · The Piece</span>
            <h2>Then make it yours</h2>
            <p>Explore our finished rings, and turn every piece 360° in 3D before you choose.</p>
            <Link viewTransition className="btn light" to="/jewellery?category=rings">See the rings</Link>
          </div>
          <div className="hero-chapters" aria-hidden="true">
            {[0, 1, 2].map((c) => <span key={c} className={activeChapter === c ? 'on' : ''} />)}
          </div>
          <span className={`scroll-cue ${step === 0 ? 'show' : ''}`} aria-hidden="true">Scroll</span>
        </>}
      </div>
    </section>
  );
}

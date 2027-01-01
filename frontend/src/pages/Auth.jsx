import { useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { GemCutout } from '../components/Picture.jsx';
import { Alert, Field, useTitle } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { useStore } from '../lib/store.jsx';

// Only paths inside this site, so a crafted link cannot send people elsewhere after signing in.
const safeNext = (n) => (n && /^\/(?![/\\])/.test(n) ? n : '/account');

const SHOWCASE_GEMS = [
  { name: 'Padparadscha sapphire', cut: 'oval', color: '#f58a6c', note: 'Sunset lotus hues from Ratnapura' },
  { name: 'Blue sapphire', cut: 'cushion', color: '#1f49b8', note: 'Velvet royal Ceylon cornflower blue' },
  { name: 'Ruby', cut: 'oval', color: '#c3133d', note: 'Deep pigeon-blood fire & brilliance' },
  { name: 'Yellow sapphire', cut: 'emerald', color: '#efb928', note: 'Warm golden step-cut clarity' },
  { name: 'Alexandrite', cut: 'cushion', color: '#2f7f78', note: 'Rare colour-change twilight gem' },
];

function passwordScore(pw) {
  if (!pw) return 0;
  let s = 0;
  if (pw.length >= 8) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) s++;
  return Math.max(1, s);
}
const SCORE_LABELS = ['', 'Weak — add more variety', 'Fair — add numbers or capitals', 'Good password', 'Strong password'];

function PasswordStrength({ value }) {
  if (!value) return null;
  const score = passwordScore(value);
  return (
    <div className="pw-meter" data-score={score} aria-live="polite">
      <div className="pw-bars" aria-hidden="true"><i /><i /><i /><i /></div>
      <span>{SCORE_LABELS[score]}</span>
    </div>
  );
}

function useAuthForm(path, onDone, extra) {
  const [state, setState] = useState({});
  const submit = async (e) => {
    e.preventDefault();
    const body = { ...Object.fromEntries(new FormData(e.currentTarget)), ...extra };
    setState({ busy: true });
    try { onDone(await api(path, { method: 'POST', body })); setState({}); } catch (error) { setState({ error }); }
  };
  return { ...state, submit, err: state.error?.fields ?? {} };
}

export function AuthLayout() {
  const { pathname, search } = useLocation();
  const [gemIdx, setGemIdx] = useState(pathname === '/register' ? 1 : 0);
  const gem = SHOWCASE_GEMS[gemIdx];
  const nextGem = SHOWCASE_GEMS[(gemIdx + 1) % SHOWCASE_GEMS.length];
  const prevGem = SHOWCASE_GEMS[(gemIdx + SHOWCASE_GEMS.length - 1) % SHOWCASE_GEMS.length];
  const mode = pathname === '/register' ? 'register' : pathname === '/login' ? 'login' : 'other';
  const showSwitch = mode === 'login' || mode === 'register';

  return (
    <section className="auth-page">
      <aside className="auth-stage" style={{ '--auth-accent': gem.color }} aria-label="Aurora Atelier showcase">
        <div className="auth-stage-top">
          <span className="auth-pill"><span className="hero-badge-dot" aria-hidden="true" />Aurora Private Atelier</span>
        </div>

        <div className="auth-showcase">
          <div className="auth-orbit">
            <span className="auth-ring" aria-hidden="true" />
            <span className="auth-ring auth-ring-2" aria-hidden="true" />
            <span className="auth-aura" aria-hidden="true" />
            <GemCutout key={gem.name} className="auth-gem-main" cut={gem.cut} color={gem.color} />
            <GemCutout className="auth-gem-mini m1" cut={nextGem.cut} color={nextGem.color} />
            <GemCutout className="auth-gem-mini m2" cut={prevGem.cut} color={prevGem.color} />
          </div>
          <h2>Crafted in light,<br />set for a lifetime.</h2>
          <p key={gem.name} className="auth-gem-note">{gem.note}</p>
          <div className="auth-swatches" role="group" aria-label="Preview a gemstone">
            {SHOWCASE_GEMS.map((g, i) => (
              <button
                key={g.name}
                type="button"
                aria-label={g.name}
                aria-pressed={i === gemIdx}
                style={{ '--c': g.color }}
                onClick={() => setGemIdx(i)}
              />
            ))}
            <span>{gem.name}</span>
          </div>
        </div>

        <div className="auth-stage-perks">
          <div><strong>Saved wishlists</strong>Keep favourite stones &amp; rings together</div>
          <div><strong>Live tracking</strong>Follow orders from bench to doorstep</div>
          <div><strong>Direct concierge</strong>Inquire on any stone via WhatsApp in one tap</div>
        </div>
      </aside>

      <div className="auth-side">
        <div className="auth-card">
          {showSwitch && (
            <div className={`auth-switcher ${mode === 'register' ? 'is-register' : ''}`} role="tablist" aria-label="Authentication mode">
              <span className="auth-switcher-thumb" aria-hidden="true" />
              <Link to={`/login${search}`} className={mode === 'login' ? 'on' : ''} role="tab" aria-selected={mode === 'login'}>Sign in</Link>
              <Link to={`/register${search}`} className={mode === 'register' ? 'on' : ''} role="tab" aria-selected={mode === 'register'}>Create account</Link>
            </div>
          )}
          <div key={pathname} className="auth-panel-swap">
            <Outlet />
          </div>
        </div>
      </div>
    </section>
  );
}

export function Login() {
  useTitle('Sign in');
  const { user, setUser } = useStore();
  const [params] = useSearchParams();
  const form = useAuthForm('/auth/login', (r) => setUser(r.user));
  if (user) return <Navigate to={safeNext(params.get('next'))} replace />;
  const qs = params.toString() ? `?${params}` : '';

  return (
    <>
      <h1>Welcome back</h1>
      <p className="auth-sub">Sign in to view your saved pieces, orders, and delivery details.</p>
      <form className="auth-form" onSubmit={form.submit}>
        <Alert>{form.error?.message}</Alert>
        <Field label="Email address" name="email" type="email" autoComplete="email" placeholder="you@example.com" required error={form.err.email} />
        <Field label="Password" name="password" type="password" autoComplete="current-password" placeholder="Enter your password" required error={form.err.password} />
        <div className="auth-row-between">
          <span className="muted small">Protected with encrypted sessions</span>
          <Link className="small" to="/forgot-password">Forgot password?</Link>
        </div>
        <button className="btn primary wide" disabled={form.busy}>
          {form.busy && <span className="spinner" aria-hidden="true" />}
          {form.busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <div className="auth-foot">New to Aurora? <Link to={`/register${qs}`}>Create an account</Link></div>
    </>
  );
}

export function Register() {
  useTitle('Create an account');
  const { user, setUser } = useStore();
  const [params] = useSearchParams();
  const [pw, setPw] = useState('');
  const form = useAuthForm('/auth/register', (r) => setUser(r.user));
  if (user) return <Navigate to={safeNext(params.get('next'))} replace />;
  const qs = params.toString() ? `?${params}` : '';

  return (
    <>
      <h1>Join Aurora</h1>
      <p className="auth-sub">Create your account to save gemstones, curate your wishlist, and track orders.</p>
      <form className="auth-form" onSubmit={form.submit}>
        <Alert>{form.error?.message}</Alert>
        <Field label="Full name" name="name" autoComplete="name" placeholder="Your full name" required error={form.err.name} />
        <Field label="Email address" name="email" type="email" autoComplete="email" placeholder="you@example.com" required error={form.err.email} />
        <div className="stack" style={{ gap: '8px' }}>
          <Field
            label="Password"
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            minLength={8}
            required
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            error={form.err.password}
            hint={!pw ? 'Use at least 8 characters with letters and numbers' : undefined}
          />
          <PasswordStrength value={pw} />
        </div>
        <button className="btn primary wide" disabled={form.busy}>
          {form.busy && <span className="spinner" aria-hidden="true" />}
          {form.busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <div className="auth-foot">Already have an account? <Link to={`/login${qs}`}>Sign in</Link></div>
    </>
  );
}

export function Forgot() {
  useTitle('Reset your password');
  const [done, setDone] = useState('');
  const form = useAuthForm('/auth/forgot-password', (r) => setDone(r.message));

  return (
    <>
      <span className="eyebrow">Account Recovery</span>
      <h1>Reset your password</h1>
      <p className="auth-sub">Enter the email on your account and we will send a secure reset link.</p>
      <form className="auth-form" onSubmit={form.submit}>
        <Alert>{form.error?.message}</Alert>
        {done ? (
          <Alert kind="good">{done}</Alert>
        ) : (
          <>
            <Field label="Email address" name="email" type="email" autoComplete="email" placeholder="you@example.com" required error={form.err.email} />
            <button className="btn primary wide" disabled={form.busy}>
              {form.busy && <span className="spinner" aria-hidden="true" />}
              {form.busy ? 'Sending link…' : 'Send reset link'}
            </button>
          </>
        )}
      </form>
      <div className="auth-foot">Remembered it? <Link to="/login">Back to sign in</Link></div>
    </>
  );
}

export function Reset() {
  useTitle('Choose a new password');
  const { setUser } = useStore();
  const navigate = useNavigate();
  const [pw, setPw] = useState('');
  const token = useSearchParams()[0].get('token') ?? '';
  const form = useAuthForm('/auth/reset-password', (r) => { setUser(r.user); navigate('/account', { replace: true }); }, { token });

  if (token.length !== 64) {
    return (
      <div className="stack" style={{ textAlign: 'center', padding: '16px 0' }}>
        <h1>This link is incomplete</h1>
        <p className="muted">The password reset link may have expired or been cut short.</p>
        <Link className="btn primary wide" to="/forgot-password">Request a new link</Link>
      </div>
    );
  }

  return (
    <>
      <span className="eyebrow">Account Recovery</span>
      <h1>Choose a new password</h1>
      <p className="auth-sub">Create a strong new password for your Aurora account.</p>
      <form className="auth-form" onSubmit={form.submit}>
        <Alert>{form.error?.message}</Alert>
        <div className="stack" style={{ gap: '8px' }}>
          <Field
            label="New password"
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            minLength={8}
            required
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            error={form.err.password}
            hint={!pw ? 'At least 8 characters' : undefined}
          />
          <PasswordStrength value={pw} />
        </div>
        <button className="btn primary wide" disabled={form.busy}>
          {form.busy && <span className="spinner" aria-hidden="true" />}
          {form.busy ? 'Saving password…' : 'Save new password'}
        </button>
      </form>
      <div className="auth-foot"><Link to="/login">Back to sign in</Link></div>
    </>
  );
}

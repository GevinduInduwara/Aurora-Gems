import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Field, useTitle } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { useStore } from '../lib/store.jsx';

// Only paths inside this site, so a crafted link cannot send people elsewhere after signing in.
const safeNext = (n) => (n && /^\/(?![/\\])/.test(n) ? n : '/account');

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
const Shell = ({ title, form, children }) => <form className="wrap narrow stack" onSubmit={form.submit}><h1>{title}</h1><Alert>{form.error?.message}</Alert>{children}</form>;

export function Login() {
  useTitle('Sign in');
  const { user, setUser } = useStore();
  const [params] = useSearchParams();
  const form = useAuthForm('/auth/login', (r) => setUser(r.user));
  if (user) return <Navigate to={safeNext(params.get('next'))} replace />;
  return (
    <Shell title="Sign in" form={form}>
      <Field label="Email" name="email" type="email" autoComplete="email" required error={form.err.email} />
      <Field label="Password" name="password" type="password" autoComplete="current-password" required error={form.err.password} />
      <button className="btn" disabled={form.busy}>Sign in</button>
      <p><Link to="/forgot-password">Forgot your password?</Link></p>
      <p>New here? <Link to={`/register?${params}`}>Create an account</Link></p>
    </Shell>
  );
}
export function Register() {
  useTitle('Create an account');
  const { user, setUser } = useStore();
  const [params] = useSearchParams();
  const form = useAuthForm('/auth/register', (r) => setUser(r.user));
  if (user) return <Navigate to={safeNext(params.get('next'))} replace />;
  return (
    <Shell title="Create an account" form={form}>
      <Field label="Full name" name="name" autoComplete="name" required error={form.err.name} />
      <Field label="Email" name="email" type="email" autoComplete="email" required error={form.err.email} />
      <Field label="Password" name="password" type="password" autoComplete="new-password" minLength={8} required error={form.err.password} hint="At least 8 characters" />
      <button className="btn" disabled={form.busy}>Create account</button>
      <p>Already have an account? <Link to={`/login?${params}`}>Sign in</Link></p>
    </Shell>
  );
}
export function Forgot() {
  useTitle('Reset your password');
  const [done, setDone] = useState('');
  const form = useAuthForm('/auth/forgot-password', (r) => setDone(r.message));
  return (
    <Shell title="Reset your password" form={form}>
      {done ? <Alert kind="good">{done}</Alert> : <>
        <p>Enter your email and we will send you a link to choose a new password.</p>
        <Field label="Email" name="email" type="email" autoComplete="email" required error={form.err.email} />
        <button className="btn" disabled={form.busy}>Send link</button></>}
    </Shell>
  );
}
export function Reset() {
  useTitle('Choose a new password');
  const { setUser } = useStore();
  const navigate = useNavigate();
  const token = useSearchParams()[0].get('token') ?? '';
  const form = useAuthForm('/auth/reset-password', (r) => { setUser(r.user); navigate('/account', { replace: true }); }, { token });
  if (token.length !== 64) return <div className="empty"><h1>This link is incomplete</h1><Link className="btn" to="/forgot-password">Request a new link</Link></div>;
  return (
    <Shell title="Choose a new password" form={form}>
      <Field label="New password" name="password" type="password" autoComplete="new-password" minLength={8} required error={form.err.password} hint="At least 8 characters" />
      <button className="btn" disabled={form.busy}>Save password</button>
    </Shell>
  );
}

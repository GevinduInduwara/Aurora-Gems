import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { cap, CATEGORIES } from '../lib/format.js';
import { useStore } from '../lib/store.jsx';
import { Icon } from './ui.jsx';

export function Toast() {
  const { toast } = useStore();
  return <div className="toast-area" role="status">{toast && <p className="toast" key={toast.text}>{toast.text}{toast.link && <Link to={toast.link.to}>{toast.link.text}</Link>}</p>}</div>;
}

export default function Layout() {
  const { user, count, config } = useStore();
  const { store } = config;
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [location]);

  const search = (e) => {
    e.preventDefault();
    const q = new FormData(e.currentTarget).get('q').trim();
    if (q) navigate(`/search?q=${encodeURIComponent(q)}`);
  };
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className={`top ${location.pathname === '/' ? 'home' : ''}`}>
        <button className="iconbtn menu-toggle" aria-expanded={open} aria-controls="nav" aria-label="Menu" onClick={() => setOpen(!open)}><Icon name={open ? 'close' : 'menu'} /></button>
        <Link viewTransition to="/" className="brand">{store.name}</Link>
        <nav id="nav" className={open ? 'open' : ''} aria-label="Main">
          <NavLink viewTransition to="/jewellery">Jewellery</NavLink>
          <NavLink viewTransition to="/gems">Loose gems</NavLink>
          <NavLink viewTransition to="/contact">Contact</NavLink>
          <form role="search" onSubmit={search}>
            <input name="q" type="search" aria-label="Search the shop" placeholder="Search" maxLength={80} />
            <button className="iconbtn" aria-label="Search"><Icon name="search" /></button>
          </form>
        </nav>
        <div className="tools">
          <Link className="iconbtn" to={user ? '/account' : '/login'} aria-label={user ? 'Your account' : 'Sign in'}><Icon name="user" /></Link>
          <Link className="iconbtn" to="/bag" aria-label={`Bag, ${count} item${count === 1 ? '' : 's'}`}><span id="bag-icon"><Icon name="bag" /></span>{count > 0 && <span key={count} className="count">{count}</span>}</Link>
        </div>
      </header>
      <main id="main"><Outlet /></main>
      <footer className="foot aurora">
        <div>
          <p className="brand">{store.name}</p>
          {store.address && <p>{store.address}</p>}
          {store.phone && <p><a href={`tel:${store.phone.replace(/\s/g, '')}`}>{store.phone}</a></p>}
          {store.email && <p><a href={`mailto:${store.email}`}>{store.email}</a></p>}
        </div>
        <nav aria-label="Jewellery"><h2>Jewellery</h2>{CATEGORIES.map((c) => <Link viewTransition key={c} to={`/jewellery?category=${c}`}>{cap(c)}</Link>)}</nav>
        <nav aria-label="Help"><h2>Help</h2><Link to="/order">Track an order</Link><Link to="/contact">Contact us</Link><Link to="/account">Your account</Link>{user?.role === 'admin' && <Link to="/admin">Shop admin</Link>}</nav>
      </footer>
    </>
  );
}

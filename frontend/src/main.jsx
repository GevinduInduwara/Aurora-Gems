import '@fontsource/marcellus/400.css';
import '@fontsource-variable/figtree/wght.css';
import './styles.css';
import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter, createRoutesFromElements, Link, Navigate, Outlet, Route, RouterProvider, ScrollRestoration, useLocation } from 'react-router-dom';
import Layout, { Toast } from './components/Layout.jsx';
import { Empty, Loading } from './components/ui.jsx';
import { StoreProvider, useStore } from './lib/store.jsx';
import Account from './pages/Account.jsx';
import { AuthLayout, Forgot, Login, Register, Reset } from './pages/Auth.jsx';
import Bag from './pages/Bag.jsx';
import Checkout from './pages/Checkout.jsx';
import Contact from './pages/Contact.jsx';
import Home from './pages/Home.jsx';
import Order from './pages/Order.jsx';
import Product from './pages/Product.jsx';
import Shop from './pages/Shop.jsx';

const Admin = lazy(() => import('./pages/admin/Admin.jsx'));
const client = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: (n, e) => n < 2 && !(e.status >= 400 && e.status < 500) } },
});

// The API enforces access too; this only decides which page to show.
function Guard({ admin }) {
  const { user, userLoading } = useStore();
  const { pathname } = useLocation();
  if (userLoading) return <Loading />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(pathname)}`} replace />;
  if (admin && user.role !== 'admin') return <Navigate to="/" replace />;
  return <Outlet />;
}

const Root = () => (
  <>
    <ScrollRestoration />
    <Suspense fallback={<Loading />}><Outlet /></Suspense>
    <Toast />
  </>
);

const router = createBrowserRouter(createRoutesFromElements(
  <Route element={<Root />}>
    <Route element={<Guard admin />}><Route path="/admin/*" element={<Admin />} /></Route>
    <Route element={<Layout />}>
      <Route index element={<Home />} />
      <Route path="/jewellery" element={<Shop key="j" type="jewellery" />} />
      <Route path="/gems" element={<Shop key="g" type="gem" />} />
      <Route path="/search" element={<Shop key="s" />} />
      <Route path="/product/:slug" element={<Product />} />
      <Route path="/bag" element={<Bag />} />
      <Route path="/checkout" element={<Checkout />} />
      <Route path="/order/:number?" element={<Order />} />
      <Route path="/contact" element={<Contact />} />
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<Forgot />} />
        <Route path="/reset-password" element={<Reset />} />
      </Route>
      <Route element={<Guard />}><Route path="/account/:tab?" element={<Account />} /></Route>
      <Route path="*" element={<Empty title="We could not find that page"><Link className="btn" to="/">Back to the shop</Link></Empty>} />
    </Route>
  </Route>
));

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <StoreProvider><RouterProvider router={router} /></StoreProvider>
    </QueryClientProvider>
  </StrictMode>
);

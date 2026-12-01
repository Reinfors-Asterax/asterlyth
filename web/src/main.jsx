import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import { ensurePopoverPolyfill } from './lib/topLayer';

ensurePopoverPolyfill();

const LandingPage = lazy(() => import('./pages/LandingPage.jsx'));
const LegalPage = lazy(() => import('./pages/LegalPage.jsx'));
const App = lazy(() => import('./App.jsx'));
const VerifyPage = lazy(() => import('./pages/VerifyPage.jsx'));
const AdminPortalPage = lazy(() => import('./pages/AdminPortalPage.jsx'));

const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
const injectedView = typeof document !== 'undefined'
  ? document.querySelector('meta[name="asterlyth-view"]')?.getAttribute('content')
  : null;

function renderRoute() {
  if (injectedView === 'admin-portal') return <AdminPortalPage />;
  if (pathname.startsWith('/verify')) return <VerifyPage />;
  if (pathname.startsWith('/dashboard')) return <App />;
  if (pathname.startsWith('/privacy')) return <LegalPage doc="privacy" />;
  if (pathname.startsWith('/terms')) return <LegalPage doc="terms" />;
  return <LandingPage />;
}

const Fallback = (
  <div className="min-h-screen flex items-center justify-center bg-zinc-50 dark:bg-zinc-950 text-zinc-500 dark:text-zinc-400 text-xs font-medium">
    Loading ASTERLYTH...
  </div>
);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Suspense fallback={Fallback}>
      {renderRoute()}
    </Suspense>
  </React.StrictMode>
);

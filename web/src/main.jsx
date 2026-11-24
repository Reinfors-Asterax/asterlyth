import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import { ensurePopoverPolyfill } from './lib/topLayer';

ensurePopoverPolyfill();

const LandingPage = lazy(() => import('./pages/LandingPage.jsx'));
const App = lazy(() => import('./App.jsx'));
const VerifyPage = lazy(() => import('./pages/VerifyPage.jsx'));

const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
const Page = pathname.startsWith('/verify')
  ? VerifyPage
  : pathname.startsWith('/dashboard')
    ? App
    : LandingPage;

const Fallback = (
  <div className="min-h-screen flex items-center justify-center bg-neutral-100 dark:bg-neutral-950 text-neutral-500 dark:text-neutral-400 text-sm">
    Loading ASTGAT...
  </div>
);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Suspense fallback={Fallback}>
      <Page />
    </Suspense>
  </React.StrictMode>
);

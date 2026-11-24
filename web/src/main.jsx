import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import { ensurePopoverPolyfill } from './lib/topLayer';

ensurePopoverPolyfill();

const App = lazy(() => import('./App.jsx'));
const VerifyPage = lazy(() => import('./pages/VerifyPage.jsx'));

const isVerifyRoute = typeof window !== 'undefined' && window.location.pathname.startsWith('/verify');

const Fallback = (
  <div className="min-h-screen flex items-center justify-center bg-neutral-100 dark:bg-neutral-950 text-neutral-500 dark:text-neutral-400 text-sm">
    Loading ASTGAT...
  </div>
);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Suspense fallback={Fallback}>
      {isVerifyRoute ? <VerifyPage /> : <App />}
    </Suspense>
  </React.StrictMode>
);

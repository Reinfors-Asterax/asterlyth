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

class RouteErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 px-4 text-center">
          <p className="text-sm font-medium">Something went wrong loading this view.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-3 py-1.5 rounded-md text-xs font-medium bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 cursor-pointer"
          >
            Reload page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <RouteErrorBoundary>
      <Suspense fallback={Fallback}>
        {renderRoute()}
      </Suspense>
    </RouteErrorBoundary>
  </React.StrictMode>
);

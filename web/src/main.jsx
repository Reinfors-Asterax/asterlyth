import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import { ensurePopoverPolyfill } from './lib/topLayer';
import { PageLoader } from './components/PageLoader.jsx';

ensurePopoverPolyfill();

const LandingPage = lazy(() => import('./pages/LandingPage.jsx'));
const LegalPage = lazy(() => import('./pages/LegalPage.jsx'));
const DocsPage = lazy(() => import('./pages/DocsPage.jsx'));
const SecurityPage = lazy(() => import('./pages/SecurityPage.jsx'));
const App = lazy(() => import('./App.jsx'));
const VerifyPage = lazy(() => import('./pages/VerifyPage.jsx'));

const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';

function renderRoute() {
  if (pathname.startsWith('/verify')) return <VerifyPage />;
  if (pathname.startsWith('/dashboard') || pathname.startsWith('/login') || pathname.startsWith('/signup')) return <App />;
  if (pathname.startsWith('/docs')) return <DocsPage />;
  if (pathname.startsWith('/security')) return <SecurityPage />;
  if (pathname.startsWith('/privacy')) return <LegalPage doc="privacy" />;
  if (pathname.startsWith('/terms')) return <LegalPage doc="terms" />;
  return <LandingPage />;
}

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
      <Suspense fallback={<PageLoader />}>
        {renderRoute()}
      </Suspense>
    </RouteErrorBoundary>
  </React.StrictMode>
);

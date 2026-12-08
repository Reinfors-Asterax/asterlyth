import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import { ensurePopoverPolyfill } from './lib/topLayer';
import { PageLoader } from './components/PageLoader.jsx';

ensurePopoverPolyfill();

const AdminPortalPage = lazy(() => import('./pages/AdminPortalPage.jsx'));

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Suspense fallback={<PageLoader />}>
      <AdminPortalPage />
    </Suspense>
  </React.StrictMode>
);

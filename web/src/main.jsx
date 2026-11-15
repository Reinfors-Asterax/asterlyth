import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import VerifyPage from './pages/VerifyPage.jsx';
import './index.css';

const savedTheme = typeof localStorage !== 'undefined' ? localStorage.getItem('astgat_theme') : null;
const initialTheme = savedTheme === 'light' ? 'light' : 'dark';
if (typeof document !== 'undefined') {
  document.documentElement.classList.toggle('dark', initialTheme === 'dark');
}

const isVerifyRoute = typeof window !== 'undefined' && window.location.pathname.startsWith('/verify');

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {isVerifyRoute ? <VerifyPage /> : <App />}
  </React.StrictMode>
);

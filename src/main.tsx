import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// Register PWA Service Worker for full Offline support on iOS / Android / Desktop.
// Skip registration when running as standalone single-file HTML (__INLINE_ASSETS__ or file://).
if (
  'serviceWorker' in navigator &&
  import.meta.env.PROD &&
  window.location.protocol !== 'file:' &&
  !(window as { __INLINE_ASSETS__?: unknown }).__INLINE_ASSETS__
) {
  window.addEventListener('load', () => {
    const base = (import.meta.env.BASE_URL as string | undefined) || './';
    const swUrl = `${base.endsWith('/') ? base : `${base}/`}sw.js`;
    navigator.serviceWorker.register(swUrl).catch((err) => {
      console.warn('SW registration skipped:', err);
    });
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

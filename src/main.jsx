import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './index.css';
import './theme.js';
import { bootstrap } from './sync.js';

// بنتأكد من الحساب وبنحمّل بياناته قبل أول رسم، عشان الشاشات تلاقي الداتا موجودة
bootstrap()
  .catch(() => ({ state: 'out', user: null }))
  .then((session) => {
    createRoot(document.getElementById('root')).render(
      <React.StrictMode>
        <App session={session} />
      </React.StrictMode>
    );
  });

// Register the PWA service worker in production (HTTPS or localhost only).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.error('CareMate service worker registration failed:', error);
    });
  });
}

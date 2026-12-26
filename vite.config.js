import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { handleAI, loadEnv } from './server/ai.js';
import { handleAuth } from './server/auth.js';
import { handleData } from './server/data.js';

loadEnv();

// نفس المسارات شغالة في التطوير (npm run dev) والمعاينة (npm run preview) والإنتاج (server.js)
const api = {
  name: 'caremate-api',
  configureServer: (s) => {
    s.middlewares.use('/api/ai', handleAI);
    s.middlewares.use('/api/auth', handleAuth);
    s.middlewares.use('/api/data', handleData);
  },
  configurePreviewServer: (s) => {
    s.middlewares.use('/api/ai', handleAI);
    s.middlewares.use('/api/auth', handleAuth);
    s.middlewares.use('/api/data', handleData);
  },
};

export default defineConfig({ plugins: [react(), api] });

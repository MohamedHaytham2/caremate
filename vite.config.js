import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { handleAI, loadEnv } from './server/ai.js';

loadEnv();

// نفس مسار /api/ai شغال في التطوير (npm run dev) والمعاينة (npm run preview)
const ai = {
  name: 'caremate-ai',
  configureServer: (s) => { s.middlewares.use('/api/ai', handleAI); },
  configurePreviewServer: (s) => { s.middlewares.use('/api/ai', handleAI); },
};

export default defineConfig({ plugins: [react(), ai] });

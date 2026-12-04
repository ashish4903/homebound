import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { handler as alertsHandler } from './api/alerts.js';

// Runs the real api/alerts.js in development, so the browser gets the same
// trimmed list as in production.
const alertsDev = {
  name: 'homebound-alerts-dev',
  configureServer(server) {
    server.middlewares.use('/api/alerts', async (req, res) => {
      const r = await alertsHandler(new Request('http://localhost/api/alerts'));
      res.statusCode = r.status;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(await r.text());
    });
  },
};

// In development, /api/feed is proxied straight to the Port Authority feed.
// In production, Vercel serves api/feed.js on the same path.
export default defineConfig({
  plugins: [react(), alertsDev],
  server: {
    proxy: {
      '/api/feed': {
        target: 'https://www.panynj.gov',
        changeOrigin: true,
        rewrite: () => '/bin/portauthority/ridepath.json',
      },
    },
  },
  test: {
    include: ['src/**/*.test.js', 'api/**/*.test.js'],
  },
});

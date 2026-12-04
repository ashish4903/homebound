import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development, /api/feed is proxied straight to the Port Authority feed.
// In production, Vercel serves api/feed.js on the same path.
export default defineConfig({
  plugins: [react()],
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

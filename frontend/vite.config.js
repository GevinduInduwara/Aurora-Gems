import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The browser only ever talks to one address; /api and /uploads are passed to the backend.
const target = process.env.API_PROXY || 'http://localhost:5050';
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true, proxy: { '/api': target, '/uploads': target } },
});

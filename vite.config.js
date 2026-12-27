import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  server: {
    host: '127.0.0.1',
    port: 5180,
    strictPort: true,
    allowedHosts: ['ibooth.arwndoprtma.space.test', 'ibooth.arwndoprtma.space', '127.0.0.1', 'localhost'],
    proxy: {
      '/share': {
        target: 'https://socbgejsxizzltbmiebd.supabase.co',
        changeOrigin: true,
        xfwd: true,
        rewrite: (path) => {
          const newPath = path.replace(/^\/share/, '/functions/v1/share');
          return newPath.includes('?') ? newPath + '&local=1' : newPath + '?local=1';
        }
      }
    }
  },
  plugins: [
    {
      name: 'spa-license-route',
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          const path = (req.url || '').split('?')[0];
          const accept = String(req.headers.accept || '');
          const isDocumentRequest = accept.includes('text/html');
          if (isDocumentRequest && (path === '/license' || path === '/license/' || path === '/LICENSE')) {
            req.url = '/';
          }
          next();
        });
      },
    },
    react(),
  ],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/ },
            { name: 'vendor-motion', test: /node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/ },
            { name: 'vendor-supabase', test: /node_modules[\\/]@supabase[\\/]/ },
          ],
        },
      },
    },
  },
});

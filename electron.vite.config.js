import { resolve } from 'path';
import { defineConfig, externalizeDepsPlugin } from 'electron-vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        input: resolve(__dirname, 'electron/main/index.js')
      }
    }
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        input: resolve(__dirname, 'electron/preload/index.js')
      }
    }
  },
  renderer: {
    root: '.',
    build: {
      rolldownOptions: {
        input: resolve(__dirname, 'index.html'),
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
    server: {
      host: '127.0.0.1',
      port: 5180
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
      react()
    ]
  }
});

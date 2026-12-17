import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const STATIC_SUBAPPS = /^\/(dsa|dsd|ee-lab|ec-lab|ph-lab|ch-lab)\/?(\?.*)?$/;

function staticSubAppsPlugin() {
  const rewrite = (req, _res, next) => {
    if (req.url && STATIC_SUBAPPS.test(req.url)) {
      const [pathname, query = ''] = req.url.split('?');
      const clean = pathname.endsWith('/') ? `${pathname}index.html` : `${pathname}/index.html`;
      req.url = query ? `${clean}?${query}` : clean;
    }
    next();
  };
  return {
    name: 'bithub-static-subapps',
    configureServer(server) {
      server.middlewares.use(rewrite);
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite);
    },
  };
}

/**
 * Vite Configuration — BitHub Landing Page
 *
 * Production optimizations:
 * - base: './' ensures all asset paths are relative (works in any subdirectory)
 * - CSS and JS are automatically minified in production builds
 * - Asset inlining for small files (< 4KB) reduces HTTP requests
 * - Source maps disabled in production for smaller bundle size
 */
export default defineConfig({
  plugins: [react(), staticSubAppsPlugin()],

  /* Relative base path for flexible deployment */
  base: './',

  build: {
    /* Output to dist/ directory */
    outDir: 'dist',

    /* Inline assets smaller than 4KB */
    assetsInlineLimit: 4096,

    /* Disable source maps in production */
    sourcemap: false,

    /* Rollup options for optimized chunks */
    rollupOptions: {
      output: {
        /* Organize output by type */
        assetFileNames: 'assets/[name]-[hash][extname]',
        chunkFileNames: 'assets/[name]-[hash].js',
        entryFileNames: 'assets/[name]-[hash].js',
        /* Advanced Code Splitting */
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react')) return 'react-vendor';
            if (id.includes('katex')) return 'katex-vendor';
            if (id.includes('canvas-confetti')) return 'utils-vendor';
            return 'vendor';
          }
        }
      },
    },

    /* Minification (uses Vite default — oxc in v8+) */

    /* Target modern browsers */
    target: 'es2020',
  },

  server: {
    /* Dev server port */
    port: 3000,
    host: '0.0.0.0',
    open: true,
    allowedHosts: true,
    /* Proxy backend requests to bypass PNA popup and CORS */
    proxy: {
      '/api': {
        target: process.env.VITE_BACKEND_URL || 'http://localhost:3001',
        changeOrigin: true
      },
      '/v2': {
        target: process.env.VITE_V2_BACKEND_URL || 'http://localhost:3002',
        changeOrigin: true
      },
      '/study-material': {
        target: process.env.VITE_BACKEND_URL || 'http://localhost:3001',
        changeOrigin: true
      },
      '/dev-root': {
        target: process.env.VITE_BACKEND_URL || 'http://localhost:3001',
        changeOrigin: true
      }
    }
  },
});

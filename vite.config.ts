import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const BUILD = String(Date.now());

export default defineConfig({
  plugins: [
    react(),
    // version.json lets an open app notice that a newer build was published.
    { name: 'version-file', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD }) }); } },
  ],
  define: { __BUILD__: JSON.stringify(BUILD) },
  base: './',
  build: {
    rollupOptions: {
      output: {
        // Separate long-lived chunks so a data or UI change doesn't re-download everything.
        manualChunks(id) {
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react';
          if (id.includes('/src/data/catalog.json')) return 'catalog';
        },
      },
    },
  },
});

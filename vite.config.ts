import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const BUILD = String(Date.now());

export default defineConfig({
  plugins: [
    react(),
    // version.json lets an open app notice that a newer build was published.
    // Research notes stay in the data file for us, but aren't shipped to phones.
    {
      name: 'slim-noodles',
      transform(code, id) {
        if (!id.endsWith('/src/data/noodles.json')) return null;
        const rows = JSON.parse(code) as Record<string, unknown>[];
        for (const r of rows) delete r.notes;
        return { code: JSON.stringify(rows), map: null };
      },
      enforce: 'pre',
    },
    { name: 'version-file', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD }) }); } },
  ],
  define: { __BUILD__: JSON.stringify(BUILD) },
  base: '/',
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

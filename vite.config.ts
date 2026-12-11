import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';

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
    // precache.json lists the app's code and data files, so the service worker can save all of them
    // for offline use, including screens the person hasn't opened yet.
    {
      name: 'precache-list',
      generateBundle(_opts, bundle) {
        const files = Object.keys(bundle).filter((f) => /\.(js|css|woff2?)$/.test(f)).map((f) => `/${f}`);
        this.emitFile({ type: 'asset', fileName: 'precache.json', source: JSON.stringify({ files }) });
      },
    },
    { name: 'version-file', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD }) }); } },
    // The weekly alert run on the server reads shelf price history to spot price drops.
    { name: 'history-file', generateBundle() { this.emitFile({ type: 'asset', fileName: 'price-history.json', source: readFileSync('src/data/history.json', 'utf8') }); } },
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
          // Noodle data changes often; keep it apart so a data update doesn't re-download the app code.
          if (id.includes('/src/data/')) return 'data';
        },
      },
    },
  },
});

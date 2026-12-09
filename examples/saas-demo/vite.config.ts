import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// A plain React SPA — deliberately NOT library mode. It imports
// `@code-sherpas/pharos-react` through the package `exports`: from the
// workspace's dist/ under `pnpm dev:demo`, and from the tarball `pnpm pack`
// makes under scripts/consumer-e2e.sh (scripts/packed-consumer.sh) — never
// from the library source.
export default defineConfig({
  plugins: [react()],
  server: { port: 4173, strictPort: true },
  preview: { port: 4173, strictPort: true },
});

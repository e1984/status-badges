import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Set BASE_PATH when hosting under a sub-path, e.g. BASE_PATH=/status-badges/ for GitHub Pages.
const base = process.env.BASE_PATH ?? '/';
const POLICY = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'";
let outDir = 'dist';

/** Changes whenever any badge picture does */
const badges = resolve(__dirname, 'public/badges');
const hash = createHash('sha256');
if (existsSync(badges)) for (const f of readdirSync(badges).sort()) hash.update(readFileSync(resolve(badges, f)));
const artVersion = hash.digest('hex').slice(0, 8);

export default defineConfig({
  base,
  define: { __ART__: JSON.stringify(artVersion) },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'content-security-policy',
      apply: 'build',
      transformIndexHtml: { order: 'post', handler: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY }, injectTo: 'head-prepend' }] },
    },
    {
      name: 'manifest-base-path',
      apply: 'build',
      configResolved(config) { outDir = resolve(config.root, config.build.outDir); },
      closeBundle() {
        const file = resolve(outDir, 'manifest.json');
        if (!existsSync(file)) return;
        const m = JSON.parse(readFileSync(file, 'utf8'));
        const at = (p: string) => base + p.replace(/^\//, '');
        m.icon = at(m.icon);
        m.background_url = at(m.background_url);
        m.action.icon = at(m.action.icon);
        m.action.popover = at(m.action.popover);
        writeFileSync(file, JSON.stringify(m, null, 2));
      },
    },
  ],
  // Owlbear Rodeo loads the extension from another origin.
  server: { cors: true },
  preview: { cors: true },
  build: { rollupOptions: { input: { main: resolve(__dirname, 'index.html'), background: resolve(__dirname, 'background.html') } } },
  test: { include: ['test/**/*.test.ts'] },
});

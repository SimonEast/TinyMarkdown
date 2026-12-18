import { defineConfig } from 'vite';
import { pkgVersionPlugin } from './scripts/vite-pkg-version.ts';

/**
 * Static site build configuration for the TinyMarkdown GitHub Pages showcase
 * and embedded interactive playground.
 *
 * Uses relative asset paths (`base: './'`) so the built bundle in `dist-site/`
 * works seamlessly on GitHub Pages project URLs (`/TinyMarkdown/`), custom
 * domains, and local static previews without affecting the library build (`dist/`).
 */
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist-site',
    emptyOutDir: true,
    sourcemap: false,
  },
  plugins: [pkgVersionPlugin()],
});

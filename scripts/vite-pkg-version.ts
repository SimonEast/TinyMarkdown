import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

const DEFAULT_PACKAGE_JSON_PATH = resolve(import.meta.dirname, '../package.json');

/**
 * Vite `transformIndexHtml` plugin that injects `package.json`'s `version` into
 * `index.html` by replacing `%PKG_VERSION%` tokens with `v<version>`.
 *
 * Used by both `vite.config.ts` (dev server & headless UI tests) and
 * `vite.site.config.ts` (`npm run build:site`) so version pills stay in sync
 * automatically across releases with zero runtime JavaScript.
 *
 * Example:
 * `plugins: [pkgVersionPlugin()]` → replaces `%PKG_VERSION%` with `v1.0.0`
 */
export function pkgVersionPlugin(pkgPath = DEFAULT_PACKAGE_JSON_PATH): Plugin {
  return {
    name: 'tinymarkdown-pkg-version',
    transformIndexHtml(html) {
      const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as { version: string };
      return html.replaceAll('%PKG_VERSION%', `v${pkg.version}`);
    },
  };
}

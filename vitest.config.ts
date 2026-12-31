import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vitest/config';

// Disable interactive TTY ticker when running under CI or when --no-color is passed (clean agent mode)
const isCleanMode = Boolean(process.env.CI) || process.argv.includes('--no-color');
const isCoverage =
  process.argv.some((arg) => arg === '--coverage' || arg.startsWith('--coverage=')) ||
  process.env.npm_lifecycle_event === 'test:coverage';

export default defineConfig({
  resolve: {
    alias: {
      // Longer subpath aliases must precede the bare package alias so Vite/Vitest matches them first.
      'tinymkdown/presets': fileURLToPath(
        new URL('./src/presets/index.ts', import.meta.url),
      ),
      'tinymkdown/streaming': fileURLToPath(
        new URL('./src/streaming/index.ts', import.meta.url),
      ),
      tinymkdown: fileURLToPath(
        new URL('./src/index.ts', import.meta.url),
      ),
    },
  },
  test: {
    env: isCoverage ? { VITEST_COVERAGE: '1' } : undefined,
    reporters: [
      ['default', { isTTY: !isCleanMode }],
    ],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/tests/**'],
    },
  },
});

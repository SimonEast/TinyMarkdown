import { defineConfig, type Plugin } from 'vite';
import { resolve } from 'node:path';
import { generateBundledDeclarations } from './scripts/bundle-dts.ts';
import { pkgVersionPlugin } from './scripts/vite-pkg-version.ts';

const entries = {
  index: resolve(import.meta.dirname, 'src/index.ts'),
  presets: resolve(import.meta.dirname, 'src/presets/index.ts'),
  streaming: resolve(import.meta.dirname, 'src/streaming/index.ts'),
};

/**
 * Emits self-contained, rolled-up `.d.ts` and `.d.cts` declaration bundles
 * for each library entry point at the end of `vite build`.
 */
function bundleDtsPlugin(): Plugin {
  let emitted = false;
  return {
    name: 'tinymarkdown-bundle-dts',
    apply: 'build',
    closeBundle() {
      if (emitted) return;
      emitted = true;
      generateBundledDeclarations({
        tsconfigPath: resolve(import.meta.dirname, 'tsconfig.json'),
        outDir: resolve(import.meta.dirname, 'dist'),
        entries,
      });
    },
  };
}

export default defineConfig({
  build: {
    lib: {
      entry: entries,
      name: 'TinyMarkdown',
      formats: ['es', 'cjs'],
      fileName: (format, entryName) => `${entryName}.${format === 'es' ? 'js' : 'cjs'}`,
    },
    rollupOptions: {
      external: [],
    },
    sourcemap: true,
  },
  plugins: [bundleDtsPlugin(), pkgVersionPlugin()],
});

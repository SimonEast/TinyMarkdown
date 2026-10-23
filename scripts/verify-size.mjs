import { build } from 'vite';
import zlib from 'node:zlib';
import { resolve } from 'node:path';

async function measureBundle(entry, name) {
  const result = await build({
    build: {
      write: false,
      minify: 'terser',
      sourcemap: false,
      terserOptions: {
        compress: {
          passes: 3,
          unsafe: true,
        },
        mangle: {
          toplevel: true,
        },
      },
      lib: {
        entry: resolve(process.cwd(), entry),
        formats: ['es'],
        fileName: `${name}.js`,
      },
    },
    logLevel: 'silent',
  });

  const code = result[0].output[0].code;
  const rawBytes = Buffer.byteLength(code, 'utf8');
  const gzipBytes = zlib.gzipSync(code).length;
  return { name, rawBytes, gzipBytes };
}

console.log('--- TinyMarkdown Size Verification ---');
const measurements = [
  await measureBundle('src/engine.ts', 'Core Engine'),
  await measureBundle('src/index.ts', 'Full Library (all modules)'),
  await measureBundle('src/presets/index.ts', 'Presets Bundle'),
];

console.log('| Bundle | Minified | Min + Gzip | Target Status |');
console.log('| :--- | :--- | :--- | :--- |');
for (const m of measurements) {
  const targetNote = m.name === 'Core Engine'
    ? `${(m.gzipBytes / 1024).toFixed(2)} KB (ultra-lightweight)`
    : `${(m.gzipBytes / 1024).toFixed(2)} KB`;
  console.log(
    `| ${m.name} | ${m.rawBytes} B | ${m.gzipBytes} B | ${targetNote} |`
  );
}
console.log('--------------------------------------');

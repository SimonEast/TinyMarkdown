import { build } from 'vite';
import zlib from 'node:zlib';
import { resolve, basename } from 'node:path';
import fs from 'node:fs';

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

// Measure individual modules and generate demo/build-stats.json
const modulesDir = resolve(process.cwd(), 'src/modules');
const moduleFiles = fs.readdirSync(modulesDir).filter((f) => f.endsWith('.ts') && !f.includes('test'));
const moduleStats = {};

for (const file of moduleFiles) {
  const modName = basename(file, '.ts');
  const stat = await measureBundle(`src/modules/${file}`, modName);
  moduleStats[modName] = {
    rawBytes: stat.rawBytes,
    gzipBytes: stat.gzipBytes,
  };
}

const buildStats = {
  updatedAt: new Date().toISOString(),
  bundles: {
    core: { rawBytes: measurements[0].rawBytes, gzipBytes: measurements[0].gzipBytes },
    full: { rawBytes: measurements[1].rawBytes, gzipBytes: measurements[1].gzipBytes },
    presets: { rawBytes: measurements[2].rawBytes, gzipBytes: measurements[2].gzipBytes },
  },
  modules: moduleStats,
};

const demoDir = resolve(process.cwd(), 'demo');
if (!fs.existsSync(demoDir)) {
  fs.mkdirSync(demoDir, { recursive: true });
}
fs.writeFileSync(
  resolve(demoDir, 'build-stats.json'),
  JSON.stringify(buildStats, null, 2)
);
console.log('Updated demo/build-stats.json with individual module sizes.');

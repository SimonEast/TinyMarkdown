import { build } from 'vite';
import zlib from 'node:zlib';
import { resolve, basename } from 'node:path';
import fs from 'node:fs';

const isCheckOnly = process.argv.includes('--check');

// Gzipped byte budgets for core release bundles
const BUNDLE_TARGETS = [
  { entry: 'src/engine.ts', name: 'Core Engine', key: 'core', maxGzipBytes: 1024 },
  { entry: 'src/index.ts', name: 'Full Library (all modules)', key: 'full', maxGzipBytes: 7168 },
  { entry: 'src/presets/index.ts', name: 'Presets Bundle', key: 'presets', maxGzipBytes: 4096 },
];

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

console.log(`--- TinyMarkdown Size Verification${isCheckOnly ? ' (check-only)' : ''} ---`);
const measurements = [];
const budgetFailures = [];

for (const target of BUNDLE_TARGETS) {
  const stat = await measureBundle(target.entry, target.name);
  const withinBudget = stat.gzipBytes <= target.maxGzipBytes;
  if (!withinBudget) {
    budgetFailures.push(
      `${target.name}: ${stat.gzipBytes} B gzip exceeds budget of ${target.maxGzipBytes} B`
    );
  }
  measurements.push({ ...target, ...stat, withinBudget });
}

console.log('| Bundle | Minified | Min + Gzip | Budget | Status |');
console.log('| :--- | :--- | :--- | :--- | :--- |');
for (const m of measurements) {
  const status = m.withinBudget ? 'PASS' : 'FAIL';
  console.log(
    `| ${m.name} | ${m.rawBytes} B | ${m.gzipBytes} B (${(m.gzipBytes / 1024).toFixed(2)} KB) | <= ${m.maxGzipBytes} B | ${status} |`
  );
}
console.log('--------------------------------------');

if (budgetFailures.length > 0) {
  console.error('Bundle size budget exceeded:');
  for (const failure of budgetFailures) {
    console.error(`  - ${failure}`);
  }
  process.exit(1);
}

if (isCheckOnly) {
  console.log('Read-only check passed (demo/build-stats.json not modified).');
  process.exit(0);
}

// Measure individual modules and update demo/build-stats.json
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

const bundles = Object.fromEntries(
  measurements.map((m) => [m.key, { rawBytes: m.rawBytes, gzipBytes: m.gzipBytes }])
);

const buildStats = {
  updatedAt: new Date().toISOString(),
  bundles,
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

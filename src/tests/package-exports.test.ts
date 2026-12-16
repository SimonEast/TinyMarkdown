import { beforeAll, describe, expect, test } from 'vitest';
import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const REPO_ROOT = resolve(import.meta.dirname, '../..');
const PACKAGE_JSON_PATH = resolve(REPO_ROOT, 'package.json');
const LICENSE_PATH = resolve(REPO_ROOT, 'LICENSE');

interface PackageJson {
  name: string;
  version: string;
  description: string;
  author: string;
  license: string;
  type: string;
  sideEffects: boolean;
  main: string;
  module: string;
  types: string;
  files: string[];
  keywords: string[];
  repository: { type: string; url: string };
  homepage: string;
  bugs: { url: string };
  engines: { node: string };
  scripts: Record<string, string>;
  exports: Record<string, { types: string; import: string; require: string }>;
}

const pkg: PackageJson = JSON.parse(readFileSync(PACKAGE_JSON_PATH, 'utf8'));
const cjsRequire = createRequire(import.meta.url);

// Required built artifacts referenced by package.json entry points and exports
const REQUIRED_DIST_FILES = [
  'dist/index.js',
  'dist/index.cjs',
  'dist/index.d.ts',
  'dist/presets.js',
  'dist/presets.cjs',
  'dist/presets/index.d.ts',
];

/** Load a built package entry via ESM file URL, ESM self-reference, CJS path, or CJS self-reference. */
async function loadEntry(mode: 'esm-file' | 'esm-pkg' | 'cjs-file' | 'cjs-pkg', specifier: string) {
  if (mode === 'esm-file') {
    return import(pathToFileURL(resolve(REPO_ROOT, specifier)).href);
  }
  if (mode === 'esm-pkg') {
    return import(specifier);
  }
  if (mode === 'cjs-file') {
    return cjsRequire(resolve(REPO_ROOT, specifier));
  }
  return cjsRequire(specifier);
}

describe('npm package metadata, exports, and declarations', () => {
  beforeAll(() => {
    // Ensure dist/ is built on fresh checkouts where `npm test` runs before `npm run build`
    const hasAllArtifacts = REQUIRED_DIST_FILES.every((relPath) =>
      existsSync(resolve(REPO_ROOT, relPath))
    );
    if (!hasAllArtifacts) {
      execSync('npm run build', { cwd: REPO_ROOT, stdio: 'pipe' });
    }
  }, 30_000);

  // -------- package.json metadata & publish hygiene --------

  test('package.json contains complete publish metadata and prepublishOnly guard', () => {
    expect(pkg.name).toBe('tinymarkdown');
    expect(pkg.description.length).toBeGreaterThan(20);
    expect(pkg.author).toBe('Simon East');
    expect(pkg.license).toBe('MIT');
    expect(pkg.type).toBe('module');
    expect(pkg.sideEffects).toBe(false);

    expect(pkg.repository).toEqual({
      type: 'git',
      url: 'https://github.com/SimonEast/TinyMarkdown.git',
    });
    expect(pkg.homepage).toBe('https://simoneast.github.io/TinyMarkdown/');
    expect(pkg.bugs).toEqual({
      url: 'https://github.com/SimonEast/TinyMarkdown/issues',
    });
    expect(pkg.engines).toEqual({ node: '>=18' });

    expect(pkg.files).toEqual(['dist', 'README.md', 'LICENSE']);
    expect(pkg.keywords).toEqual(
      expect.arrayContaining(['markdown', 'parser', 'html', 'lightweight', 'tree-shakable'])
    );
    expect(pkg.keywords.length).toBeGreaterThanOrEqual(8);

    expect(pkg.scripts.prepublishOnly).toBe(
      'npm run typecheck && npm test && npm run size:check && npm run build'
    );
  });

  test('package.json exports map and legacy entry fields point to existing dist artifacts', () => {
    expect(pkg.main).toBe('./dist/index.cjs');
    expect(pkg.module).toBe('./dist/index.js');
    expect(pkg.types).toBe('./dist/index.d.ts');

    expect(pkg.exports).toEqual({
      '.': {
        types: './dist/index.d.ts',
        import: './dist/index.js',
        require: './dist/index.cjs',
      },
      './presets': {
        types: './dist/presets/index.d.ts',
        import: './dist/presets.js',
        require: './dist/presets.cjs',
      },
    });

    // TypeScript requires "types" to appear first in each conditional export entry
    for (const entry of Object.values(pkg.exports)) {
      expect(Object.keys(entry)[0]).toBe('types');
      for (const target of Object.values(entry)) {
        expect(existsSync(resolve(REPO_ROOT, target))).toBe(true);
      }
    }
  });

  test('root LICENSE file exists with MIT license text for Simon East', () => {
    expect(existsSync(LICENSE_PATH)).toBe(true);
    const licenseText = readFileSync(LICENSE_PATH, 'utf8');
    expect(licenseText).toContain('MIT License');
    expect(licenseText).toContain('Copyright (c) 2026 Simon East');
    expect(licenseText).toContain('Permission is hereby granted, free of charge');
  });

  // -------- TypeScript declaration files --------

  const ALL_PRESET_SYMBOLS = [
    'basicPreset',
    'standardPreset',
    'qaPreset',
    'gfmSafePreset',
    'gfmPreset',
    'commonmarkPreset',
    'commonmarkWithFullEntitiesPreset',
    'tinyMarkdownBasic',
    'tinyMarkdownStandard',
    'tinyMarkdownQa',
    'tinyMarkdownGfmSafe',
    'tinyMarkdownGfm',
    'tinyMarkdownCommonmark',
    'tinyMarkdownCommonmarkWithFullEntities',
  ];

  test.each([
    [
      'dist/index.d.ts',
      ['tinyMarkdown', 'bold', 'italics', 'links', ...ALL_PRESET_SYMBOLS],
    ],
    [
      'dist/presets/index.d.ts',
      ALL_PRESET_SYMBOLS,
    ],
  ])('%s exists and declares expected public exports', (relPath, expectedSymbols) => {
    const absPath = resolve(REPO_ROOT, relPath);
    expect(existsSync(absPath)).toBe(true);
    const content = readFileSync(absPath, 'utf8');
    for (const symbol of expectedSymbols) {
      expect(content).toContain(symbol);
    }
  });

  // -------- Dual ESM / CJS consumer smoke tests --------

  test.each([
    ['ESM root (dist/index.js)', 'esm-file', './dist/index.js'],
    ['ESM package self-reference (tinymarkdown)', 'esm-pkg', 'tinymarkdown'],
    ['CJS root (dist/index.cjs)', 'cjs-file', './dist/index.cjs'],
    ['CJS package self-reference (tinymarkdown)', 'cjs-pkg', 'tinymarkdown'],
  ] as const)('%s exports working core parser and modules', async (_label, mode, specifier) => {
    const mod = await loadEntry(mode, specifier);

    expect(typeof mod.tinyMarkdown).toBe('function');
    expect(typeof mod.bold).toBe('object');
    expect(typeof mod.italics).toBe('object');
    expect(typeof mod.links).toBe('object');
    expect(typeof mod.escapeHtml).toBe('function');
    expect(typeof mod.isSafeUrl).toBe('function');

    const md = mod.tinyMarkdown(mod.bold, mod.italics, mod.links);
    expect(md('Hello **world** and *friend* [site](https://example.com)').html()).toBe(
      '<p>Hello <strong>world</strong> and <em>friend</em> <a href="https://example.com">site</a></p>'
    );
  });

  test.each([
    ['ESM presets (dist/presets.js)', 'esm-file', './dist/presets.js'],
    ['ESM subpath self-reference (tinymarkdown/presets)', 'esm-pkg', 'tinymarkdown/presets'],
    ['CJS presets (dist/presets.cjs)', 'cjs-file', './dist/presets.cjs'],
    ['CJS subpath self-reference (tinymarkdown/presets)', 'cjs-pkg', 'tinymarkdown/presets'],
  ] as const)('%s exports working preset parsers', async (_label, mode, specifier) => {
    const mod = await loadEntry(mode, specifier);

    for (const presetKey of [
      'basicPreset',
      'standardPreset',
      'qaPreset',
      'gfmSafePreset',
      'gfmPreset',
      'commonmarkPreset',
      'commonmarkWithFullEntitiesPreset',
    ]) {
      expect(Array.isArray(mod[presetKey]), `${presetKey} should be an array`).toBe(true);
    }

    for (const parserKey of [
      'tinyMarkdownBasic',
      'tinyMarkdownStandard',
      'tinyMarkdownQa',
      'tinyMarkdownGfmSafe',
      'tinyMarkdownGfm',
      'tinyMarkdownCommonmark',
      'tinyMarkdownCommonmarkWithFullEntities',
    ]) {
      expect(typeof mod[parserKey], `${parserKey} should be a function`).toBe('function');
    }

    expect(mod.tinyMarkdownBasic('# Hi **there**').html()).toBe(
      '<h1>Hi <strong>there</strong></h1>'
    );
    expect(mod.tinyMarkdownStandard('- Item 1\n- Item 2').html()).toBe(
      '<ul>\n<li>Item 1</li>\n<li>Item 2</li>\n</ul>'
    );
    expect(mod.tinyMarkdownQa('~~old~~ <kbd>Esc</kbd>').html()).toBe(
      '<p><del>old</del> <kbd>Esc</kbd></p>'
    );
    expect(mod.tinyMarkdownGfmSafe('- [x] PR ready <script>alert(1)</script>').html()).not.toContain(
      '<script'
    );
    expect(mod.tinyMarkdownCommonmarkWithFullEntities('&copy;').html()).toBe('<p>©</p>');
  });
});

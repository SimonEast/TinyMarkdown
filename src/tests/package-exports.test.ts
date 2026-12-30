import { beforeAll, describe, expect, test } from 'vitest';
import { execFileSync, execSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const REPO_ROOT = resolve(import.meta.dirname, '../..');
const PACKAGE_JSON_PATH = resolve(REPO_ROOT, 'package.json');
const LICENSE_PATH = resolve(REPO_ROOT, 'LICENSE');
const TSC_BIN = resolve(REPO_ROOT, 'node_modules/typescript/bin/tsc');

interface ConditionalExportTarget {
  types: string;
  default: string;
}

interface PackageExportEntry {
  import: ConditionalExportTarget;
  require: ConditionalExportTarget;
}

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
  exports: Record<string, PackageExportEntry>;
}

const pkg: PackageJson = JSON.parse(readFileSync(PACKAGE_JSON_PATH, 'utf8'));
const cjsRequire = createRequire(import.meta.url);

// Required built artifacts referenced by package.json entry points and exports
const REQUIRED_DIST_FILES = [
  'dist/index.js',
  'dist/index.cjs',
  'dist/index.d.ts',
  'dist/index.d.cts',
  'dist/presets.js',
  'dist/presets.cjs',
  'dist/presets.d.ts',
  'dist/presets.d.cts',
  'dist/streaming.js',
  'dist/streaming.cjs',
  'dist/streaming.d.ts',
  'dist/streaming.d.cts',
];

/** Recursively list relative file paths under a directory. */
function listFilesRecursive(dir: string, prefix = ''): string[] {
  const entries = readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      files.push(...listFilesRecursive(join(dir, entry.name), rel));
    } else {
      files.push(rel);
    }
  }
  return files;
}

/** Return true if any required dist artifact is missing or older than a source file or package.json. */
function needsDistRebuild(): boolean {
  let oldestDistMtime = Infinity;
  for (const relPath of REQUIRED_DIST_FILES) {
    const absPath = resolve(REPO_ROOT, relPath);
    if (!existsSync(absPath)) return true;
    oldestDistMtime = Math.min(oldestDistMtime, statSync(absPath).mtimeMs);
  }

  if (statSync(PACKAGE_JSON_PATH).mtimeMs > oldestDistMtime) {
    return true;
  }

  const srcDir = resolve(REPO_ROOT, 'src');
  for (const relPath of listFilesRecursive(srcDir)) {
    // Test files do not affect built dist/ artifacts
    if (relPath.endsWith('.test.ts') || relPath.endsWith('.test.js')) continue;
    if (statSync(join(srcDir, relPath)).mtimeMs > oldestDistMtime) {
      return true;
    }
  }
  return false;
}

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

/**
 * Runs `tsc --noEmit` in an isolated temporary consumer directory with
 * `node_modules/tinymkdown` symlinked to this built package.
 */
function runConsumerTypecheck(opts: {
  packageType: 'module' | 'commonjs';
  compilerOptions: Record<string, unknown>;
  filename: string;
  source: string;
}): void {
  const dir = mkdtempSync(join(tmpdir(), 'tinymarkdown-tsc-'));
  try {
    mkdirSync(join(dir, 'node_modules'), { recursive: true });
    symlinkSync(REPO_ROOT, join(dir, 'node_modules', 'tinymkdown'), 'dir');

    writeFileSync(
      join(dir, 'package.json'),
      JSON.stringify({ name: 'consumer-fixture', private: true, type: opts.packageType }, null, 2)
    );
    writeFileSync(
      join(dir, 'tsconfig.json'),
      JSON.stringify(
        {
          compilerOptions: {
            target: 'ES2022',
            strict: true,
            noEmit: true,
            skipLibCheck: false,
            ...opts.compilerOptions,
          },
          include: [opts.filename],
        },
        null,
        2
      )
    );
    writeFileSync(join(dir, opts.filename), opts.source);

    execFileSync(process.execPath, [TSC_BIN, '-p', join(dir, 'tsconfig.json')], {
      cwd: dir,
      encoding: 'utf8',
      stdio: 'pipe',
    });
  } catch (err) {
    const e = err as { stdout?: string; stderr?: string; message?: string };
    throw new Error(
      `Consumer tsc --noEmit failed (${opts.filename}):\n${e.stdout ?? ''}\n${e.stderr ?? ''}\n${e.message ?? ''}`
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('npm package metadata, exports, and declarations', () => {
  beforeAll(() => {
    // Rebuild dist/ when artifacts are missing or stale relative to src/ or package.json
    if (needsDistRebuild()) {
      execSync('npm run build', { cwd: REPO_ROOT, stdio: 'pipe' });
    }
  }, 30_000);

  // -------- package.json metadata & publish hygiene --------

  test('package.json contains complete publish metadata and prepublishOnly guard', () => {
    expect(pkg.name).toBe('tinymkdown');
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
      'npm run typecheck && npm run build && npm test && npm run size:check'
    );
    expect(pkg.scripts.prepublishOnly.indexOf('npm run build')).toBeLessThan(
      pkg.scripts.prepublishOnly.indexOf('npm test')
    );
  });

  test('package.json exports map uses nested import/require types conditions pointing to existing dist artifacts', () => {
    expect(pkg.main).toBe('./dist/index.cjs');
    expect(pkg.module).toBe('./dist/index.js');
    expect(pkg.types).toBe('./dist/index.d.ts');

    expect(pkg.exports).toEqual({
      '.': {
        import: {
          types: './dist/index.d.ts',
          default: './dist/index.js',
        },
        require: {
          types: './dist/index.d.cts',
          default: './dist/index.cjs',
        },
      },
      './presets': {
        import: {
          types: './dist/presets.d.ts',
          default: './dist/presets.js',
        },
        require: {
          types: './dist/presets.d.cts',
          default: './dist/presets.cjs',
        },
      },
      './streaming': {
        import: {
          types: './dist/streaming.d.ts',
          default: './dist/streaming.js',
        },
        require: {
          types: './dist/streaming.d.cts',
          default: './dist/streaming.cjs',
        },
      },
    });

    // TypeScript requires "types" to appear first in each conditional export object
    for (const entry of Object.values(pkg.exports)) {
      for (const condition of [entry.import, entry.require]) {
        expect(Object.keys(condition)[0]).toBe('types');
        for (const target of Object.values(condition)) {
          expect(existsSync(resolve(REPO_ROOT, target))).toBe(true);
        }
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

  // -------- Rolled-up TypeScript declaration files --------

  const ALL_PRESET_SYMBOLS = [
    'basic',
    'standard',
    'qa',
    'gfmSafe',
    'gfm',
    'commonmark',
    'commonmarkFull',
    'vitepress',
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

  const ALL_STREAMING_SYMBOLS = [
    'completePartialMarkdown',
    'CompletePartialMarkdownOptions',
    'createMarkdownStream',
    'MarkdownStream',
    'MarkdownStreamOptions',
    'MarkdownStreamBlocks',
  ];

  test.each([
    [
      'dist/index.d.ts',
      ['tinyMarkdown', 'PluginInput', 'bold', 'italics', 'links', ...ALL_PRESET_SYMBOLS, ...ALL_STREAMING_SYMBOLS],
    ],
    [
      'dist/index.d.cts',
      ['tinyMarkdown', 'PluginInput', 'bold', 'italics', 'links', ...ALL_PRESET_SYMBOLS, ...ALL_STREAMING_SYMBOLS],
    ],
    ['dist/presets.d.ts', ALL_PRESET_SYMBOLS],
    ['dist/presets.d.cts', ALL_PRESET_SYMBOLS],
    ['dist/streaming.d.ts', ALL_STREAMING_SYMBOLS],
    ['dist/streaming.d.cts', ALL_STREAMING_SYMBOLS],
  ])('%s is self-contained, rolled up, and declares expected public exports', (relPath, expectedSymbols) => {
    const absPath = resolve(REPO_ROOT, relPath);
    expect(existsSync(absPath)).toBe(true);
    const content = readFileSync(absPath, 'utf8');

    for (const symbol of expectedSymbols) {
      expect(content).toContain(symbol);
    }

    // Zero relative imports/re-exports and zero dangling declaration sourcemaps
    expect(content).not.toMatch(/^\s*(?:import|export)\b[^\n]*\bfrom\s+['"]\./m);
    expect(content).not.toContain('sourceMappingURL=');

    // Zero leaked internal symbols
    for (const internalSymbol of [
      'TABLES_ACTIVE',
      'splitCells',
      'DELIMITER_CELL_REGEX',
      'isEscaped',
      'formatTitleAttr',
      'isFenceOpen',
    ]) {
      expect(content).not.toContain(internalSymbol);
    }
  });

  test('dist/ contains no dead .d.ts.map files or leaked internal declaration directories', () => {
    const distFiles = listFilesRecursive(resolve(REPO_ROOT, 'dist'));
    expect(distFiles.filter((f) => f.endsWith('.d.ts.map') || f.endsWith('.d.cts.map'))).toEqual([]);
    expect(existsSync(resolve(REPO_ROOT, 'dist/internal'))).toBe(false);
    expect(existsSync(resolve(REPO_ROOT, 'dist/modules'))).toBe(false);
    expect(existsSync(resolve(REPO_ROOT, 'dist/presets'))).toBe(false);
    expect(existsSync(resolve(REPO_ROOT, 'dist/streaming'))).toBe(false);
  });

  test('dist/index.d.ts and dist/streaming.d.ts preserve polished JSDoc hover documentation', () => {
    const dts = readFileSync(resolve(REPO_ROOT, 'dist/index.d.ts'), 'utf8');
    expect(dts).not.toContain('fullSafe');
    expect(dts).not.toContain('Subpattern breakdown');
    expect(dts).toContain('@security **TRUSTED INPUT ONLY.**');
    expect(dts).toContain('@deprecated Use `globalAttributes` instead.');
    expect(dts).toContain('@param options');
    expect(dts).toContain('@param url');
    expect(dts).toContain('@returns');

    const streamingDts = readFileSync(resolve(REPO_ROOT, 'dist/streaming.d.ts'), 'utf8');
    expect(streamingDts).toContain('Supported syntax:');
    expect(streamingDts).toContain('Not supported:');
    expect(streamingDts).toContain('@param markdown');
    expect(streamingDts).toContain('@returns');
  });

  // -------- Consumer TypeScript resolution tests (bundler, node16 ESM, node16 CJS) --------

  test('consumer tsc --noEmit passes under moduleResolution: "bundler" with strict preset & streaming types', () => {
    runConsumerTypecheck({
      packageType: 'module',
      compilerOptions: {
        module: 'ESNext',
        moduleResolution: 'bundler',
      },
      filename: 'consumer.ts',
      source: `
        import {
          tinyMarkdown,
          basicPreset,
          tables,
          autolink,
          htmlWhitelist,
          tinyMarkdownGfmSafe,
          completePartialMarkdown,
          createMarkdownStream,
          type CompletePartialMarkdownOptions,
          type MarkdownStream,
          type MarkdownStreamOptions,
          type MarkdownStreamBlocks,
          type ParserInstance,
          type Plugin,
          type PluginInput,
        } from 'tinymkdown';
        import {
          tinyMarkdownBasic,
          gfmSafePreset,
        } from 'tinymkdown/presets';
        import {
          completePartialMarkdown as healStream,
          createMarkdownStream as createStream,
          type CompletePartialMarkdownOptions as StreamOpts,
          type MarkdownStream as StreamHandle,
          type MarkdownStreamOptions as MdStreamOpts,
          type MarkdownStreamBlocks as MdStreamBlocks,
        } from 'tinymkdown/streaming';

        const p1: ParserInstance = tinyMarkdown([basicPreset, tables]);
        const p2: ParserInstance = tinyMarkdown([basicPreset, tables] as const);
        const p3: ParserInstance = tinyMarkdown(autolink({ emails: true }), htmlWhitelist());
        const readonlyPresets: readonly Plugin[] = basicPreset;
        const nestedInput: PluginInput = [readonlyPresets, [tables]] as const;
        const opts: CompletePartialMarkdownOptions & StreamOpts = { links: true, incompleteHtml: true };
        const streamOpts: MarkdownStreamOptions & MdStreamOpts = { heal: healStream };
        const s1: MarkdownStream = createMarkdownStream(p1, streamOpts);
        const s2: StreamHandle = createStream(tinyMarkdownGfmSafe);
        s1.append('# Hi\\n\\n**bo');
        const b1: MarkdownStreamBlocks & MdStreamBlocks = s1.blocks();
        const healed: string = completePartialMarkdown('**hi', opts) + healStream('\`code') + b1.active + s2.flush();
        const html: string = p1.render(healed) + p2('hi').html() + p3.render('hi') + tinyMarkdownGfmSafe('hi').html() + tinyMarkdownBasic('hi').html();
        void nestedInput;
        void html;

        // @ts-expect-error presets from root must be strictly typed ParserInstance, not any
        tinyMarkdownGfmSafe(12345);
        // @ts-expect-error presets from subpath must be strictly typed ParserInstance, not any
        tinyMarkdownBasic(12345);
        // @ts-expect-error preset arrays must be readonly Plugin[]
        basicPreset.push(tables);
        // @ts-expect-error subpath preset arrays must be readonly Plugin[]
        gfmSafePreset.push(tables);
        // @ts-expect-error streaming helper requires string input
        healStream(12345);
        // @ts-expect-error createMarkdownStream append requires string input
        s1.append(12345);
      `,
    });
  }, 15_000);

  test('consumer tsc --noEmit passes under moduleResolution: "node16" (ESM)', () => {
    runConsumerTypecheck({
      packageType: 'module',
      compilerOptions: {
        module: 'Node16',
        moduleResolution: 'Node16',
      },
      filename: 'consumer.ts',
      source: `
        import {
          tinyMarkdown,
          basic,
          vitepress,
          basicPreset,
          tables,
          tinyMarkdownGfmSafe,
          completePartialMarkdown,
          createMarkdownStream,
          type MarkdownStream,
          type ParserInstance,
          type PresetInstance,
        } from 'tinymkdown';
        import {
          tinyMarkdownBasic,
          gfmSafePreset,
          gfm,
        } from 'tinymkdown/presets';
        import {
          completePartialMarkdown as healStream,
          createMarkdownStream as createStream,
          type CompletePartialMarkdownOptions,
          type MarkdownStreamOptions,
        } from 'tinymkdown/streaming';

        const md: ParserInstance = tinyMarkdown([basicPreset, tables] as const);
        const vp: PresetInstance = vitepress;
        const composed: ParserInstance = tinyMarkdown(basic, tables);
        const opts: CompletePartialMarkdownOptions = { emphasis: true };
        const streamOpts: MarkdownStreamOptions = { heal: healStream };
        const stream: MarkdownStream = createMarkdownStream(md, streamOpts);
        const stream2 = createStream(tinyMarkdownGfmSafe);
        stream.append('Hi');
        const out: string =
          md.render(completePartialMarkdown('**hi', opts)) +
          vp('# Guide').html() +
          composed('# Hi').html() +
          gfm('# Repo').html() +
          tinyMarkdownGfmSafe(healStream('\`x')).html() +
          tinyMarkdownBasic('y').html() +
          stream.flush() +
          stream2.html();
        void out;

        // @ts-expect-error strictly typed root preset
        tinyMarkdownGfmSafe(12345);
        // @ts-expect-error strictly typed subpath preset
        tinyMarkdownBasic(12345);
        // @ts-expect-error readonly preset array
        gfmSafePreset.push(tables);
        // @ts-expect-error strictly typed streaming subpath
        healStream(12345);
        // @ts-expect-error strictly typed stream append
        stream2.append(12345);
      `,
    });
  }, 15_000);

  test('consumer tsc --noEmit passes under moduleResolution: "node16" (CJS require)', () => {
    runConsumerTypecheck({
      packageType: 'commonjs',
      compilerOptions: {
        module: 'Node16',
        moduleResolution: 'Node16',
      },
      filename: 'consumer.ts',
      source: `
        import tmd = require('tinymkdown');
        import presets = require('tinymkdown/presets');
        import streaming = require('tinymkdown/streaming');

        const md = tmd.tinyMarkdown([tmd.basicPreset, tmd.tables] as const);
        const composed = tmd.tinyMarkdown(tmd.vitepress, tmd.tables);
        const s = streaming.createMarkdownStream(tmd.tinyMarkdownGfmSafe, {
          heal: streaming.completePartialMarkdown,
        });
        s.append('Hi');
        const out: string =
          md.render(tmd.completePartialMarkdown('**hi')) +
          composed('# Hi').html() +
          presets.gfm('# Repo').html() +
          tmd.tinyMarkdownGfmSafe(streaming.completePartialMarkdown('\`x')).html() +
          presets.tinyMarkdownBasic('y').html() +
          s.flush() +
          tmd.createMarkdownStream(md).html();
        void out;

        // @ts-expect-error strictly typed CJS root preset
        tmd.tinyMarkdownGfmSafe(12345);
        // @ts-expect-error strictly typed CJS subpath preset
        presets.tinyMarkdownBasic(12345);
        // @ts-expect-error readonly CJS root preset array
        tmd.basicPreset.push(tmd.tables);
        // @ts-expect-error readonly CJS subpath preset array
        presets.gfmSafePreset.push(tmd.tables);
        // @ts-expect-error strictly typed CJS streaming helper
        streaming.completePartialMarkdown(12345);
        // @ts-expect-error strictly typed CJS stream append
        s.append(12345);
      `,
    });
  }, 15_000);

  // -------- Dual ESM / CJS consumer smoke tests --------

  test.each([
    ['ESM root (dist/index.js)', 'esm-file', './dist/index.js'],
    ['ESM package self-reference (tinymkdown)', 'esm-pkg', 'tinymkdown'],
    ['CJS root (dist/index.cjs)', 'cjs-file', './dist/index.cjs'],
    ['CJS package self-reference (tinymkdown)', 'cjs-pkg', 'tinymkdown'],
  ] as const)('%s exports working core parser and modules', async (_label, mode, specifier) => {
    const mod = await loadEntry(mode, specifier);

    expect(typeof mod.tinyMarkdown).toBe('function');
    expect(typeof mod.bold).toBe('object');
    expect(typeof mod.italics).toBe('object');
    expect(typeof mod.links).toBe('object');
    expect(typeof mod.escapeHtml).toBe('function');
    expect(typeof mod.isSafeUrl).toBe('function');
    expect(typeof mod.completePartialMarkdown).toBe('function');
    expect(typeof mod.createMarkdownStream).toBe('function');
    expect(mod.TABLES_ACTIVE).toBeUndefined();

    const md = mod.tinyMarkdown(mod.bold, mod.italics, mod.links);
    expect(md('Hello **world** and *friend* [site](https://example.com)').html()).toBe(
      '<p>Hello <strong>world</strong> and <em>friend</em> <a href="https://example.com">site</a></p>'
    );
    expect(mod.completePartialMarkdown('Hello **world')).toBe('Hello **world**');
    const stream = mod.createMarkdownStream(md, { heal: mod.completePartialMarkdown });
    stream.append('First\n\n\n');
    stream.append('Next\n');
    expect(stream.blocks().committed).toEqual(['<p>First</p>']);
    stream.append('**sec');
    expect(stream.blocks()).toEqual({
      committed: ['<p>First</p>'],
      active: '<p>Next\n<strong>sec</strong></p>',
    });
  });

  test.each([
    ['ESM streaming (dist/streaming.js)', 'esm-file', './dist/streaming.js'],
    ['ESM subpath self-reference (tinymkdown/streaming)', 'esm-pkg', 'tinymkdown/streaming'],
    ['CJS streaming (dist/streaming.cjs)', 'cjs-file', './dist/streaming.cjs'],
    ['CJS subpath self-reference (tinymkdown/streaming)', 'cjs-pkg', 'tinymkdown/streaming'],
  ] as const)('%s exports working streaming helpers', async (_label, mode, specifier) => {
    const mod = await loadEntry(mode, specifier);

    expect(typeof mod.completePartialMarkdown).toBe('function');
    expect(typeof mod.createMarkdownStream).toBe('function');
    expect(mod.isFenceOpen).toBeUndefined();
    expect(mod.stepFenceState).toBeUndefined();
    expect(mod.completePartialMarkdown('Hello **bold*')).toBe('Hello **bold**');
    expect(mod.completePartialMarkdown('Click [here](javascript:alert(1)')).toBe('Click here');
  });

  test.each([
    ['ESM presets (dist/presets.js)', 'esm-file', './dist/presets.js'],
    ['ESM subpath self-reference (tinymkdown/presets)', 'esm-pkg', 'tinymkdown/presets'],
    ['CJS presets (dist/presets.cjs)', 'cjs-file', './dist/presets.cjs'],
    ['CJS subpath self-reference (tinymkdown/presets)', 'cjs-pkg', 'tinymkdown/presets'],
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

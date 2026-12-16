import { describe, expect, test } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs, parsePresetMemberships } from '../dump-docs-stats.mjs';

const REPO_ROOT = resolve(import.meta.dirname, '../..');
const SCRIPT_PATH = resolve(REPO_ROOT, 'scripts/dump-docs-stats.mjs');

interface BundleStat {
  rawBytes: number;
  gzipBytes: number;
}

interface BuildStats {
  updatedAt: string;
  bundles: {
    core: BundleStat;
    presets: BundleStat;
    full: BundleStat;
  };
  modules: Record<string, BundleStat>;
}

interface BaselineProfile {
  passed: number;
  failed: number;
  passRate: string;
  sections: Record<string, { passed: number; total: number; passRate: string }>;
}

interface ConformanceBaseline {
  spec: string;
  version: string;
  totalExamples: number;
  profiles: {
    standard: BaselineProfile;
    fullSafe: BaselineProfile;
    fullCommonMark: BaselineProfile;
  };
}

function loadLiveFixtures(): { buildStats: BuildStats; baseline: ConformanceBaseline } {
  const buildStats = JSON.parse(
    readFileSync(resolve(REPO_ROOT, 'demo/build-stats.json'), 'utf8'),
  ) as BuildStats;
  const baseline = JSON.parse(
    readFileSync(resolve(REPO_ROOT, 'tests/conformance/baseline.json'), 'utf8'),
  ) as ConformanceBaseline;
  return { buildStats, baseline };
}

function runCli(args: string[] = []): string {
  return execFileSync(process.execPath, [SCRIPT_PATH, ...args], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-US').format(n);
}

describe('scripts/dump-docs-stats.mjs CLI', () => {
  const { buildStats, baseline } = loadLiveFixtures();
  const moduleIds = Object.keys(buildStats.modules);

  test('Markdown output matches README tables, live build stats, and conformance baseline', () => {
    const output = runCli();

    // Headline summary metrics
    expect(output).toContain(`${moduleIds.length} modules`);
    expect(output).toContain(`${formatNumber(buildStats.bundles.core.gzipBytes)} bytes`);

    // Bundle sizes table (exact README format)
    expect(output).toContain('| Bundle | Minified | Min + Gzip |');
    expect(output).toContain(
      `| **Core Engine** (\`tinyMarkdown\` + utils) | ${formatNumber(buildStats.bundles.core.rawBytes)} bytes | **${formatNumber(buildStats.bundles.core.gzipBytes)} bytes** (${(buildStats.bundles.core.gzipBytes / 1024).toFixed(2)} KB) |`,
    );
    expect(output).toContain(
      `| **Presets Bundle** (\`basicPreset\` + \`standardPreset\`) | ${formatNumber(buildStats.bundles.presets.rawBytes)} bytes | **${formatNumber(buildStats.bundles.presets.gzipBytes)} bytes** (${(buildStats.bundles.presets.gzipBytes / 1024).toFixed(2)} KB) |`,
    );
    expect(output).toContain(
      `| **Full Library** (all ${moduleIds.length} modules) | ${formatNumber(buildStats.bundles.full.rawBytes)} bytes | **${formatNumber(buildStats.bundles.full.gzipBytes)} bytes** (${(buildStats.bundles.full.gzipBytes / 1024).toFixed(2)} KB) |`,
    );

    // Individual module sizes table header & all modules present in ascending gzip order
    expect(output).toContain('| Module | Min + Gzip | Presets | What it adds |');

    const sortedModules = Object.entries(buildStats.modules).sort(
      ([idA, a], [idB, b]) => a.gzipBytes - b.gzipBytes || idA.localeCompare(idB),
    );
    let lastIndex = -1;
    for (const [id, stat] of sortedModules) {
      const rowPrefix = `| \`${id}\` | ${formatNumber(stat.gzipBytes)} bytes |`;
      const idx = output.indexOf(rowPrefix);
      expect(idx, `Expected row for module "${id}"`).toBeGreaterThan(lastIndex);
      lastIndex = idx;
    }

    // Preset membership spot-checks
    expect(output).toContain('| `bold` | 241 bytes | `basic`, `standard` |');
    expect(output).toContain('| `lists` | 1,544 bytes | `standard` |');
    expect(output).toContain('| `strikethrough` | 174 bytes | — |');

    // CommonMark 0.31.2 coverage table
    expect(output).toContain(`## CommonMark ${baseline.version} test coverage`);
    expect(output).toContain(
      `**${baseline.profiles.fullCommonMark.passed} / ${baseline.totalExamples}** | **${baseline.profiles.fullCommonMark.passRate}**`,
    );
    expect(output).toContain(
      `**${baseline.profiles.fullSafe.passed} / ${baseline.totalExamples}** | **${baseline.profiles.fullSafe.passRate}**`,
    );
    expect(output).toContain(
      `**${baseline.profiles.standard.passed} / ${baseline.totalExamples}** | **${baseline.profiles.standard.passRate}**`,
    );

    // High-coverage sections (>= 80%) include known 100% and >= 80% sections, exclude < 80%
    expect(output).toContain('ATX headings');
    expect(output).toContain('HTML blocks');
    expect(output).toContain('Raw HTML');
    const lowSection = Object.entries(baseline.profiles.fullCommonMark.sections).find(
      ([, info]) => (info.passed / info.total) * 100 < 80,
    )?.[0];
    if (lowSection) {
      expect(output).not.toMatch(new RegExp(`High-coverage sections[^\\n]*${lowSection}`));
    }
  });

  test('--json outputs structured stats matching live build-stats.json and baseline.json', () => {
    const raw = runCli(['--json']);
    const data = JSON.parse(raw);

    // Headline metrics
    expect(data.updatedAt).toBe(buildStats.updatedAt);
    expect(data.headline.moduleCount).toBe(moduleIds.length);
    expect(data.headline.coreGzipBytes).toBe(buildStats.bundles.core.gzipBytes);
    expect(data.headline.presetsGzipKb).toBe((buildStats.bundles.presets.gzipBytes / 1024).toFixed(2));
    expect(data.headline.fullGzipKb).toBe((buildStats.bundles.full.gzipBytes / 1024).toFixed(2));
    expect(data.headline.commonmarkExamples).toBe(baseline.totalExamples);
    expect(data.headline.testFileCount).toBeGreaterThan(0);

    // Bundles
    expect(data.bundles.core.rawBytes).toBe(buildStats.bundles.core.rawBytes);
    expect(data.bundles.core.gzipBytes).toBe(buildStats.bundles.core.gzipBytes);
    expect(data.bundles.presets.gzipBytes).toBe(buildStats.bundles.presets.gzipBytes);
    expect(data.bundles.full.gzipBytes).toBe(buildStats.bundles.full.gzipBytes);

    // Modules sorted ascending by gzipBytes, all modules present with non-empty descriptions
    expect(data.modules).toHaveLength(moduleIds.length);
    for (let i = 1; i < data.modules.length; i++) {
      expect(data.modules[i].gzipBytes).toBeGreaterThanOrEqual(data.modules[i - 1].gzipBytes);
    }
    for (const mod of data.modules) {
      expect(mod.rawBytes).toBe(buildStats.modules[mod.id].rawBytes);
      expect(mod.gzipBytes).toBe(buildStats.modules[mod.id].gzipBytes);
      expect(mod.summary.length).toBeGreaterThan(0);
      expect(Array.isArray(mod.presets)).toBe(true);
    }

    const boldMod = data.modules.find((m: { id: string }) => m.id === 'bold');
    expect(boldMod.presets).toEqual(['basic', 'standard']);
    const listsMod = data.modules.find((m: { id: string }) => m.id === 'lists');
    expect(listsMod.presets).toEqual(['standard']);
    const strikeMod = data.modules.find((m: { id: string }) => m.id === 'strikethrough');
    expect(strikeMod.presets).toEqual([]);

    // Conformance
    expect(data.conformance.version).toBe(baseline.version);
    expect(data.conformance.totalExamples).toBe(baseline.totalExamples);
    expect(data.conformance.profiles.fullCommonMark.passed).toBe(baseline.profiles.fullCommonMark.passed);
    expect(data.conformance.profiles.fullSafe.passed).toBe(baseline.profiles.fullSafe.passed);
    expect(data.conformance.profiles.standard.passed).toBe(baseline.profiles.standard.passed);

    // High-coverage sections (>= 80% in fullCommonMark)
    const expectedHighSections = Object.entries(baseline.profiles.fullCommonMark.sections)
      .filter(([, s]) => (s.passed / s.total) * 100 >= 80)
      .map(([name]) => name);
    const actualHighSections = data.conformance.highCoverageSections.map(
      (s: { section: string }) => s.section,
    );
    expect(actualHighSections.sort()).toEqual(expectedHighSections.sort());
    for (const section of data.conformance.highCoverageSections) {
      expect(section.rate).toBeGreaterThanOrEqual(80);
    }
  });

  test.each([
    ['--help'],
    ['-h'],
  ])('%s prints usage instructions and exits 0', (flag) => {
    const output = runCli([flag]);
    expect(output).toContain('--json');
    expect(output).toContain('--refresh');
  });

  test('exits non-zero with a clear message on unknown CLI flags', () => {
    let stderr = '';
    try {
      runCli(['--unknown-flag']);
    } catch (err) {
      stderr = String((err as { stderr?: string }).stderr ?? '');
    }
    expect(stderr).toContain('Unknown argument: --unknown-flag');
  });
});

describe('parseArgs()', () => {
  test.each([
    [[], { json: false, refresh: false, help: false }],
    [['--json'], { json: true, refresh: false, help: false }],
    [['--refresh'], { json: false, refresh: true, help: false }],
    [['--refresh', '--json'], { json: true, refresh: true, help: false }],
    [['--help'], { json: false, refresh: false, help: true }],
    [['-h'], { json: false, refresh: false, help: true }],
  ])('parseArgs(%j) == %j', (argv, expected) => {
    expect(parseArgs(argv)).toEqual(expected);
  });

  test('throws on unrecognized flag', () => {
    expect(() => parseArgs(['--bogus'])).toThrow('Unknown argument: --bogus');
  });
});

describe('parsePresetMemberships()', () => {
  test('expands ...basicPreset and ignores comments inside preset arrays', () => {
    const sample = `
      export const basicPreset: Plugin[] = [
        headings, // ATX & Setext
        bold,
      ];
      export const standardPreset: Plugin[] = [
        ...basicPreset,
        /* block plugins */
        lists,
      ];
    `;
    const result = parsePresetMemberships(sample);
    expect([...result.basic]).toEqual(['headings', 'bold']);
    expect([...result.standard]).toEqual(['headings', 'bold', 'lists']);
  });
});

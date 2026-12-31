import { describe, expect, test } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { countTestFiles, formatSize, parseArgs, parsePresetMemberships } from '../dump-docs-stats.mjs';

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
    commonmarkSpecSafe: BaselineProfile;
    commonmarkSpecFull: BaselineProfile;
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

describe('scripts/dump-docs-stats.mjs CLI', () => {
  const { buildStats, baseline } = loadLiveFixtures();
  const moduleIds = Object.keys(buildStats.modules);

  test('Markdown output matches README tables, live build stats, and conformance baseline', () => {
    const output = runCli();

    // Headline summary metrics
    expect(output).toContain(`${moduleIds.length} modules`);
    expect(output).toContain(formatSize(buildStats.bundles.core.gzipBytes));

    // Bundle sizes table (human-readable bytes / KB > 1.5 KB format)
    expect(output).toContain('| Bundle | Minified | Min + Gzip |');
    expect(output).toContain(
      `| **Core Engine** (\`tinyMarkdown\` + utils) | ${formatSize(buildStats.bundles.core.rawBytes)} | **${formatSize(buildStats.bundles.core.gzipBytes)}** |`,
    );
    expect(output).toContain(
      `| **Presets Bundle** (all 7 presets combined, pre-tree-shaking) | ${formatSize(buildStats.bundles.presets.rawBytes)} | **${formatSize(buildStats.bundles.presets.gzipBytes)}** |`,
    );
    expect(output).toContain(
      `| **Full Library** (all ${moduleIds.length} modules, incl. opt-in \`htmlEntities\`) | ${formatSize(buildStats.bundles.full.rawBytes)} | **${formatSize(buildStats.bundles.full.gzipBytes)}** |`,
    );

    // Individual module sizes table header & all modules present in ascending gzip order
    expect(output).toContain('| Module | Min + Gzip | Presets | What it adds |');

    const sortedModules = Object.entries(buildStats.modules).sort(
      ([idA, a], [idB, b]) => a.gzipBytes - b.gzipBytes || idA.localeCompare(idB),
    );
    let lastIndex = -1;
    for (const [id, stat] of sortedModules) {
      const rowPrefix = `| \`${id}\` | ${formatSize(stat.gzipBytes)} |`;
      const idx = output.indexOf(rowPrefix);
      expect(idx, `Expected row for module "${id}"`).toBeGreaterThan(lastIndex);
      lastIndex = idx;
    }

    // 7-preset membership spot-checks
    expect(output).toContain(`| \`bold\` | ${formatSize(buildStats.modules.bold.gzipBytes)} | \`basic\`, \`standard\`, \`qa\` |`);
    expect(output).toContain(
      `| \`lists\` | ${formatSize(buildStats.modules.lists.gzipBytes)} | \`standard\`, \`qa\`, \`gfmSafe\`, \`gfm\`, \`commonmark\`, \`vitepress\` |`,
    );
    expect(output).toContain(`| \`strikethrough\` | ${formatSize(buildStats.modules.strikethrough.gzipBytes)} | \`qa\`, \`gfmSafe\`, \`gfm\`, \`vitepress\` |`);
    expect(output).toContain(`| \`htmlEntities\` | ${formatSize(buildStats.modules.htmlEntities.gzipBytes)} | — |`);
    expect(output).toContain(`| \`footnotes\` | ${formatSize(buildStats.modules.footnotes.gzipBytes)} | \`vitepress\` |`);

    // CommonMark 0.31.2 coverage table
    expect(output).toContain(`## CommonMark ${baseline.version} test coverage`);
    expect(output).toContain(
      `**${baseline.profiles.commonmarkSpecFull.passed} / ${baseline.totalExamples}** | **${baseline.profiles.commonmarkSpecFull.passRate}**`,
    );
    expect(output).toContain(
      `**${baseline.profiles.commonmarkSpecSafe.passed} / ${baseline.totalExamples}** | **${baseline.profiles.commonmarkSpecSafe.passRate}**`,
    );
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
    expect(data.headline.testFileCount).toBe(62);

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
    expect(boldMod.presets).toEqual(['basic', 'standard', 'qa']);
    const listsMod = data.modules.find((m: { id: string }) => m.id === 'lists');
    expect(listsMod.presets).toEqual([
      'standard',
      'qa',
      'gfmSafe',
      'gfm',
      'commonmark',
      'vitepress',
    ]);
    const strikeMod = data.modules.find((m: { id: string }) => m.id === 'strikethrough');
    expect(strikeMod.presets).toEqual(['qa', 'gfmSafe', 'gfm', 'vitepress']);
    const taskMod = data.modules.find((m: { id: string }) => m.id === 'taskLists');
    expect(taskMod.presets).toEqual(['gfmSafe', 'gfm', 'vitepress']);
    const entitiesMod = data.modules.find((m: { id: string }) => m.id === 'htmlEntities');
    expect(entitiesMod.presets).toEqual([]);
    const footnotesMod = data.modules.find((m: { id: string }) => m.id === 'footnotes');
    expect(footnotesMod.presets).toEqual(['vitepress']);

    // Conformance
    expect(data.conformance.version).toBe(baseline.version);
    expect(data.conformance.totalExamples).toBe(baseline.totalExamples);
    expect(data.conformance.profiles.commonmarkSpecFull.passed).toBe(baseline.profiles.commonmarkSpecFull.passed);
    expect(data.conformance.profiles.commonmarkSpecSafe.passed).toBe(baseline.profiles.commonmarkSpecSafe.passed);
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

describe('formatSize()', () => {
  test.each([
    [0, '0 bytes'],
    [847, '847 bytes'],
    [1254, '1,254 bytes'],
    [1536, '1,536 bytes'],
    [1537, '1.50 KB'],
    [1544, '1.51 KB'],
    [1929, '1.88 KB'],
    [2501, '2.44 KB'],
    [24259, '23.69 KB'],
  ])('formatSize(%i) === %s', (bytes, expected) => {
    expect(formatSize(bytes)).toBe(expected);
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
  test('parses all 7 presets, expands nested/internal spreads, and strips factory calls and comments', () => {
    const sample = `
      const _basicPlugins: Plugin[] = [
        headings, // ATX & Setext
        bold,
      ];
      const _standardPlugins: Plugin[] = [
        ..._basicPlugins,
        /* block plugins */
        lists,
      ];
      const _qaPlugins: Plugin[] = [
        ..._standardPlugins,
        tables,
        /*#__PURE__*/ autolink(),
        /*#__PURE__*/ htmlWhitelist(),
      ];
      const standardWithEmphasis: Plugin[] = [
        headings,
        emphasis,
        lists,
      ];
      const _gfmSafePlugins: Plugin[] = [
        ...standardWithEmphasis,
        tables,
        taskLists,
        /*#__PURE__*/ autolink(),
        /*#__PURE__*/ htmlWhitelist(),
      ];
      const _gfmPlugins: Plugin[] = [
        ...standardWithEmphasis,
        tables,
        taskLists,
        /*#__PURE__*/ autolink(),
        htmlUnrestricted,
      ];
      const _commonmarkPlugins: Plugin[] = [
        ...standardWithEmphasis,
        /*#__PURE__*/ autolink(),
        htmlUnrestricted,
      ];
      const _vitepressPlugins: Plugin[] = [
        ..._gfmPlugins,
        /*#__PURE__*/ codeAnnotations(),
        /*#__PURE__*/ codeGroups(),
      ];
    `;
    const result = parsePresetMemberships(sample);
    expect([...result.basic]).toEqual(['headings', 'bold']);
    expect([...result.standard]).toEqual(['headings', 'bold', 'lists']);
    expect([...result.qa]).toEqual(['headings', 'bold', 'lists', 'tables', 'autolink', 'htmlWhitelist']);
    expect([...result.gfmSafe]).toEqual([
      'headings',
      'emphasis',
      'lists',
      'tables',
      'taskLists',
      'autolink',
      'htmlWhitelist',
    ]);
    expect([...result.gfm]).toEqual([
      'headings',
      'emphasis',
      'lists',
      'tables',
      'taskLists',
      'autolink',
      'htmlUnrestricted',
    ]);
    expect([...result.commonmark]).toEqual([
      'headings',
      'emphasis',
      'lists',
      'autolink',
      'htmlUnrestricted',
    ]);
    expect([...result.vitepress]).toEqual([
      'headings',
      'emphasis',
      'lists',
      'tables',
      'taskLists',
      'autolink',
      'htmlUnrestricted',
      'codeAnnotations',
      'codeGroups',
    ]);
  });

  test('preserves multi-option factory calls like autolink({ emails: true, bareUrls: false }) inside _commonmarkPlugins', () => {
    const sample = `
      const _commonmarkPlugins: Plugin[] = [
        headings,
        /*#__PURE__*/ autolink({ emails: true, bareUrls: false }),
        htmlUnrestricted,
      ];
    `;
    const result = parsePresetMemberships(sample);
    expect([...result.commonmark]).toEqual(['headings', 'autolink', 'htmlUnrestricted']);
  });
});

describe('countTestFiles()', () => {
  test('counts *.test.ts files recursively across src/, demo/, scripts/, and tests/', () => {
    const tempRoot = mkdtempSync(resolve(tmpdir(), 'tinymarkdown-docs-stats-'));
    try {
      for (const relPath of [
        'src/modules/tests/a.test.ts',
        'demo/tests/b.test.ts',
        'scripts/tests/c.test.ts',
        'tests/conformance/tests/d.test.ts',
        'tests/conformance/helper.ts',
      ]) {
        const fullPath = resolve(tempRoot, relPath);
        mkdirSync(resolve(fullPath, '..'), { recursive: true });
        writeFileSync(fullPath, '// test fixture\n');
      }
      expect(countTestFiles(tempRoot)).toBe(4);
    } finally {
      rmSync(tempRoot, { recursive: true, force: true });
    }
  });

  test('includes tests/ in the live repository count', () => {
    expect(countTestFiles(REPO_ROOT)).toBe(62);
  });
});

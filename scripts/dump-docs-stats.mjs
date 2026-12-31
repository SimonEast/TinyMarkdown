/**
 * CLI Docs Stats Dumper for TinyMarkdown (`npm run docs:stats`).
 *
 * Reads live bundle sizes (`demo/build-stats.json`), CommonMark 0.31.2 conformance
 * results (`tests/conformance/baseline.json`), preset memberships (`src/presets/index.ts`),
 * and module metadata (`demo/modules-registry.ts` + `src/modules/*.ts`) to emit
 * ready-to-paste Markdown tables matching `README.md` or structured `--json`.
 *
 * Usage:
 *   npm run docs:stats
 *   npm run docs:stats -- --json
 *   npm run docs:stats -- --refresh
 *   npm run docs:stats -- --refresh --json
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const REPO_ROOT = resolve(import.meta.dirname, '..');
const NUMBER_FORMATTER = new Intl.NumberFormat('en-US');
const HIGH_COVERAGE_THRESHOLD = 80;
const KB_THRESHOLD_BYTES = 1536; // 1.5 KB

// ============================================================================
// 1. Constants & Module Descriptions
// ============================================================================

/**
 * Canonical ordering of all 7 tree-shakable presets exported from
 * `src/presets/index.ts`, mapping short display keys to their internal plugin array names.
 */
const PRESET_DEFINITIONS = [
  { key: 'basic', constName: '_basicPlugins' },
  { key: 'standard', constName: '_standardPlugins' },
  { key: 'qa', constName: '_qaPlugins' },
  { key: 'gfmSafe', constName: '_gfmSafePlugins' },
  { key: 'gfm', constName: '_gfmPlugins' },
  { key: 'commonmark', constName: '_commonmarkPlugins' },
  { key: 'vitepress', constName: '_vitepressPlugins' },
];

/**
 * Concise "What it adds" descriptions matching `README.md`'s Individual module
 * sizes table. Newly added modules not listed here automatically fall back to
 * `demo/modules-registry.ts` (`MODULE_DESCRIPTIONS` / `FRIENDLY_NAMES`) or the
 * module's exported JSDoc summary.
 */
const MODULE_SUMMARIES = {
  strikethrough: '`~~deleted~~` text',
  italics: 'Simple `*italic*` / `_italic_`',
  bold: 'Simple `**bold**` / `__bold__`',
  taskLists: '`- [ ]` / `- [x]` checkboxes',
  brs: 'Hard line breaks (two trailing spaces or `\\`)',
  hr: '`---` / `***` / `___` horizontal rules',
  typography: 'Smart quotes, `--` en-dash, `---` em-dash, `...`',
  blockquotes: 'Nested `>` blockquotes',
  inlineCode: '`` `code` `` and `` ``code`` `` spans',
  headings: '`# Headings` and underlined (`===` / `---`) headings',
  indentedCodeBlocks: '4-space indented code blocks',
  headerlessTables: 'MultiMarkdown tables without a header row',
  tables: 'GFM pipe tables with column alignment',
  codeBlocks: 'Fenced ```` ``` ```` and `~~~` code blocks',
  links: 'Inline `[text](url "title")` links',
  footnotes: 'MultiMarkdown `[^id]` footnotes',
  images: 'Inline `![alt](src "title")` images',
  autolink: '`<https://...>`, `<email>`, and bare URLs/domains',
  emphasis: 'Full CommonMark bold & italic nesting',
  htmlWhitelist: 'Allowlist for safe HTML tags and attributes',
  lists: 'Ordered, unordered, nested, tight, and loose lists',
  htmlUnrestricted: 'Raw HTML blocks and inline tags (trusted input only)',
  referenceLinks: 'Reference links & images (`[text][id]`, `[id][]`, `[id]`, `![alt][id]`)',
  htmlEntities:
    'Strictly opt-in CommonMark §2.5 decoder for numeric and all 2,125 HTML5 named entities',
};

/**
 * Display labels and ordering for CommonMark conformance profiles, matching
 * `README.md`'s coverage table.
 */
const CONFORMANCE_PROFILE_ROWS = [
  {
    key: 'commonmarkSpecFull',
    label:
      '`commonmarkSpec({ allowRawHtml: true, allowAnyScheme: true, allowEntityInfoString: true })` + `htmlEntities` *(opt-in, trusted input)*',
  },
  {
    key: 'commonmarkSpecSafe',
    label:
      '`commonmarkSpec({ allowRawHtml: true })` + `htmlEntities` *(opt-in, URL & info-string security gates active)*',
  },
  {
    key: 'fullCommonMark',
    label:
      '`commonmark` + `tables`, `htmlEntities` *(modular, trusted input)*',
  },
  {
    key: 'fullSafe',
    label:
      '`standard` + `tables`, `headerlessTables`, `indentedCodeBlocks`, `footnotes`, `autolink()`, `htmlWhitelist()` *(XSS-safe)*',
  },
  {
    key: 'standard',
    label: '`standard` *(minimal default preset)*',
  },
];

// ============================================================================
// 2. CLI Argument Parsing
// ============================================================================

/**
 * Parses CLI flags into a structured options object.
 *
 * Examples:
 * parseArgs([]) → { json: false, refresh: false, help: false }
 * parseArgs(['--json', '--refresh']) → { json: true, refresh: true, help: false }
 *
 * @param {string[]} argv - Raw CLI arguments (excluding node and script path)
 * @returns {{ json: boolean, refresh: boolean, help: boolean }}
 */
export function parseArgs(argv) {
  const options = {
    json: false,
    refresh: false,
    help: false,
  };

  for (const arg of argv) {
    if (arg === '--json') {
      options.json = true;
    } else if (arg === '--refresh') {
      options.refresh = true;
    } else if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else {
      throw new Error(`Unknown argument: ${arg}. Run with --help for usage.`);
    }
  }

  return options;
}

/**
 * Prints CLI usage instructions to stdout.
 */
function printUsage() {
  console.log(`TinyMarkdown Docs Stats Dumper

Usage:
  npm run docs:stats -- [options]

Options:
  --json       Emit structured JSON instead of Markdown tables
  --refresh    Re-run "npm run size" and "npm run conformance -- --write-baseline" first
  -h, --help   Show this help message`);
}

// ============================================================================
// 3. Data Loading & Parsing
// ============================================================================

/**
 * Reads and parses a required JSON file from the repository, throwing an
 * actionable error message if the file does not exist.
 *
 * @param {string} relativePath - Path relative to repoRoot
 * @param {string} hint - Recovery command shown when missing
 * @param {string} [repoRoot=REPO_ROOT] - Repository root directory
 * @returns {any}
 */
function readRequiredJson(relativePath, hint, repoRoot = REPO_ROOT) {
  const fullPath = resolve(repoRoot, relativePath);
  if (!existsSync(fullPath)) {
    throw new Error(`Missing required file: ${relativePath}. ${hint}`);
  }
  return JSON.parse(readFileSync(fullPath, 'utf8'));
}

/**
 * Parses all 7 preset module memberships directly from `src/presets/index.ts`,
 * recursively expanding array spreads (including internal helper arrays like
 * `standardWithEmphasis`) and normalizing factory calls like `autolink()`.
 *
 * @param {string} source - Contents of `src/presets/index.ts`
 * @returns {{
 *   basic: Set<string>,
 *   standard: Set<string>,
 *   qa: Set<string>,
 *   gfmSafe: Set<string>,
 *   gfm: Set<string>,
 *   commonmark: Set<string>,
 *   vitepress: Set<string>,
 * }}
 */
export function parsePresetMemberships(source) {
  // Step 1: Extract raw token lists for any named `const` or `export const` array.
  const extractRawTokens = (arrayName) => {
    /**
     * Matches an exported or internal preset array declaration:
     * - (?:export\s+)?const\s+<name>: Exported or module-local constant declaration.
     * - (?:\s*:\s*[^=]+)?: Optional TypeScript type annotation (e.g. `: Plugin[]`).
     * - \s*=\s*\[([\s\S]*?)\]: Captures the array body between `[` and `]`.
     */
    const arrayRegex = new RegExp(
      `(?:export\\s+)?const\\s+${arrayName}(?:\\s*:\\s*[^=]+)?\\s*=\\s*\\[([\\s\\S]*?)\\]`,
    );
    const match = source.match(arrayRegex);
    if (!match) return [];

    // Strip line/block comments (including `/*#__PURE__*/`) before splitting tokens.
    // Subpatterns:
    // - \/\/[^\n]*: Single-line `//` comment.
    // - \/\*[\s\S]*?\*\/: Multi-line `/* ... */` comment.
    const body = match[1].replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '');
    // Strip parenthesized factory arguments (e.g. `autolink({ emails: true, bareUrls: false })`)
    // before splitting on commas so multi-option calls stay intact as a single token.
    return body
      .replace(/\([^)]*\)/g, '')
      .split(',')
      .map((token) => token.trim())
      .filter(Boolean);
  };

  // Step 2: Recursively resolve spreads (with cycle guard) and strip `(...)` factory calls.
  const cache = new Map();
  const resolveArray = (arrayName, visiting = new Set()) => {
    if (cache.has(arrayName)) return cache.get(arrayName);
    if (visiting.has(arrayName)) return new Set();

    visiting.add(arrayName);
    const resolved = new Set();

    for (const token of extractRawTokens(arrayName)) {
      if (token.startsWith('...')) {
        const spreadTarget = token.slice(3).trim();
        for (const item of resolveArray(spreadTarget, visiting)) {
          resolved.add(item);
        }
      } else {
        // Normalize plugin factory invocations (e.g. `autolink()` → `autolink`).
        const normalized = token.replace(/\([\s\S]*\)$/, '').trim();
        if (normalized) resolved.add(normalized);
      }
    }

    visiting.delete(arrayName);
    cache.set(arrayName, resolved);
    return resolved;
  };

  // Step 3: Build the 7-preset membership map.
  const memberships = {};
  for (const { key, constName } of PRESET_DEFINITIONS) {
    memberships[key] = resolveArray(constName);
  }
  return memberships;
}

/**
 * Extracts `FRIENDLY_NAMES` and `MODULE_DESCRIPTIONS` string maps from
 * `demo/modules-registry.ts` without needing a TypeScript transpiler.
 *
 * @param {string} source - Contents of `demo/modules-registry.ts`
 * @returns {{ friendlyNames: Record<string, string>, descriptions: Record<string, string> }}
 */
function parseRegistryMetadata(source) {
  const extractRecord = (constName) => {
    /**
     * Matches a `Record<string, string>` object literal:
     * - const\s+<name>: Constant declaration.
     * - (?:\s*:\s*[^=]+)?: Optional TypeScript type annotation.
     * - \s*=\s*\{([\s\S]*?)\};: Captures object key-value entries up to closing `};`.
     */
    const blockRegex = new RegExp(
      `const\\s+${constName}(?:\\s*:\\s*[^=]+)?\\s*=\\s*\\{([\\s\\S]*?)\\};`,
    );
    const match = source.match(blockRegex);
    if (!match) return {};

    const result = {};
    /**
     * Matches `key: 'value'` or `key: "value"` entries inside the object literal:
     * - ([a-zA-Z0-9_]+): Group 1 — unquoted module identifier key.
     * - \s*:\s*: Colon separator with optional whitespace/newlines.
     * - (['"])((?:\\.|(?!\2)[^\\])*)\2: Group 2 quote char, Group 3 escaped string content.
     */
    const entryRegex = /([a-zA-Z0-9_]+)\s*:\s*(['"])((?:\\.|(?!\2)[^\\])*)\2/g;
    let entry;
    while ((entry = entryRegex.exec(match[1])) !== null) {
      result[entry[1]] = entry[3].replace(/\\(['"\\])/g, '$1');
    }
    return result;
  };

  return {
    friendlyNames: extractRecord('FRIENDLY_NAMES'),
    descriptions: extractRecord('MODULE_DESCRIPTIONS'),
  };
}

/**
 * Fallback helper: extracts the first descriptive sentence from a module's
 * top-level exported JSDoc comment in `src/modules/<id>.ts`.
 *
 * @param {string} moduleId - Module identifier (file stem under `src/modules/`)
 * @param {string} [repoRoot=REPO_ROOT] - Repository root directory
 * @returns {string | null}
 */
function extractModuleJsdocSummary(moduleId, repoRoot = REPO_ROOT) {
  const filePath = resolve(repoRoot, `src/modules/${moduleId}.ts`);
  if (!existsSync(filePath)) return null;

  const content = readFileSync(filePath, 'utf8');
  /**
   * Matches the JSDoc block immediately preceding `export const|function <moduleId>`:
   * - \/\*\*([\s\S]*?)\*\/: Group 1 — JSDoc body.
   * - \s*export\s+(?:const|function)\s+<moduleId>\b: Target exported plugin symbol.
   */
  const jsdocRegex = new RegExp(
    `\\/\\*\\*([\\s\\S]*?)\\*\\/\\s*export\\s+(?:const|function)\\s+${moduleId}\\b`,
  );
  const match = content.match(jsdocRegex);
  if (!match) return null;

  const lines = match[1]
    .split('\n')
    .map((line) => line.replace(/^\s*\*?\s?/, '').trim())
    .filter((line) => line.length > 0 && !line.startsWith('@') && !line.startsWith('**'));

  return lines[0] ?? null;
}

/**
 * Recursively counts `*.test.ts` files across `src/`, `demo/`, `scripts/`, and `tests/`.
 *
 * @param {string} [repoRoot=REPO_ROOT] - Repository root directory
 * @returns {number}
 */
export function countTestFiles(repoRoot = REPO_ROOT) {
  const roots = ['src', 'demo', 'scripts', 'tests'];
  let count = 0;

  const walk = (dirPath) => {
    if (!existsSync(dirPath)) return;
    for (const entry of readdirSync(dirPath, { withFileTypes: true })) {
      const full = resolve(dirPath, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && entry.name.endsWith('.test.ts')) {
        count++;
      }
    }
  };

  for (const root of roots) {
    walk(resolve(repoRoot, root));
  }
  return count;
}

/**
 * Refreshes `demo/build-stats.json` and `tests/conformance/baseline.json` by
 * running `npm run size` and `npm run conformance -- --write-baseline`.
 *
 * @param {{ redirectStdoutToStderr?: boolean, repoRoot?: string }} [options={}]
 */
function refreshStats(options = {}) {
  const { redirectStdoutToStderr = false, repoRoot = REPO_ROOT } = options;
  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const commands = [
    ['run', 'size'],
    ['run', 'conformance', '--', '--write-baseline'],
  ];

  for (const args of commands) {
    if (redirectStdoutToStderr) {
      const output = execFileSync(npmCmd, args, {
        cwd: repoRoot,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'inherit'],
      });
      if (output) process.stderr.write(output);
    } else {
      execFileSync(npmCmd, args, {
        cwd: repoRoot,
        stdio: 'inherit',
      });
    }
  }
}

// ============================================================================
// 4. Stats Aggregation & Size Formatting
// ============================================================================

/**
 * Formats byte count with US thousands separators (e.g., `12088` → `'12,088'`).
 */
function formatInt(value) {
  return NUMBER_FORMATTER.format(value);
}

/**
 * Formats a byte count in kibibytes to 2 decimal places (e.g., `847` → `'0.83'`).
 */
function formatKb(bytes) {
  return (bytes / 1024).toFixed(2);
}

/**
 * Formats a byte count into a human-readable string:
 * - `<= 1,536 bytes` (<= 1.5 KB): `X,XXX bytes` (never `B`)
 * - `> 1,536 bytes` (> 1.5 KB): `X.XX KB` (2 decimal places)
 *
 * @param {number} bytes - Byte count
 * @returns {string}
 */
export function formatSize(bytes) {
  if (bytes > KB_THRESHOLD_BYTES) {
    return `${formatKb(bytes)} KB`;
  }
  return `${formatInt(bytes)} bytes`;
}

/**
 * Collects all documentation statistics from live build, conformance, preset,
 * and module registry files.
 *
 * @param {string} [repoRoot=REPO_ROOT] - Repository root directory
 * @returns {object} Structured docs stats object suitable for JSON or Markdown rendering
 */
export function collectDocsStats(repoRoot = REPO_ROOT) {
  // Step 1: Load build sizes and CommonMark conformance baseline
  const buildStats = readRequiredJson(
    'demo/build-stats.json',
    'Run "npm run size" (or pass --refresh) first.',
    repoRoot,
  );
  const baseline = readRequiredJson(
    'tests/conformance/baseline.json',
    'Run "npm run conformance -- --write-baseline" (or pass --refresh) first.',
    repoRoot,
  );

  // Step 2: Parse preset memberships and demo module registry metadata
  const presetsSource = readFileSync(resolve(repoRoot, 'src/presets/index.ts'), 'utf8');
  const presetSets = parsePresetMemberships(presetsSource);

  const registryPath = resolve(repoRoot, 'demo/modules-registry.ts');
  const registry = existsSync(registryPath)
    ? parseRegistryMetadata(readFileSync(registryPath, 'utf8'))
    : { friendlyNames: {}, descriptions: {} };

  // Step 3: Build module rows sorted ascending by gzipped bytes (tie-break by id)
  const modules = Object.entries(buildStats.modules)
    .map(([id, stat]) => {
      const presets = PRESET_DEFINITIONS.filter(({ key }) => presetSets[key].has(id)).map(
        ({ key }) => key,
      );

      const summary =
        MODULE_SUMMARIES[id] ??
        registry.descriptions[id] ??
        extractModuleJsdocSummary(id, repoRoot) ??
        registry.friendlyNames[id] ??
        id;

      return {
        id,
        name: registry.friendlyNames[id] ?? id,
        rawBytes: stat.rawBytes,
        gzipBytes: stat.gzipBytes,
        gzipKb: formatKb(stat.gzipBytes),
        gzipFormatted: formatSize(stat.gzipBytes),
        presets,
        summary,
      };
    })
    .sort((a, b) => a.gzipBytes - b.gzipBytes || a.id.localeCompare(b.id));

  // Step 4: Build bundle summaries
  const bundles = {
    core: {
      ...buildStats.bundles.core,
      gzipKb: formatKb(buildStats.bundles.core.gzipBytes),
    },
    presets: {
      ...buildStats.bundles.presets,
      gzipKb: formatKb(buildStats.bundles.presets.gzipBytes),
    },
    full: {
      ...buildStats.bundles.full,
      gzipKb: formatKb(buildStats.bundles.full.gzipBytes),
    },
  };

  // Step 5: Compute CommonMark profiles & high-coverage sections (>= 80% in fullCommonMark)
  const fullCmSections = baseline.profiles.fullCommonMark?.sections ?? {};
  const highCoverageSections = Object.entries(fullCmSections)
    .map(([section, stat]) => {
      const rate = stat.total === 0 ? 0 : Number(((stat.passed / stat.total) * 100).toFixed(1));
      return {
        section,
        passed: stat.passed,
        total: stat.total,
        rate,
        passRate: rate === 100 ? '100%' : stat.passRate,
      };
    })
    .filter((entry) => entry.rate >= HIGH_COVERAGE_THRESHOLD)
    .sort((a, b) => b.rate - a.rate || b.total - a.total || a.section.localeCompare(b.section));

  const profiles = Object.fromEntries(
    CONFORMANCE_PROFILE_ROWS.map(({ key, label }) => {
      const profile = baseline.profiles[key];
      return [
        key,
        {
          label,
          passed: profile.passed,
          failed: profile.failed,
          total: baseline.totalExamples,
          passRate: profile.passRate,
        },
      ];
    }),
  );

  const testFileCount = countTestFiles(repoRoot);

  return {
    updatedAt: buildStats.updatedAt,
    headline: {
      moduleCount: modules.length,
      presetCount: PRESET_DEFINITIONS.length,
      coreGzipBytes: bundles.core.gzipBytes,
      coreGzipKb: bundles.core.gzipKb,
      presetsGzipBytes: bundles.presets.gzipBytes,
      presetsGzipKb: bundles.presets.gzipKb,
      fullGzipBytes: bundles.full.gzipBytes,
      fullGzipKb: bundles.full.gzipKb,
      commonmarkVersion: baseline.version,
      commonmarkExamples: baseline.totalExamples,
      fullCommonMarkPassRate: profiles.fullCommonMark.passRate,
      testFileCount,
    },
    bundles,
    modules,
    conformance: {
      spec: baseline.spec,
      version: baseline.version,
      totalExamples: baseline.totalExamples,
      profiles,
      highCoverageSections,
    },
  };
}

// ============================================================================
// 5. Markdown Formatting
// ============================================================================

/**
 * Formats collected docs stats into ready-to-paste Markdown sections matching
 * `README.md`'s exact table structure and phrasing.
 *
 * @param {ReturnType<typeof collectDocsStats>} stats - Aggregated stats object
 * @returns {string}
 */
export function formatDocsStatsMarkdown(stats) {
  const { headline, bundles, modules, conformance } = stats;

  const lines = [
    '## Headline metrics',
    '',
    `- **Modules:** ${headline.moduleCount} modules`,
    `- **Presets:** ${headline.presetCount} tree-shakable presets`,
    `- **Core Engine:** **${formatSize(bundles.core.gzipBytes)}** minified + gzipped`,
    `- **Presets Bundle:** **${formatSize(bundles.presets.gzipBytes)}** minified + gzipped (all ${headline.presetCount} presets combined, pre-tree-shaking)`,
    `- **Full Library:** **${formatSize(bundles.full.gzipBytes)}** minified + gzipped`,
    `- **CommonMark ${conformance.version}:** **${conformance.profiles.fullCommonMark.passed} / ${conformance.totalExamples}** (${conformance.profiles.fullCommonMark.passRate}) with CommonMark modules enabled`,
    `- **Test suites:** ${headline.testFileCount} automated test files + ${conformance.totalExamples} CommonMark ${conformance.version} spec examples`,
    `- **Build stats updated:** \`${stats.updatedAt}\``,
    '',
    '## Bundle sizes and modules',
    '',
    'Measured with `npm run size` (`terser` minified + gzipped):',
    '',
    '| Bundle | Minified | Min + Gzip |',
    '| :--- | :--- | :--- |',
    `| **Core Engine** (\`tinyMarkdown\` + utils) | ${formatSize(bundles.core.rawBytes)} | **${formatSize(bundles.core.gzipBytes)}** |`,
    `| **Presets Bundle** (all ${headline.presetCount} presets combined, pre-tree-shaking) | ${formatSize(bundles.presets.rawBytes)} | **${formatSize(bundles.presets.gzipBytes)}** |`,
    `| **Full Library** (all ${headline.moduleCount} modules, incl. opt-in \`htmlEntities\`) | ${formatSize(bundles.full.rawBytes)} | **${formatSize(bundles.full.gzipBytes)}** |`,
    '',
    '<details>',
    '<summary>Individual module sizes (minified + gzipped)</summary>',
    '',
    '| Module | Min + Gzip | Presets | What it adds |',
    '| :--- | :--- | :--- | :--- |',
  ];

  for (const mod of modules) {
    const presetsCell =
      mod.presets.length > 0 ? mod.presets.map((p) => `\`${p}\``).join(', ') : '—';
    lines.push(
      `| \`${mod.id}\` | ${formatSize(mod.gzipBytes)} | ${presetsCell} | ${mod.summary} |`,
    );
  }

  lines.push(
    '',
    '</details>',
    '',
    `## CommonMark ${conformance.version} test coverage`,
    '',
    `Tested against all **${conformance.totalExamples}** examples in \`commonmark-spec@${conformance.version}\` (\`npm run conformance\`):`,
    '',
    '| Modules enabled | Passing | Rate |',
    '| :--- | :--- | :--- |',
  );

  for (const { key } of CONFORMANCE_PROFILE_ROWS) {
    const profile = conformance.profiles[key];
    lines.push(
      `| ${profile.label} | **${profile.passed} / ${conformance.totalExamples}** | **${profile.passRate}** |`,
    );
  }

  const highCoverageInline = conformance.highCoverageSections
    .map((s) => `**${s.section} (${s.passRate})**`)
    .join(', ');

  lines.push(
    '',
    `High-coverage sections (>= ${HIGH_COVERAGE_THRESHOLD}% with CommonMark modules enabled): ${highCoverageInline}.`,
  );

  return lines.join('\n');
}

// ============================================================================
// 6. CLI Entrypoint
// ============================================================================

function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }

  if (options.help) {
    printUsage();
    process.exit(0);
  }

  if (options.refresh) {
    refreshStats({ redirectStdoutToStderr: options.json });
  }

  const stats = collectDocsStats();
  if (options.json) {
    console.log(JSON.stringify(stats, null, 2));
  } else {
    console.log(formatDocsStatsMarkdown(stats));
  }
}

const isDirectExecution =
  process.argv[1] &&
  import.meta.url === pathToFileURL(realpathSync(resolve(process.argv[1]))).href;

if (isDirectExecution) {
  main();
}

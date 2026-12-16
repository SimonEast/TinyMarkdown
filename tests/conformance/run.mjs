/**
 * CommonMark 0.31.2 conformance runner for TinyMarkdown.
 *
 * Usage:
 *   npm run conformance
 *   npm run conformance -- --profile=fullCommonMark
 *   npm run conformance -- --section="ATX headings" --failures-only
 *   npm run conformance -- --write-baseline
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import commonmarkSpec from 'commonmark-spec';
import { normalizeHtml } from './normalize-html.mjs';
import { PROFILES, PROFILE_NAMES } from './profiles.mjs';

const SPEC_VERSION = '0.31.2';
const BASELINE_PATH = resolve(import.meta.dirname, 'baseline.json');

// ============================================================================
// 1. CLI Argument Parsing
// ============================================================================

/**
 * Parses CLI flags into a structured options object.
 *
 * @param {string[]} argv - Raw CLI arguments (excluding node and script path)
 * @returns {{ profile: string | null, section: string | null, failuresOnly: boolean, writeBaseline: boolean, help: boolean }}
 */
function parseArgs(argv) {
  const options = {
    profile: null,
    section: null,
    failuresOnly: false,
    writeBaseline: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--failures-only') {
      options.failuresOnly = true;
    } else if (arg === '--write-baseline') {
      options.writeBaseline = true;
    } else if (arg.startsWith('--profile=')) {
      options.profile = arg.slice('--profile='.length);
    } else if (arg === '--profile' && argv[i + 1]) {
      options.profile = argv[++i];
    } else if (arg.startsWith('--section=')) {
      options.section = arg.slice('--section='.length);
    } else if (arg === '--section' && argv[i + 1]) {
      options.section = argv[++i];
    } else {
      throw new Error(`Unknown argument: ${arg}. Run with --help for usage.`);
    }
  }

  return options;
}

function printUsage() {
  console.log(`TinyMarkdown CommonMark ${SPEC_VERSION} Conformance Runner

Usage:
  npm run conformance -- [options]

Options:
  --profile=<name>     Run a single profile (${PROFILE_NAMES.join(' | ')})
  --section="<name>"   Filter examples by section name (case-insensitive substring)
  --failures-only      Print detailed input/expected/actual output for failing examples
  --write-baseline     Write full-suite results to tests/conformance/baseline.json
  -h, --help           Show this help message`);
}

// ============================================================================
// 2. Spec Loading & Evaluation
// ============================================================================

/**
 * Loads CommonMark spec examples, converting the spec's visible `→` tab marker
 * into literal `\t` characters per CommonMark spec.txt conventions.
 */
function loadSpecExamples() {
  const rawTests = commonmarkSpec.tests ?? [];
  return rawTests.map((example) => ({
    number: example.number,
    section: example.section,
    markdown: example.markdown.replace(/→/g, '\t'),
    html: example.html.replace(/→/g, '\t'),
  }));
}

/**
 * Formats a pass rate percentage string with one decimal place.
 */
function formatPct(passed, total) {
  if (total === 0) return '0.0%';
  return `${((passed / total) * 100).toFixed(1)}%`;
}

/**
 * Evaluates a single profile across the provided spec examples.
 */
function evaluateProfile(profile, examples) {
  const sections = new Map();
  const failures = [];
  let passed = 0;

  for (const example of examples) {
    if (!sections.has(example.section)) {
      sections.set(example.section, { passed: 0, total: 0 });
    }
    const sectionStats = sections.get(example.section);
    sectionStats.total++;

    let actualRaw = '';
    let errorMessage = null;
    try {
      actualRaw = profile.parse(example.markdown);
    } catch (err) {
      errorMessage = err instanceof Error ? err.message : String(err);
    }

    const expectedNorm = normalizeHtml(example.html);
    const actualNorm = errorMessage ? `[THREW: ${errorMessage}]` : normalizeHtml(actualRaw);

    if (!errorMessage && actualNorm === expectedNorm) {
      passed++;
      sectionStats.passed++;
    } else {
      failures.push({
        number: example.number,
        section: example.section,
        markdown: example.markdown,
        expected: expectedNorm,
        actual: actualNorm,
      });
    }
  }

  return {
    name: profile.name,
    passed,
    failed: examples.length - passed,
    total: examples.length,
    sections,
    failures,
  };
}

// ============================================================================
// 3. Reporting & Baseline Persistence
// ============================================================================

/**
 * Prints a clean ASCII summary table showing per-section and overall pass rates.
 */
function printSummaryTable(results, sectionOrder, sectionTotals) {
  const sectionColWidth = Math.max(
    'Section'.length,
    ...sectionOrder.map((s) => s.length)
  );
  const countColWidth = 5;
  const profileColWidth = 17;

  const header = [
    'Section'.padEnd(sectionColWidth),
    'Total'.padStart(countColWidth),
    ...results.map((r) => r.name.padStart(profileColWidth)),
  ].join(' | ');

  const divider = [
    '-'.repeat(sectionColWidth),
    '-'.repeat(countColWidth),
    ...results.map(() => '-'.repeat(profileColWidth)),
  ].join('-+-');

  console.log(`\nCommonMark ${SPEC_VERSION} Conformance Summary\n`);
  console.log(header);
  console.log(divider);

  for (const section of sectionOrder) {
    const total = sectionTotals.get(section);
    const cells = results.map((r) => {
      const stat = r.sections.get(section);
      const cell = `${stat.passed}/${stat.total} (${formatPct(stat.passed, stat.total)})`;
      return cell.padStart(profileColWidth);
    });
    console.log(
      [
        section.padEnd(sectionColWidth),
        String(total).padStart(countColWidth),
        ...cells,
      ].join(' | ')
    );
  }

  console.log(divider);

  const totalCount = Array.from(sectionTotals.values()).reduce((sum, n) => sum + n, 0);
  const totalCells = results.map((r) => {
    const cell = `${r.passed}/${r.total} (${formatPct(r.passed, r.total)})`;
    return cell.padStart(profileColWidth);
  });
  console.log(
    [
      'TOTAL'.padEnd(sectionColWidth),
      String(totalCount).padStart(countColWidth),
      ...totalCells,
    ].join(' | ')
  );
}

/**
 * Prints failing examples for inspection when `--failures-only` is set.
 */
function printFailures(results) {
  for (const result of results) {
    console.log(`\n=== Failures: ${result.name} (${result.failures.length}/${result.total}) ===`);
    for (const f of result.failures) {
      console.log(`\n#${f.number} [${f.section}]`);
      console.log(`  MD:       ${JSON.stringify(f.markdown)}`);
      console.log(`  Expected: ${JSON.stringify(f.expected)}`);
      console.log(`  Actual:   ${JSON.stringify(f.actual)}`);
    }
  }
}

/**
 * Builds and writes deterministic `baseline.json` for tracking spec progress over time.
 */
function writeBaselineFile(results, totalExamples) {
  const payload = {
    spec: 'commonmark',
    version: SPEC_VERSION,
    totalExamples,
    profiles: Object.fromEntries(
      results.map((r) => [
        r.name,
        {
          passed: r.passed,
          failed: r.failed,
          passRate: formatPct(r.passed, r.total),
          sections: Object.fromEntries(
            Array.from(r.sections.entries()).map(([section, stat]) => [
              section,
              {
                passed: stat.passed,
                total: stat.total,
                passRate: formatPct(stat.passed, stat.total),
              },
            ])
          ),
          failedExamples: r.failures.map((f) => f.number),
        },
      ])
    ),
  };

  writeFileSync(BASELINE_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`\nWrote baseline to ${BASELINE_PATH}`);
}

/**
 * Compares current results against an existing `baseline.json` when present.
 */
function printBaselineDiff(results) {
  let baseline;
  try {
    baseline = JSON.parse(readFileSync(BASELINE_PATH, 'utf8'));
  } catch {
    return;
  }

  const diffs = [];
  for (const r of results) {
    const prev = baseline.profiles?.[r.name];
    if (!prev) continue;
    const delta = r.passed - prev.passed;
    const sign = delta > 0 ? '+' : '';
    diffs.push(`${r.name}: ${sign}${delta} vs baseline (${prev.passed}/${baseline.totalExamples})`);
  }

  if (diffs.length > 0) {
    console.log(`\nBaseline delta: ${diffs.join(' | ')}`);
  }
}

// ============================================================================
// 4. Main Entry Point
// ============================================================================

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    printUsage();
    return;
  }

  // Step 1: Select profiles
  const selectedProfileNames = options.profile ? [options.profile] : PROFILE_NAMES;
  for (const name of selectedProfileNames) {
    if (!PROFILES[name]) {
      throw new Error(
        `Unknown profile "${name}". Available profiles: ${PROFILE_NAMES.join(', ')}`
      );
    }
  }

  // Step 2: Load and optionally filter spec examples
  const allExamples = loadSpecExamples();
  const sectionQuery = options.section?.toLowerCase() ?? null;
  const examples = sectionQuery
    ? allExamples.filter((ex) => ex.section.toLowerCase().includes(sectionQuery))
    : allExamples;

  if (examples.length === 0) {
    throw new Error(`No CommonMark examples matched section filter "${options.section}".`);
  }

  // Guard against overwriting full baseline with a filtered run
  if (options.writeBaseline && (options.profile || options.section)) {
    throw new Error(
      'Cannot use --write-baseline with --profile or --section filters. Run the full suite to update baseline.json.'
    );
  }

  // Step 3: Preserve spec section order and totals
  const sectionOrder = [];
  const sectionTotals = new Map();
  for (const ex of examples) {
    if (!sectionTotals.has(ex.section)) {
      sectionOrder.push(ex.section);
      sectionTotals.set(ex.section, 0);
    }
    sectionTotals.set(ex.section, sectionTotals.get(ex.section) + 1);
  }

  // Step 4: Run selected profiles
  const results = selectedProfileNames.map((name) =>
    evaluateProfile(PROFILES[name], examples)
  );

  // Step 5: Print summary table and optional details
  printSummaryTable(results, sectionOrder, sectionTotals);

  if (options.failuresOnly) {
    printFailures(results);
  }

  if (options.writeBaseline) {
    writeBaselineFile(results, examples.length);
  } else if (!options.section) {
    printBaselineDiff(results);
  }
}

try {
  main();
} catch (err) {
  console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}

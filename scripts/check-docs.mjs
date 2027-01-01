/**
 * Automated documentation CI checks for TinyMarkdown (`npm run docs:check`).
 *
 * Checks:
 * 1. 100% public non-deprecated runtime export coverage across
 *    `src/index.ts`, `src/presets/index.ts`, and `src/streaming/index.ts`
 *    in `docs/reference/*.md` headings (`## \`<name>\`` or `### \`<name>\``).
 * 2. Zero exact byte/KB bundle stats in VitePress docs pages
 *    (`docs/index.md` and `docs/quick-start/`, `learn/`, `guides/`, `reference/`).
 *    Input/security guardrail limits (64 KB, 128 KB, 256 KB, 64–256 KB) are allowed.
 * 3. Zero internal/agent/ticket leaks (`TODO`, `FIXME`, `Plain English`, `.agents/`,
 *    `SEC-0`, `VULN-0`) in published VitePress docs pages.
 * 4. URL list parity between built `dist-site/docs/` HTML pages and committed `docs/urls.txt`
 *    (run with `--write-urls` to regenerate `docs/urls.txt`).
 */

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';

const REPO_ROOT = resolve(import.meta.dirname, '..');
const DOCS_DIR = resolve(REPO_ROOT, 'docs');
const REF_DIR = resolve(DOCS_DIR, 'reference');
const DIST_DOCS_DIR = resolve(REPO_ROOT, 'dist-site/docs');
const URLS_FILE = resolve(DOCS_DIR, 'urls.txt');

const WRITE_URLS = process.argv.includes('--write-urls');

// Legacy v1.1 aliases intentionally marked @deprecated in src/presets/index.ts
const DEPRECATED_EXPORTS = new Set([
  'basicPreset',
  'standardPreset',
  'qaPreset',
  'gfmSafePreset',
  'gfmPreset',
  'commonmarkPreset',
  'tinyMarkdownBasic',
  'tinyMarkdownStandard',
  'tinyMarkdownQa',
  'tinyMarkdownGfmSafe',
  'tinyMarkdownGfm',
  'tinyMarkdownCommonmark',
]);

// Security/input guardrail sizes explicitly permitted in prose (not bundle sizes)
const ALLOWED_GUARDRAIL_SIZE_RE = /^(?:64|128|256)\s*KB$/i;

// Exact bundle-size pattern: e.g. `982 bytes`, `1,008 bytes`, `7.67 KB`, `25.16 KB`, `50.72 KB`, `4.38 KB`
const EXACT_SIZE_RE = /\b(\d{1,3}(?:,\d{3})+|\d+\.\d+|\d{2,})\s*(bytes?|KB|kB|MB)\b/g;

// Internal/audit/agent leak tokens banned from published VitePress pages
const LEAK_PATTERNS = [
  { label: 'TODO', regex: /\bTODO\b/ },
  { label: 'FIXME', regex: /\bFIXME\b/ },
  { label: 'Plain English', regex: /\bPlain English\b/i },
  { label: '.agents/', regex: /\.agents\// },
  { label: 'SEC-0', regex: /\bSEC-0\d*/ },
  { label: 'VULN-0', regex: /\bVULN-0\d*/ },
];

function walkFiles(dir, predicate, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = resolve(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name.startsWith('.')) continue;
      walkFiles(full, predicate, out);
    } else if (entry.isFile() && predicate(full)) {
      out.push(full);
    }
  }
  return out;
}

function parseRuntimeExports(filePath) {
  const src = readFileSync(filePath, 'utf8');
  const exportsSet = new Set();

  // Re-export blocks: `export { a, b as c, type T } from '...'`
  const reExportRe = /export\s*\{([\s\S]*?)\}\s*from\s*['"][^'"]+['"]/g;
  let match;
  while ((match = reExportRe.exec(src)) !== null) {
    for (const part of match[1].split(',')) {
      const token = part.trim();
      if (!token || token.startsWith('type ')) continue;
      const exported = token.split(/\s+as\s+/).pop().trim();
      if (exported && !DEPRECATED_EXPORTS.has(exported)) {
        exportsSet.add(exported);
      }
    }
  }

  // Direct runtime declarations: `export function|const|let|var|class name`
  const declRe = /export\s+(?:async\s+)?(?:function|const|let|var|class)\s+([A-Za-z0-9_$]+)/g;
  while ((match = declRe.exec(src)) !== null) {
    const before = src.slice(Math.max(0, match.index - 240), match.index);
    const lastDocStart = before.lastIndexOf('/**');
    const docSlice = lastDocStart !== -1 ? before.slice(lastDocStart) : '';
    if (/@deprecated/.test(docSlice)) continue;
    const name = match[1];
    if (!DEPRECATED_EXPORTS.has(name)) {
      exportsSet.add(name);
    }
  }

  return exportsSet;
}

function collectReferenceHeadings() {
  const headings = new Set();
  const refFiles = walkFiles(REF_DIR, (f) => f.endsWith('.md'));
  const headingRe = /^#{2,3}\s+`([A-Za-z0-9_$]+)`(?:\s|$)/gm;

  for (const file of refFiles) {
    const content = readFileSync(file, 'utf8');
    let match;
    while ((match = headingRe.exec(content)) !== null) {
      headings.add(match[1]);
    }
  }
  return headings;
}

function collectVitePressMarkdownFiles() {
  const files = [resolve(DOCS_DIR, 'index.md')];
  for (const section of ['quick-start', 'learn', 'guides', 'reference']) {
    walkFiles(resolve(DOCS_DIR, section), (f) => f.endsWith('.md'), files);
  }
  return files.filter((f) => existsSync(f)).sort();
}

function collectBuiltUrls() {
  const htmlFiles = walkFiles(DIST_DOCS_DIR, (f) => f.endsWith('.html')).sort();
  return htmlFiles
    .map((file) => {
      const rel = relative(DIST_DOCS_DIR, file).replace(/\\/g, '/');
      if (rel === '404.html') return null;
      if (rel === 'index.html') return '/TinyMarkdown/docs/';
      if (rel.endsWith('/index.html')) {
        return `/TinyMarkdown/docs/${rel.slice(0, -'index.html'.length)}`;
      }
      return `/TinyMarkdown/docs/${rel.slice(0, -'.html'.length)}`;
    })
    .filter(Boolean)
    .sort();
}

const failures = [];

// 1. 100% public non-deprecated runtime export coverage
const expectedExports = new Set();
for (const entry of ['src/index.ts', 'src/presets/index.ts', 'src/streaming/index.ts']) {
  for (const name of parseRuntimeExports(resolve(REPO_ROOT, entry))) {
    expectedExports.add(name);
  }
}
const refHeadings = collectReferenceHeadings();
const missingExports = [...expectedExports].filter((name) => !refHeadings.has(name)).sort();
if (missingExports.length > 0) {
  failures.push(
    `Missing Reference heading entries (${missingExports.length}): ${missingExports.join(', ')}`,
  );
}

// 2 & 3. Bundle-size generalization & internal leak scan across VitePress docs pages
const mdFiles = collectVitePressMarkdownFiles();
for (const file of mdFiles) {
  const rel = relative(REPO_ROOT, file).replace(/\\/g, '/');
  const lines = readFileSync(file, 'utf8').split('\n');
  let inCodeFence = false;

  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('```') || trimmed.startsWith('~~~')) {
      inCodeFence = !inCodeFence;
      return;
    }

    // Internal leak check (runs outside code fences and also catches inline mentions)
    for (const { label, regex } of LEAK_PATTERNS) {
      if (regex.test(line)) {
        failures.push(`Leak "${label}" in ${rel}:${index + 1}`);
      }
    }

    if (inCodeFence) return;

    // Exact byte/KB bundle-size check (skip known security/input guardrail limits)
    EXACT_SIZE_RE.lastIndex = 0;
    let sizeMatch;
    while ((sizeMatch = EXACT_SIZE_RE.exec(line)) !== null) {
      const full = sizeMatch[0];
      if (ALLOWED_GUARDRAIL_SIZE_RE.test(full)) continue;
      failures.push(`Exact bundle size "${full}" in ${rel}:${index + 1}`);
    }
  });
}

// 4. URL list parity against built dist-site/docs/
if (!existsSync(DIST_DOCS_DIR)) {
  failures.push('Missing dist-site/docs/ — run "npm run build:site" before "npm run docs:check".');
} else {
  const builtUrls = collectBuiltUrls();
  if (WRITE_URLS) {
    writeFileSync(URLS_FILE, `${builtUrls.join('\n')}\n`, 'utf8');
    console.log(`Wrote ${builtUrls.length} URLs to docs/urls.txt`);
  } else if (!existsSync(URLS_FILE)) {
    failures.push('Missing docs/urls.txt — run "node scripts/check-docs.mjs --write-urls".');
  } else {
    const committedUrls = readFileSync(URLS_FILE, 'utf8')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .sort();

    const added = builtUrls.filter((u) => !committedUrls.includes(u));
    const removed = committedUrls.filter((u) => !builtUrls.includes(u));
    if (added.length > 0 || removed.length > 0) {
      const parts = [];
      if (added.length > 0) parts.push(`added: ${added.join(', ')}`);
      if (removed.length > 0) parts.push(`removed: ${removed.join(', ')}`);
      failures.push(`docs/urls.txt out of sync (${parts.join(' | ')})`);
    }
  }
}

// 5. AI-friendly docs (`llms.txt`, `llms-full.txt`, per-page `.md` twins)
const DIST_SITE_DIR = resolve(REPO_ROOT, 'dist-site');
const UNRESOLVED_WIDGET_RE = /<(?:LiveMarkdownExample|LiveStreamExample)\b/;
const requiredLlmsFiles = [
  { path: resolve(DIST_SITE_DIR, 'llms.txt'), label: 'dist-site/llms.txt' },
  { path: resolve(DIST_DOCS_DIR, 'llms.txt'), label: 'dist-site/docs/llms.txt' },
  { path: resolve(DIST_DOCS_DIR, 'llms-full.txt'), label: 'dist-site/docs/llms-full.txt' },
];

for (const { path, label } of requiredLlmsFiles) {
  if (!existsSync(path)) {
    failures.push(`Missing ${label} — run "npm run build:site" to generate AI docs.`);
  } else {
    const content = readFileSync(path, 'utf8');
    if (content.trim().length === 0) {
      failures.push(`Empty ${label}`);
    } else if (UNRESOLVED_WIDGET_RE.test(content)) {
      failures.push(`Unresolved widget tag found in ${label}`);
    }
  }
}

let verifiedMdTwinCount = 0;
if (existsSync(URLS_FILE)) {
  const urlsForMd = readFileSync(URLS_FILE, 'utf8')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  for (const url of urlsForMd) {
    const route = url.replace(/^\/TinyMarkdown\/docs\/?/, '').replace(/\/+$/, '');
    const relMd = route === '' ? 'index.md' : `${route}.md`;
    const mdPath = resolve(DIST_DOCS_DIR, relMd);
    const label = `dist-site/docs/${relMd}`;
    if (!existsSync(mdPath)) {
      failures.push(`Missing per-page Markdown twin ${label}`);
      continue;
    }
    const content = readFileSync(mdPath, 'utf8');
    if (content.trim().length === 0) {
      failures.push(`Empty per-page Markdown twin ${label}`);
      continue;
    }
    if (UNRESOLVED_WIDGET_RE.test(content)) {
      failures.push(`Unresolved widget tag found in ${label}`);
      continue;
    }
    verifiedMdTwinCount++;
  }
}

if (failures.length > 0) {
  console.error(`\ndocs:check FAILED (${failures.length} issue${failures.length === 1 ? '' : 's'}):\n`);
  for (const issue of failures) {
    console.error(`  - ${issue}`);
  }
  process.exit(1);
}

console.log(
  `docs:check PASSED — ${expectedExports.size}/${expectedExports.size} runtime exports covered, ${mdFiles.length} VitePress pages scanned, URL list in sync, ${verifiedMdTwinCount} Markdown twins + llms.txt verified.`,
);

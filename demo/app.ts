import 'katex/dist/katex.min.css';
import { getDiscoveredModules, type DiscoveredModule } from './modules-registry';
import { createInspectorParser, type IRSnapshot } from './inspector';
import { formatSize, initShowcase } from './showcase';
import { generateParserCode } from './code-snippet';
import type { IRTuple } from '../src/types';
import buildStatsRaw from './build-stats.json';

type BuildStats = {
  bundles?: { core?: { gzipBytes: number } };
  modules?: Record<string, { gzipBytes: number }>;
};

const buildStats = buildStatsRaw as unknown as BuildStats;
const CORE_GZIP_BYTES = buildStats?.bundles?.core?.gzipBytes ?? 847;

const SAMPLES: Record<string, string> = {
  standard: `# TinyMarkdown Interactive Demo :rocket:

Welcome to **TinyMarkdown** — an ultra-lightweight, tree-shakable Markdown-to-HTML parser (${formatSize(CORE_GZIP_BYTES)} gzipped core) with zero dependencies!

[[toc]]

## Typography & Inline Formatting

Smart typography converts \`(c)\` (c), \`(r)\` (r), \`(tm)\` (tm), \`+-\` +-, \`...\` ..., \`--\` --, and \`---\` --- into crisp punctuation with "smart quotes".

Mix **bold**, *italics*, ***nested emphasis***, ~~strikethrough~~, ++inserted text++, ==highlighted text==, \`inline code\`, chemical formulas like H~2~O, exponents like x^2^ / 19^th^, and emojis like :yum: :sparkles: :tada:.

Abbreviations expand automatically on hover: HTML and GFM keep prose concise without losing clarity.

## Links, Autolinks & Images

- Inline & reference links: [GitHub Repository][repo] and autolinked https://github.com/SimonEast/TinyMarkdown
- Inline image syntax: ![TinyMarkdown badge](./tinymarkdown-badge.svg "TinyMarkdown")

## Callouts: Alerts & Containers

> [!TIP] Modular by Design
> Import only the plugins you need — every module is independently tree-shakable.

::: info VitePress-Style Container
Custom containers (\`info\`, \`tip\`, \`warning\`, \`danger\`, \`details\`) support **inline formatting** and nesting.
:::

> "Simplicity is the soul of efficiency."
> — Austin Freeman

## Tables, Task Lists & Definition Lists

| Module | Category | Footprint |
| :--- | :---: | ---: |
| **Core Engine** | Pipeline | \`${formatSize(CORE_GZIP_BYTES)}\` |
| **Tables & Task Lists** | GFM | \`Opt-in\` |
| **Alerts & Containers** | v1.1 | \`Opt-in\` |

- [x] Sub-kilobyte core pipeline
- [x] CommonMark + GFM + v1.1 opt-in extensions
- [ ] Toggle modules above to inspect live bundle size & IR

TinyMarkdown
: Modular, zero-dependency Markdown parser with XSS-safe defaults.
: Supports MultiMarkdown definition lists, footnotes, and abbreviations.

## Code, Math & Attributes {#code-math .demo-section}

\`\`\`javascript
import { tinyMarkdown, emphasis, links, emojis } from 'tinymkdown';
const md = tinyMarkdown(emphasis, links, emojis());
console.log(md('Hello **world** :yum:').html());
\`\`\`

Inline TeX math like $E = mc^2$ stays protected alongside currency ($10 to $20), and display equations render cleanly:

$$
\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}
$$

## Footnotes

TinyMarkdown supports named footnotes[^1] as well as inline footnotes^[Inline footnotes are numbered automatically in order of appearance!].

[^1]: Named footnotes support **bold**, \`code\`, and [links](https://github.com/SimonEast/TinyMarkdown).

*[HTML]: Hyper Text Markup Language
*[GFM]: GitHub Flavored Markdown

[repo]: https://github.com/SimonEast/TinyMarkdown "TinyMarkdown on GitHub"

---
*Explore the **HTML**, **IR Graph**, and **Phase Pipeline** tabs above — or switch presets in **Modules**.*`,

  lists: `# Nested Lists & Containers

- Level 1: Alpha
  - Level 2: Beta
    - Level 3: Gamma
    - Level 3: Delta with **bold** text
  - Level 2: Epsilon
- Level 1: Zeta

Ordered inside unordered:
- Task Group A
  1. First prerequisite
  2. Second prerequisite
- Task Group B
  1. Follow-up step

### Loose Lists & Multi-Paragraph Continuation

- **Item 1 with continuation paragraph**:

  This paragraph continues the first list item cleanly across blank lines.

- **Item 2 (CommonMark loose list)**:

  Separating list items with blank lines generates loose list semantics with paragraph wrappers.

### Custom Ordered Numbering

3. Third item (starts at 3)
4. Fourth item
5. Fifth item

### Task Lists (GFM)

- [x] Nested unordered & ordered lists
- [x] Loose multi-paragraph list items
- [ ] Toggle **Task Lists** in Modules to compare`,

  code: `# Code Blocks & Legacy Indentation

Fenced block with language:
\`\`\`python
def greet(name: str) -> str:
    # Notice <script> is safely escaped
    return f"Hello, {name}!"
\`\`\`

Indented code block (requires Indented Code module):
    const x = 10;
    const y = 20;
    console.log(x + y);`,

  security: `# HTML Whitelist & Security Demonstration

### 1. Safe Semantic HTML (Requires "HTML Whitelist" Module)
> *Tip: Enable "HTML Whitelist" in the Modules dropdown above to render these tags live!*

Keyboard shortcuts: Press <kbd>Ctrl</kbd> + <kbd>C</kbd> to copy, or <kbd>Cmd</kbd> + <kbd>V</kbd> to paste.

Highlighted text: Use <mark>this highlighted note</mark> for emphasis.

Collapsible details widget:
<details open>
<summary>System Specifications</summary>
Supports semantic HTML elements:
- <sub>subscript</sub> and <sup>superscript</sup>
- <del>deleted text</del> and <ins>inserted text</ins>
- Safe formatting: <b class="highlight">bold with class</b>
</details>

---

### 2. Neutralized Malicious Code (Neutralized by default in Phase 4)
Dangerous script execution is safely escaped:
<script>alert('xss')</script>

Malicious inline handlers are stripped:
<img src="x" onerror="alert(1)">
<b onclick="alert('hack')">Unsafe Event Handler</b>

Unsafe iframe embeds:
<iframe src="https://malicious.example.com"></iframe>

Dangerous protocol URLs are neutralized:
[Dangerous Javascript Link](javascript:alert(1))
[VBScript Link](vbscript:msgbox(1))
[Data URI Link](data:text/html,<script>alert(1)</script>)
[Safe HTTPS Link](https://google.com)`,

  tables: `# GFM Tables Demonstration

| Language | Popularity | Growth | Performance |
| :--- | :---: | ---: | :--- |
| **TypeScript** | High | +35% | \`Fast\` |
| **Rust** | Medium | +85% | \`Ultra-fast\` |
| **Go** | High | +40% | \`Compiled\` |
| **Python** | Highest | +20% | \`Dynamic\` |

Compact table without outer boundary pipes:

Command | Description | Default
--- | --- | ---
build | Compiles production bundle | dist/
test | Runs automated test suite | all
size | Enforces strict size limits | 1,024 bytes core

### Headerless Tables (MultiMD Syntax)

| :--- | ---: |
| Engine | \`TinyMarkdown\` |
| Status | **Active** |
| Core Footprint | ${formatSize(CORE_GZIP_BYTES)} gzipped |`,

  footnotes: `# Footnotes Demonstration

Here is a paragraph with a standard numeric footnote[^1] and a named reference[^details].

Footnotes are numbered sequentially based on their order of appearance in the text, not definition order.

Multiple citations can also reuse the exact same footnote[^1], and inline footnotes^[Inline footnotes require no separate definition block!] work seamlessly too.

Unmatched markers without definitions remain literal: [^missing].

[^1]: This is the first footnote text with a backlink ↩.
[^details]: Named footnotes can contain **bold text**, \`code\`, and [links](https://github.com/SimonEast/TinyMarkdown).
    Indented multi-line continuation is also fully supported.`,

  vitepress: `---
title: VitePress Preset Demo
---

# VitePress Documentation Preset

Frontmatter is stripped automatically, headings get \`id\` + permalink anchors, and GitHub/VitePress extensions work out of the box.

[[toc]]

## Callouts & Containers

> [!TIP]
> GitHub-style alert callouts work alongside VitePress containers.

::: details {open} Expanded by default
Supports \`{open}\` for expanded details blocks and \`{no-title}\` to omit default titles.
:::

::: info {no-title}
A clean callout block without a heading row.
:::

## Annotated Code Blocks

\`\`\`ts {2} [example.ts]
export function greet(name: string) {
  return \`Hello, \${name}!\`; // [!code ++]
  // old line // [!code --]
}
\`\`\`

## Zero-JS Code Groups

::: code-group
\`\`\`sh [npm]
npm install tinymkdown
\`\`\`

\`\`\`sh [pnpm]
pnpm add tinymkdown
\`\`\`

\`\`\`sh [yarn]
yarn add tinymkdown
\`\`\`
:::`,
};

const BASIC_MODULE_IDS = new Set(['headings', 'bold', 'italics', 'inlineCode', 'links']);
const STANDARD_MODULE_IDS = new Set([
  'headings',
  'bold',
  'italics',
  'inlineCode',
  'links',
  'referenceLinks',
  'images',
  'codeBlocks',
  'blockquotes',
  'lists',
  'hr',
  'brs',
]);
const STANDARD_EMPHASIS_IDS = [
  'headings',
  'emphasis',
  'inlineCode',
  'links',
  'referenceLinks',
  'images',
  'codeBlocks',
  'blockquotes',
  'lists',
  'hr',
  'brs',
];
const QA_MODULE_IDS = new Set([
  ...STANDARD_MODULE_IDS,
  'tables',
  'strikethrough',
  'indentedCodeBlocks',
  'autolink',
  'typography',
  'htmlWhitelist',
]);
const GFM_SAFE_MODULE_IDS = new Set([
  ...STANDARD_EMPHASIS_IDS,
  'tables',
  'strikethrough',
  'taskLists',
  'autolink',
  'indentedCodeBlocks',
  'htmlWhitelist',
]);
const GFM_MODULE_IDS = new Set([
  ...STANDARD_EMPHASIS_IDS,
  'tables',
  'strikethrough',
  'taskLists',
  'autolink',
  'indentedCodeBlocks',
  'htmlUnrestricted',
]);
const COMMONMARK_MODULE_IDS = new Set([
  ...STANDARD_EMPHASIS_IDS,
  'indentedCodeBlocks',
  'autolink',
  'htmlUnrestricted',
]);
const VITEPRESS_MODULE_IDS = new Set([
  ...GFM_MODULE_IDS,
  'frontmatter',
  'footnotes',
  'emojis',
  'headingIds',
  'toc',
  'containers',
  'alerts',
  'attrs',
  'codeAnnotations',
  'codeGroups',
  'safeOutput',
]);

/**
 * Default modules enabled on first load (when no cookie is saved) so the
 * default v1.0 + v1.1 demo renders every showcased feature out of the box
 * while staying XSS-safe (`htmlWhitelist` rather than `htmlUnrestricted`).
 */
const DEFAULT_DEMO_MODULE_IDS = new Set([
  ...STANDARD_EMPHASIS_IDS,
  'headingIds',
  'toc',
  'strikethrough',
  'mark',
  'ins',
  'subSup',
  'math',
  'containers',
  'alerts',
  'taskLists',
  'definitionLists',
  'autolink',
  'typography',
  'emojis',
  'indentedCodeBlocks',
  'tables',
  'headerlessTables',
  'footnotes',
  'abbreviations',
  'htmlWhitelist',
  'htmlEntitiesLite',
  'attrs',
]);

const DEMO_PRESETS: Array<{ buttonId: string; moduleIds: Set<string> }> = [
  { buttonId: 'preset-basic', moduleIds: BASIC_MODULE_IDS },
  { buttonId: 'preset-standard', moduleIds: STANDARD_MODULE_IDS },
  { buttonId: 'preset-qa', moduleIds: QA_MODULE_IDS },
  { buttonId: 'preset-gfm-safe', moduleIds: GFM_SAFE_MODULE_IDS },
  { buttonId: 'preset-gfm', moduleIds: GFM_MODULE_IDS },
  { buttonId: 'preset-commonmark', moduleIds: COMMONMARK_MODULE_IDS },
  { buttonId: 'preset-vitepress', moduleIds: VITEPRESS_MODULE_IDS },
];

// Dynamic modules discovered from src/index
const modules: DiscoveredModule[] = getDiscoveredModules();

const COOKIE_MODULES_KEY = 'tinymd_modules_v2';

function getCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]*)'));
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return null;
  }
}

function setCookie(name: string, value: string, days = 365) {
  const maxAge = days * 24 * 60 * 60;
  document.cookie = `${name}=${encodeURIComponent(value)};path=/;max-age=${maxAge};SameSite=Lax`;
}

function loadSavedModules(): Set<string> {
  const saved = getCookie(COOKIE_MODULES_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return new Set(parsed.filter((id) => modules.some((m) => m.id === id)));
      }
    } catch {
      // ignore JSON parse error
    }
  }
  return new Set(DEFAULT_DEMO_MODULE_IDS);
}

function saveActiveModules() {
  setCookie(COOKIE_MODULES_KEY, JSON.stringify([...activeModules]));
}

// State
const activeModules = loadSavedModules();
let currentTab: 'rendered' | 'html' | 'ir' | 'pipeline' | 'code' = 'rendered';
let lastHtml = '';
let lastTupleCount = 0;
let lastStepCount = 0;
let lastCodeSnippet = '';

// DOM elements
const inputEl = document.getElementById('md-input') as HTMLTextAreaElement | null;
const inputStatsEl = document.getElementById('input-stats');
const renderedViewEl = document.getElementById('view-rendered');
const htmlCodeEl = document.getElementById('html-code');
const snippetCodeEl = document.getElementById('snippet-code');
const copySnippetBtnEl = document.getElementById('btn-copy-snippet') as HTMLButtonElement | null;
const headerStatsEl = document.getElementById('header-stats');
const irContainerEl = document.getElementById('ir-container');
const pipelineContainerEl = document.getElementById('pipeline-container');
const moduleListEl = document.getElementById('module-list');
const modulesBtnLabelEl = document.getElementById('modules-btn-label');
const activeCountLabelEl = document.getElementById('active-count-label');
const activeSizeLabelEl = document.getElementById('active-size-label');

function initModulesUI() {
  if (!moduleListEl) return;
  moduleListEl.innerHTML = '';

  for (const mod of modules) {
    const item = document.createElement('label');
    item.className = 'mod-item';

    const left = document.createElement('div');
    left.className = 'mod-item-left';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = activeModules.has(mod.id);
    checkbox.dataset.moduleId = mod.id;

    checkbox.addEventListener('change', () => {
      if (checkbox.checked) {
        activeModules.add(mod.id);
      } else {
        activeModules.delete(mod.id);
      }
      saveActiveModules();
      updateActiveStats();
      renderMarkdown();
    });

    const name = document.createElement('span');
    name.textContent = mod.name;

    left.appendChild(checkbox);
    left.appendChild(name);

    const right = document.createElement('div');
    right.className = 'mod-item-right';

    const categoryBadge = document.createElement('span');
    categoryBadge.className = `mod-badge badge-${mod.category}`;
    categoryBadge.textContent = mod.category;

    right.appendChild(categoryBadge);

    if (mod.gzipBytes) {
      const sizeSpan = document.createElement('span');
      sizeSpan.className = 'badge-size';
      sizeSpan.textContent = formatSize(mod.gzipBytes);
      right.appendChild(sizeSpan);
    }

    item.appendChild(left);
    item.appendChild(right);
    moduleListEl.appendChild(item);
  }

  updateActiveStats();
}

function updateActiveStats() {
  if (modulesBtnLabelEl) {
    modulesBtnLabelEl.textContent = `Modules (${activeModules.size}/${modules.length})`;
  }
  if (activeCountLabelEl) {
    activeCountLabelEl.textContent = `${activeModules.size} modules enabled`;
  }

  // Calculate estimated gzipped size
  let totalGzip = CORE_GZIP_BYTES;

  for (const modId of activeModules) {
    const modGzip = buildStats?.modules?.[modId]?.gzipBytes ?? 200;
    totalGzip += Math.round(modGzip * 0.65); // account for gzip deduplication across shared code
  }

  if (activeSizeLabelEl) {
    activeSizeLabelEl.textContent = `~${formatSize(totalGzip)} gzipped`;
  }

  // Update preset button active state
  updatePresetButtonsState();
}

function updatePresetButtonsState() {
  document.getElementById('preset-core')?.classList.toggle('active', activeModules.size === 0);
  for (const { buttonId, moduleIds } of DEMO_PRESETS) {
    const isMatch =
      activeModules.size === moduleIds.size &&
      [...moduleIds].every((id) => activeModules.has(id));
    document.getElementById(buttonId)?.classList.toggle('active', isMatch);
  }
  document.getElementById('preset-all')?.classList.toggle('active', activeModules.size === modules.length);
}

function updateCheckboxes() {
  if (!moduleListEl) return;
  const checkboxes = moduleListEl.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
  checkboxes.forEach((cb) => {
    const modId = cb.dataset.moduleId;
    if (modId) {
      cb.checked = activeModules.has(modId);
    }
  });
  updateActiveStats();
}

function renderIRTreeGraph(tuples: readonly IRTuple[] | undefined, container: HTMLElement) {
  container.innerHTML = '';
  if (!tuples || tuples.length === 0) {
    container.innerHTML = '<div class="empty-state">No IR tuples generated</div>';
    return;
  }

  let depth = 0;

  tuples.forEach(([tag, content, attrs], idx) => {
    const isClose = tag.startsWith('/');
    const isOpenContainer = content === undefined && !isClose;

    if (isClose) {
      depth = Math.max(0, depth - 1);
    }

    const row = document.createElement('div');
    row.className = 'ir-tree-row';
    row.style.paddingLeft = `${depth * 18}px`;

    // Visual tree guide connector
    const guideSpan = document.createElement('span');
    guideSpan.className = 'ir-guide';
    guideSpan.textContent = depth > 0 ? (isOpenContainer ? '┌─ ' : isClose ? '└─ ' : '├─ ') : '• ';

    const indexSpan = document.createElement('span');
    indexSpan.className = 'ir-index';
    indexSpan.textContent = String(idx).padStart(2, '0');

    const tagBadge = document.createElement('span');
    if (isClose) {
      tagBadge.className = 'ir-tag close';
    } else if (isOpenContainer) {
      tagBadge.className = 'ir-tag open';
    } else {
      tagBadge.className = 'ir-tag block';
    }
    tagBadge.textContent = tag;

    const contentSpan = document.createElement('span');
    contentSpan.className = 'ir-content';
    if (content !== undefined) {
      contentSpan.textContent = JSON.stringify(content);
    } else {
      contentSpan.innerHTML = '<span class="ir-empty">container</span>';
    }

    row.appendChild(guideSpan);
    row.appendChild(indexSpan);
    row.appendChild(tagBadge);
    row.appendChild(contentSpan);

    if (attrs && Object.keys(attrs).length > 0) {
      const attrsSpan = document.createElement('span');
      attrsSpan.className = 'ir-attrs';
      attrsSpan.textContent = JSON.stringify(attrs);
      row.appendChild(attrsSpan);
    }

    container.appendChild(row);

    if (isOpenContainer) {
      depth++;
    }
  });
}

function renderPipeline(snapshots: IRSnapshot[]) {
  if (!pipelineContainerEl) return;
  pipelineContainerEl.innerHTML = '';
  if (snapshots.length === 0) {
    pipelineContainerEl.innerHTML = '<div class="empty-state">No phase snapshots captured</div>';
    return;
  }

  snapshots.forEach((snap, idx) => {
    const card = document.createElement('div');
    card.className = 'phase-card';

    const header = document.createElement('div');
    header.className = 'phase-header';
    const titleEl = document.createElement('div');
    titleEl.className = 'phase-title';

    const stepEl = document.createElement('span');
    stepEl.className = 'phase-step';
    stepEl.textContent = `Step ${idx + 1}`;

    const nameEl = document.createElement('strong');
    nameEl.textContent = snap.name;

    titleEl.append(stepEl, nameEl);

    const badgeEl = document.createElement('span');
    badgeEl.className = 'phase-badge';
    badgeEl.textContent = snap.ir ? `${snap.ir.length} tuples` : 'HTML';

    header.append(titleEl, badgeEl);

    const desc = document.createElement('div');
    desc.className = 'phase-desc';
    desc.textContent = snap.description;

    const body = document.createElement('div');
    body.className = 'phase-body';

    if (snap.ir) {
      renderIRTreeGraph(snap.ir, body);
    } else if (snap.html !== undefined) {
      const pre = document.createElement('pre');
      pre.className = 'phase-html';
      pre.textContent = snap.html;
      body.appendChild(pre);
    }

    card.appendChild(header);
    card.appendChild(desc);
    card.appendChild(body);
    pipelineContainerEl.appendChild(card);
  });
}

function updateHeaderStats() {
  if (!headerStatsEl) return;
  if (currentTab === 'rendered' || currentTab === 'html') {
    const bytes = new Blob([lastHtml]).size;
    headerStatsEl.textContent = formatSize(bytes);
  } else if (currentTab === 'ir') {
    headerStatsEl.textContent = `${lastTupleCount} tuples`;
  } else if (currentTab === 'pipeline') {
    headerStatsEl.textContent = `${lastStepCount} steps`;
  } else if (currentTab === 'code') {
    const lineCount = lastCodeSnippet ? lastCodeSnippet.split('\n').length : 0;
    headerStatsEl.textContent = `${lineCount} lines`;
  }
}

function renderMarkdown() {
  if (!inputEl) return;
  const input = inputEl.value;
  if (inputStatsEl) {
    inputStatsEl.textContent = `${input.length} chars, ${input.split('\n').length} lines`;
  }

  // Get active plugins
  const enabledModules = modules.filter((m) => activeModules.has(m.id));
  const enabled = enabledModules.map((m) => ({
    name: m.name,
    plugin: m.plugin,
  }));

  const inspector = createInspectorParser(enabled);
  const result = inspector.parse(input);

  lastHtml = result.html;
  lastTupleCount = result.ir.length;
  lastStepCount = result.snapshots.length;

  // 1. Rendered DOM
  if (renderedViewEl) {
    renderedViewEl.innerHTML = result.html;
  }

  // 2. Raw HTML
  if (htmlCodeEl) {
    htmlCodeEl.textContent = result.html;
  }

  // 3. Final IR Tree Graph
  if (irContainerEl) {
    renderIRTreeGraph(result.ir, irContainerEl);
  }

  // 4. Phase Pipeline
  renderPipeline(result.snapshots);

  // 5. Generated JS/TS Code Snippet (textContent only for XSS safety)
  lastCodeSnippet = generateParserCode(enabledModules.map((m) => m.id));
  if (snippetCodeEl) {
    snippetCodeEl.textContent = lastCodeSnippet;
  }

  // Update header stats badge
  updateHeaderStats();
}

// Preset button handlers
function setupPresets() {
  const applyModules = (ids: Iterable<string>) => {
    activeModules.clear();
    for (const id of ids) {
      activeModules.add(id);
    }
    saveActiveModules();
    updateCheckboxes();
    renderMarkdown();
  };

  document.getElementById('preset-core')?.addEventListener('click', () => applyModules([]));
  for (const { buttonId, moduleIds } of DEMO_PRESETS) {
    document.getElementById(buttonId)?.addEventListener('click', () => applyModules(moduleIds));
  }
  document.getElementById('preset-all')?.addEventListener('click', () =>
    applyModules(modules.map((m) => m.id).filter((id) => id !== 'commonmarkSpec'))
  );
}

// Dropdown handlers
function setupDropdowns() {
  const samplesDropdown = document.getElementById('dropdown-samples');
  const btnSamples = document.getElementById('btn-samples');

  const modulesDropdown = document.getElementById('dropdown-modules');
  const btnModules = document.getElementById('btn-modules');

  btnSamples?.addEventListener('click', (e) => {
    e.stopPropagation();
    modulesDropdown?.classList.remove('open');
    samplesDropdown?.classList.toggle('open');
  });

  btnModules?.addEventListener('click', (e) => {
    e.stopPropagation();
    samplesDropdown?.classList.remove('open');
    modulesDropdown?.classList.toggle('open');
  });

  // Sample items
  document.querySelectorAll<HTMLElement>('.sample-item').forEach((item) => {
    item.addEventListener('click', () => {
      const sampleKey = item.dataset.sample;
      if (sampleKey && SAMPLES[sampleKey] && inputEl) {
        inputEl.value = SAMPLES[sampleKey];
        renderMarkdown();
      }
      samplesDropdown?.classList.remove('open');
    });
  });

  // Close dropdowns on outside click
  document.addEventListener('click', (e) => {
    const target = e.target as Node;
    if (modulesDropdown && !modulesDropdown.contains(target)) {
      modulesDropdown.classList.remove('open');
    }
    if (samplesDropdown && !samplesDropdown.contains(target)) {
      samplesDropdown.classList.remove('open');
    }
  });

  // Close dropdowns on Escape key press
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      modulesDropdown?.classList.remove('open');
      samplesDropdown?.classList.remove('open');
    }
  });
}

// Tab handlers
function setupTabs() {
  const tabs = document.querySelectorAll<HTMLButtonElement>('.tab-btn');
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      tabs.forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');

      const targetTab = tab.dataset.tab as typeof currentTab;
      currentTab = targetTab;

      document.querySelectorAll('.tab-pane').forEach((pane) => {
        pane.classList.remove('active');
      });
      document.getElementById(`tab-${targetTab}`)?.classList.add('active');

      updateHeaderStats();
    });
  });
}

// Copy button handler for the Show Code tab
function setupCopySnippet() {
  if (!copySnippetBtnEl) return;
  let resetTimer: number | undefined;
  copySnippetBtnEl.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(lastCodeSnippet);
    } catch {
      // Clipboard API may be unavailable in restricted contexts; still surface feedback only on success
      return;
    }
    copySnippetBtnEl.textContent = 'Copied!';
    copySnippetBtnEl.classList.add('copied');
    if (resetTimer !== undefined) {
      window.clearTimeout(resetTimer);
    }
    resetTimer = window.setTimeout(() => {
      copySnippetBtnEl.textContent = 'Copy';
      copySnippetBtnEl.classList.remove('copied');
    }, 1800);
  });
}

// Theme toggle handler (Dark / Light mode)
function setupTheme() {
  const btnTheme = document.getElementById('btn-theme');
  const themeIcon = document.getElementById('theme-icon');

  const savedTheme = localStorage.getItem('tinymd-theme');
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const initialTheme = savedTheme || (prefersDark ? 'dark' : 'light');

  function applyTheme(theme: string) {
    document.documentElement.setAttribute('data-theme', theme);
    if (themeIcon) {
      themeIcon.textContent = theme === 'dark' ? '☀️' : '🌙';
    }
    localStorage.setItem('tinymd-theme', theme);
  }

  applyTheme(initialTheme);

  btnTheme?.addEventListener('click', () => {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    applyTheme(isDark ? 'light' : 'dark');
  });
}

// Initial setup
initShowcase();
initModulesUI();
setupPresets();
setupDropdowns();
setupTabs();
setupCopySnippet();
setupTheme();

if (inputEl) {
  inputEl.value = SAMPLES.standard;
  inputEl.addEventListener('input', renderMarkdown);
  renderMarkdown();
}

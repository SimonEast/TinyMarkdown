import {
  headings,
  bold,
  italics,
  inlineCode,
  codeBlocks,
  blockquotes,
  lists,
  hr,
  links,
  images,
  brs,
  htmlWhitelist,
  indentedCodeBlocks,
} from '../src/index';
import { basicPreset, standardPreset } from '../src/presets/index';
import { createInspectorParser, type IRSnapshot } from './inspector';
import type { IRTuple, Plugin } from '../src/types';

interface ModuleDef {
  id: string;
  name: string;
  description: string;
  plugin: Plugin;
  category: 'block' | 'inline' | 'render';
  defaultEnabled: boolean;
}

const ALL_MODULES: ModuleDef[] = [
  { id: 'headings', name: 'Headings', description: 'ATX headings # to ######', plugin: headings, category: 'block', defaultEnabled: true },
  { id: 'bold', name: 'Bold', description: '**bold** and __bold__', plugin: bold, category: 'inline', defaultEnabled: true },
  { id: 'italics', name: 'Italics', description: '*italic* and _italic_', plugin: italics, category: 'inline', defaultEnabled: true },
  { id: 'inlineCode', name: 'Inline Code', description: '`code` spans with stashing', plugin: inlineCode, category: 'inline', defaultEnabled: true },
  { id: 'links', name: 'Links', description: '[text](url) with safe schemes', plugin: links, category: 'inline', defaultEnabled: true },
  { id: 'images', name: 'Images', description: '![alt](url) images', plugin: images, category: 'inline', defaultEnabled: true },
  { id: 'codeBlocks', name: 'Code Blocks', description: '``` fenced code blocks', plugin: codeBlocks, category: 'block', defaultEnabled: true },
  { id: 'blockquotes', name: 'Blockquotes', description: '> quoted containers', plugin: blockquotes, category: 'block', defaultEnabled: true },
  { id: 'lists', name: 'Lists', description: 'Nested ordered & unordered lists', plugin: lists, category: 'block', defaultEnabled: true },
  { id: 'hr', name: 'Horizontal Rule', description: '---, ***, ___ dividers', plugin: hr, category: 'block', defaultEnabled: true },
  { id: 'brs', name: 'Line Breaks', description: '2 trailing spaces or \\ before newline', plugin: brs, category: 'inline', defaultEnabled: false },
  { id: 'indentedCodeBlocks', name: 'Indented Code', description: '4-space / 1-tab indented code', plugin: indentedCodeBlocks, category: 'block', defaultEnabled: false },
  { id: 'htmlWhitelist', name: 'HTML Whitelist', description: 'Opt-in safe HTML tags/attributes', plugin: htmlWhitelist(), category: 'inline', defaultEnabled: false },
];

const SAMPLES: Record<string, string> = {
  standard: `# TinyMarkdown Interactive Demo

Welcome to **TinyMarkdown** — an ultra-lightweight, modular Markdown parser and HTML renderer!

## Features at a Glance

- **Fast & Minimal**: Zero dependencies, sub-kilobyte core engine.
- **Tree-Shakable**: Import only the modules you need.
- **Secure by Default**: Phase 4 base escaping prevents XSS breakout.

> "Simplicity is the soul of efficiency."
> — Austin Freeman

### Code Example
\`\`\`javascript
import { tinyMarkdown, bold, links } from 'tinymarkdown';
const md = tinyMarkdown(bold, links);
console.log(md('[Docs](https://example.com)').html());
\`\`\`

Here is an unordered list with nesting:
- Module Architecture
  - Core Pipeline Engine (679 B min+gzip)
  - Modular Block & Inline Hooks
- Strict HTML5 compliance
  1. Correct parent li closure
  2. Safe protocol enforcement

Visit the [GitHub Project](https://github.com) or check out an image:
![Tiny Logo](https://via.placeholder.com/120x40/2563eb/ffffff?text=TinyMD "TinyMarkdown Logo")

---
*Built with care for modern web applications.*`,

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
  1. Follow-up step`,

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

  security: `# Security & XSS Penetration Tests

Raw HTML tags are neutralized by default in Phase 4:
<script>alert('xss')</script>
<img src="x" onerror="alert(1)">
<iframe src="https://malicious.example.com"></iframe>

Dangerous protocol URLs are stripped to plain text:
[Dangerous Javascript Link](javascript:alert(1))
[VBScript Link](vbscript:msgbox(1))
[Data URI Link](data:text/html,<script>alert(1)</script>)
[Safe HTTPS Link](https://google.com)`,
};

// State
const activeModules = new Set<string>(
  ALL_MODULES.filter((m) => m.defaultEnabled).map((m) => m.id)
);
let currentTab: 'rendered' | 'html' | 'ir' | 'pipeline' = 'rendered';

// DOM elements
const inputEl = document.getElementById('md-input') as HTMLTextAreaElement;
const inputStatsEl = document.getElementById('input-stats') as HTMLElement;
const renderedViewEl = document.getElementById('view-rendered') as HTMLElement;
const htmlCodeEl = document.getElementById('html-code') as HTMLElement;
const htmlStatsEl = document.getElementById('html-stats') as HTMLElement;
const irContainerEl = document.getElementById('ir-container') as HTMLElement;
const irStatsEl = document.getElementById('ir-stats') as HTMLElement;
const pipelineContainerEl = document.getElementById('pipeline-container') as HTMLElement;
const moduleListEl = document.getElementById('module-list') as HTMLElement;
const activeCountEl = document.getElementById('active-count') as HTMLElement;

function initModulesUI() {
  moduleListEl.innerHTML = '';
  for (const mod of ALL_MODULES) {
    const label = document.createElement('label');
    label.className = `mod-pill ${activeModules.has(mod.id) ? 'active' : ''}`;
    label.title = `${mod.name} (${mod.category}): ${mod.description}`;

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = activeModules.has(mod.id);
    checkbox.addEventListener('change', () => {
      if (checkbox.checked) {
        activeModules.add(mod.id);
        label.classList.add('active');
      } else {
        activeModules.delete(mod.id);
        label.classList.remove('active');
      }
      updateActiveCount();
      renderMarkdown();
    });

    const text = document.createElement('span');
    text.textContent = mod.name;

    label.appendChild(checkbox);
    label.appendChild(text);
    moduleListEl.appendChild(label);
  }
  updateActiveCount();
}

function updateActiveCount() {
  activeCountEl.textContent = `${activeModules.size}/${ALL_MODULES.length} active`;
}

function renderIRTuples(tuples: readonly IRTuple[] | undefined, container: HTMLElement) {
  container.innerHTML = '';
  if (!tuples || tuples.length === 0) {
    container.innerHTML = '<div class="empty-state">No IR tuples generated</div>';
    return;
  }

  tuples.forEach(([tag, content, attrs], idx) => {
    const row = document.createElement('div');
    row.className = 'ir-row';

    const indexSpan = document.createElement('span');
    indexSpan.className = 'ir-index';
    indexSpan.textContent = String(idx).padStart(2, '0');

    const tagBadge = document.createElement('span');
    if (tag.startsWith('/')) {
      tagBadge.className = 'ir-tag close';
    } else if (content === undefined) {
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
      contentSpan.innerHTML = '<span class="ir-empty">container open</span>';
    }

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
  });
}

function renderPipeline(snapshots: IRSnapshot[]) {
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
    header.innerHTML = `
      <div class="phase-title">
        <span class="phase-step">Step ${idx + 1}</span>
        <strong>${snap.name}</strong>
      </div>
      <span class="phase-badge">${snap.ir ? `${snap.ir.length} tuples` : 'HTML'}</span>
    `;

    const desc = document.createElement('div');
    desc.className = 'phase-desc';
    desc.textContent = snap.description;

    const body = document.createElement('div');
    body.className = 'phase-body';

    if (snap.ir) {
      renderIRTuples(snap.ir, body);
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

function renderMarkdown() {
  const input = inputEl.value;
  inputStatsEl.textContent = `${input.length} chars, ${input.split('\n').length} lines`;

  // Get active plugins
  const enabled = ALL_MODULES.filter((m) => activeModules.has(m.id)).map((m) => ({
    name: m.name,
    plugin: m.plugin,
  }));

  const inspector = createInspectorParser(enabled);
  const result = inspector.parse(input);

  // 1. Rendered DOM
  renderedViewEl.innerHTML = result.html;

  // 2. Raw HTML
  htmlCodeEl.textContent = result.html;
  htmlStatsEl.textContent = `${new Blob([result.html]).size} bytes`;

  // 3. Final IR
  irStatsEl.textContent = `${result.ir.length} tuples`;
  renderIRTuples(result.ir, irContainerEl);

  // 4. Phase Pipeline
  renderPipeline(result.snapshots);
}

// Preset button handlers
function setupPresets() {
  document.getElementById('preset-core')?.addEventListener('click', () => {
    activeModules.clear();
    initModulesUI();
    renderMarkdown();
  });

  document.getElementById('preset-basic')?.addEventListener('click', () => {
    activeModules.clear();
    ['headings', 'bold', 'italics', 'inlineCode', 'links'].forEach((id) =>
      activeModules.add(id)
    );
    initModulesUI();
    renderMarkdown();
  });

  document.getElementById('preset-standard')?.addEventListener('click', () => {
    activeModules.clear();
    [
      'headings',
      'bold',
      'italics',
      'inlineCode',
      'links',
      'images',
      'codeBlocks',
      'blockquotes',
      'lists',
      'hr',
    ].forEach((id) => activeModules.add(id));
    initModulesUI();
    renderMarkdown();
  });

  document.getElementById('preset-all')?.addEventListener('click', () => {
    ALL_MODULES.forEach((m) => activeModules.add(m.id));
    initModulesUI();
    renderMarkdown();
  });

  // Sample buttons
  document.querySelectorAll<HTMLButtonElement>('.sample-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sampleKey = btn.dataset.sample;
      if (sampleKey && SAMPLES[sampleKey]) {
        inputEl.value = SAMPLES[sampleKey];
        renderMarkdown();
      }
    });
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
    });
  });
}

// Initial setup
initModulesUI();
setupPresets();
setupTabs();

inputEl.value = SAMPLES.standard;
inputEl.addEventListener('input', renderMarkdown);
renderMarkdown();

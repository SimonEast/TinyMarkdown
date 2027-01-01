import buildStatsRaw from './build-stats.json';
import conformanceRaw from '../tests/conformance/baseline.json';
import { createMarkdownStream, completePartialMarkdown, type MarkdownStream } from '../src/streaming/index';
import { gfmSafe } from '../src/presets/index';

interface BundleMetric {
  rawBytes: number;
  gzipBytes: number;
}

interface BuildStats {
  updatedAt?: string;
  bundles: {
    core: BundleMetric;
    presets: BundleMetric;
    full: BundleMetric;
  };
  modules: Record<string, BundleMetric>;
}

interface ConformanceSection {
  passed: number;
  total: number;
  passRate: string;
}

interface ConformanceProfile {
  passed: number;
  failed: number;
  passRate: string;
  sections: Record<string, ConformanceSection>;
}

interface ConformanceBaseline {
  spec: string;
  version: string;
  totalExamples: number;
  profiles: {
    standard: ConformanceProfile;
    fullSafe: ConformanceProfile;
    fullCommonMark: ConformanceProfile;
    commonmarkSpecSafe: ConformanceProfile;
    commonmarkSpecFull: ConformanceProfile;
  };
}

interface ModuleMeta {
  presets: string[];
  summary: string;
}

const buildStats = buildStatsRaw as unknown as BuildStats;
const conformance = conformanceRaw as unknown as ConformanceBaseline;
const KB_THRESHOLD_BYTES = 1536; // 1.5 KB

/**
 * Concise 7-preset membership and descriptions for every module in `src/modules/`,
 * matching `README.md`. Sizes are merged dynamically from live build metrics.
 */
const MODULE_META: Record<string, ModuleMeta> = {
  mark: {
    presets: [],
    summary: '==highlighted== text (<mark>)',
  },
  ins: {
    presets: [],
    summary: '++inserted++ text (<ins>)',
  },
  strikethrough: {
    presets: ['qa', 'gfmSafe', 'gfm', 'vitepress'],
    summary: '~~deleted~~ text',
  },
  subSup: {
    presets: [],
    summary: '~subscript~ and ^superscript^',
  },
  italics: {
    presets: ['basic', 'standard', 'qa'],
    summary: 'Simple *italic* / _italic_',
  },
  taskLists: {
    presets: ['gfmSafe', 'gfm', 'vitepress'],
    summary: '- [ ] / - [x] checkboxes',
  },
  bold: {
    presets: ['basic', 'standard', 'qa'],
    summary: 'Simple **bold** / __bold__',
  },
  brs: {
    presets: ['standard', 'qa', 'gfmSafe', 'gfm', 'commonmark', 'vitepress'],
    summary: 'Hard line breaks (two trailing spaces or \\)',
  },
  hr: {
    presets: ['standard', 'qa', 'gfmSafe', 'gfm', 'commonmark', 'vitepress'],
    summary: '--- / *** / ___ horizontal rules',
  },
  inlineCode: {
    presets: ['basic', 'standard', 'qa', 'gfmSafe', 'gfm', 'commonmark', 'vitepress'],
    summary: '`code` and ``code`` spans',
  },
  typography: {
    presets: ['qa'],
    summary: 'Smart quotes, -- en-dash, --- em-dash, ...',
  },
  headerlessTables: {
    presets: [],
    summary: 'MultiMarkdown tables without a header row',
  },
  indentedCodeBlocks: {
    presets: ['qa', 'gfmSafe', 'gfm', 'commonmark', 'vitepress'],
    summary: '4-space indented code blocks',
  },
  definitionLists: {
    presets: [],
    summary: 'MultiMarkdown (:) / Pandoc (~) <dl> definition lists',
  },
  headings: {
    presets: ['basic', 'standard', 'qa', 'gfmSafe', 'gfm', 'commonmark', 'vitepress'],
    summary: '# Headings and underlined (=== / ---) headings',
  },
  alerts: {
    presets: ['vitepress'],
    summary: 'GitHub / Obsidian > [!NOTE] callout alerts',
  },
  tables: {
    presets: ['qa', 'gfmSafe', 'gfm', 'vitepress'],
    summary: 'GFM pipe tables with column alignment',
  },
  frontmatter: {
    presets: ['vitepress'],
    summary: 'Strips leading YAML (---) / TOML (+++) frontmatter',
  },
  codeBlocks: {
    presets: ['standard', 'qa', 'gfmSafe', 'gfm', 'commonmark', 'vitepress'],
    summary: 'Fenced ``` and ~~~ code blocks',
  },
  codeHighlight: {
    presets: [],
    summary: 'Zero-dependency connector for Shiki, Prism, or custom highlighters',
  },
  links: {
    presets: ['basic', 'standard', 'qa', 'gfmSafe', 'gfm', 'commonmark', 'vitepress'],
    summary: 'Inline [text](url "title") links',
  },
  abbreviations: {
    presets: [],
    summary: 'MultiMarkdown *[TERM]: Expansion <abbr> definitions',
  },
  htmlEntitiesLite: {
    presets: [],
    summary: 'Lightweight opt-in decoder for numeric + 80 security/publishing named entities with browser pass-through',
  },
  math: {
    presets: [],
    summary: 'Currency-safe $...$ inline and $$...$$ display TeX math',
  },
  emphasis: {
    presets: ['gfmSafe', 'gfm', 'commonmark', 'vitepress'],
    summary: 'Full CommonMark bold & italic nesting',
  },
  containers: {
    presets: ['vitepress'],
    summary: 'VitePress ::: info, tip, warning, danger, details, raw containers',
  },
  codeGroups: {
    presets: ['vitepress'],
    summary: 'Zero-JS tabbed code groups (::: code-group ... :::)',
  },
  autolink: {
    presets: ['qa', 'gfmSafe', 'gfm', 'commonmark', 'vitepress'],
    summary: '<https://...>, <email>, and bare URLs/domains',
  },
  footnotes: {
    presets: ['vitepress'],
    summary: 'MultiMarkdown [^id] and ^[inline] footnotes',
  },
  headingIds: {
    presets: ['vitepress'],
    summary: 'Auto-generated URL-safe heading id slugs & # anchors',
  },
  images: {
    presets: ['standard', 'qa', 'gfmSafe', 'gfm', 'commonmark', 'vitepress'],
    summary: 'Inline ![alt](src "title") images',
  },
  emojis: {
    presets: ['vitepress'],
    summary: 'GitHub :shortcode: emojis (116 built-in + custom map)',
  },
  blockquotes: {
    presets: ['standard', 'qa', 'gfmSafe', 'gfm', 'commonmark', 'vitepress'],
    summary: 'Nested > blockquotes',
  },
  toc: {
    presets: ['vitepress'],
    summary: 'Nested <nav> Table of Contents for [[toc]] / [TOC]',
  },
  safeOutput: {
    presets: [],
    summary: 'Phase-6b output hardening (rel, targetBlank, referrerPolicy, lazyImages, idPrefix)',
  },
  htmlWhitelist: {
    presets: ['qa', 'gfmSafe'],
    summary: 'Allowlist for safe HTML tags and attributes',
  },
  htmlUnrestricted: {
    presets: ['gfm', 'commonmark', 'vitepress'],
    summary: 'Raw HTML blocks and inline tags (trusted input only)',
  },
  codeAnnotations: {
    presets: ['vitepress'],
    summary: 'VitePress fenced code annotations ({1,4-6}, :line-numbers, [title], magic comments)',
  },
  lists: {
    presets: ['standard', 'qa', 'gfmSafe', 'gfm', 'commonmark', 'vitepress'],
    summary: 'Ordered, unordered, nested, tight, and loose lists',
  },
  markdownInHtml: {
    presets: [],
    summary: 'Safe <div markdown="1"> / <span markdown="span"> containers',
  },
  referenceLinks: {
    presets: ['standard', 'qa', 'gfmSafe', 'gfm', 'commonmark', 'vitepress'],
    summary: 'Reference links & images ([text][id], [id][], [id], ![alt][id])',
  },
  attrs: {
    presets: ['vitepress'],
    summary: 'Allowlisted {.class #id key=val} attributes (incl. classes())',
  },
  htmlEntities: {
    presets: [],
    summary: 'Strictly opt-in CommonMark §2.5 decoder for numeric and all 2,125 HTML5 named entities',
  },
  commonmarkSpec: {
    presets: [],
    summary: 'Opt-in composable CommonMark 0.31.2 parser (652/652 = 100%, secure by default)',
  },
};

/**
 * Formats a byte count into a human-readable string:
 * - `<= 1,536 bytes` (<= 1.5 KB): `X,XXX bytes` (never `B`)
 * - `> 1,536 bytes` (> 1.5 KB): `X.XX KB` (2 decimal places)
 */
export function formatSize(bytes: number): string {
  if (bytes > KB_THRESHOLD_BYTES) {
    return `${(bytes / 1024).toFixed(2)} KB`;
  }
  return `${bytes.toLocaleString('en-US')} bytes`;
}

/**
 * Copies text to the clipboard, falling back to a temporary textarea when
 * `navigator.clipboard` is unavailable (e.g., non-HTTPS local preview).
 */
async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }

  try {
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', 'true');
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.appendChild(helper);
    helper.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(helper);
    return ok;
  } catch {
    return false;
  }
}

/** Hydrates all `[data-stat]` placeholders across the showcase page. */
function hydrateInlineStats() {
  const { core, presets, full } = buildStats.bundles;
  const moduleCount = Object.keys(buildStats.modules).length;
  const simpleEmphasisBytes =
    (buildStats.modules.bold?.gzipBytes ?? 0) + (buildStats.modules.italics?.gzipBytes ?? 0);
  const fullEmphasisBytes = buildStats.modules.emphasis?.gzipBytes ?? 0;

  const statValues: Record<string, string> = {
    'core-size': formatSize(core.gzipBytes),
    'core-size-badge': `Core: ${formatSize(core.gzipBytes)} gzipped`,
    'presets-size': formatSize(presets.gzipBytes),
    'full-size': formatSize(full.gzipBytes),
    'module-count': String(moduleCount),
    'simple-emphasis-size': formatSize(simpleEmphasisBytes),
    'full-emphasis-size': formatSize(fullEmphasisBytes),
    'cm-version': conformance.version,
    'cm-total': String(conformance.totalExamples),
    'cm-spec-full-rate': conformance.profiles.commonmarkSpecFull.passRate,
    'cm-spec-safe-rate': conformance.profiles.commonmarkSpecSafe.passRate,
    'cm-full-rate': conformance.profiles.commonmarkSpecFull.passRate.replace(/\.0%$/, '%'),
    'cm-safe-rate': conformance.profiles.fullSafe.passRate,
    'cm-standard-rate': conformance.profiles.standard.passRate,
  };

  document.querySelectorAll<HTMLElement>('[data-stat]').forEach((el) => {
    const key = el.dataset.stat;
    if (key && statValues[key] !== undefined) {
      el.textContent = statValues[key];
    }
  });
}

/** Renders the Core / Presets / Full bundle summary table from `demo/build-stats.json`. */
function renderBundleSummaryTable() {
  const tbody = document.getElementById('bundle-summary-body');
  if (!tbody) return;
  tbody.innerHTML = '';

  const moduleCount = Object.keys(buildStats.modules).length;
  const rows: Array<{ name: string; detail: string; metric: BundleMetric; highlight?: boolean }> = [
    {
      name: 'Core Engine',
      detail: 'tinyMarkdown + utils',
      metric: buildStats.bundles.core,
      highlight: true,
    },
    {
      name: 'Presets Bundle',
      detail: 'all 7 presets combined, pre-tree-shaking',
      metric: buildStats.bundles.presets,
    },
    {
      name: 'Full Library',
      detail: `all ${moduleCount} modules, incl. opt-in htmlEntities`,
      metric: buildStats.bundles.full,
    },
  ];

  for (const row of rows) {
    const tr = document.createElement('tr');
    if (row.highlight) tr.className = 'row-highlight';

    const tdName = document.createElement('td');
    const strong = document.createElement('strong');
    strong.textContent = row.name;
    const sub = document.createElement('span');
    sub.className = 'table-sub';
    sub.textContent = ` (${row.detail})`;
    tdName.appendChild(strong);
    tdName.appendChild(sub);

    const tdRaw = document.createElement('td');
    tdRaw.className = 'num-cell';
    tdRaw.textContent = formatSize(row.metric.rawBytes);

    const tdGzip = document.createElement('td');
    tdGzip.className = 'num-cell';
    const gzipStrong = document.createElement('strong');
    gzipStrong.textContent = formatSize(row.metric.gzipBytes);
    tdGzip.appendChild(gzipStrong);

    tr.appendChild(tdName);
    tr.appendChild(tdRaw);
    tr.appendChild(tdGzip);
    tbody.appendChild(tr);
  }
}

/** Renders the per-module gzipped size breakdown sorted smallest-first. */
function renderModuleSizesTable() {
  const tbody = document.getElementById('module-sizes-body');
  if (!tbody) return;
  tbody.innerHTML = '';

  const entries = Object.entries(buildStats.modules).sort(
    ([idA, a], [idB, b]) => a.gzipBytes - b.gzipBytes || idA.localeCompare(idB)
  );

  for (const [id, metric] of entries) {
    const meta = MODULE_META[id] ?? { presets: [], summary: '' };
    const tr = document.createElement('tr');

    const tdMod = document.createElement('td');
    const code = document.createElement('code');
    code.textContent = id;
    tdMod.appendChild(code);

    const tdGzip = document.createElement('td');
    tdGzip.className = 'num-cell';
    tdGzip.textContent = formatSize(metric.gzipBytes);

    const tdPresets = document.createElement('td');
    if (meta.presets.length === 0) {
      const dash = document.createElement('span');
      dash.className = 'table-sub';
      dash.textContent = '—';
      tdPresets.appendChild(dash);
    } else {
      meta.presets.forEach((presetName, idx) => {
        if (idx > 0) tdPresets.appendChild(document.createTextNode(' '));
        const pill = document.createElement('span');
        pill.className = 'preset-tag';
        pill.textContent = presetName;
        tdPresets.appendChild(pill);
      });
    }

    const tdSummary = document.createElement('td');
    tdSummary.textContent = meta.summary;

    tr.appendChild(tdMod);
    tr.appendChild(tdGzip);
    tr.appendChild(tdPresets);
    tr.appendChild(tdSummary);
    tbody.appendChild(tr);
  }
}

/** Renders CommonMark 0.31.2 conformance profile bars and high-coverage highlights. */
function renderConformanceSection() {
  const profilesContainer = document.getElementById('conformance-profiles');
  if (profilesContainer) {
    profilesContainer.innerHTML = '';

    const profileRows: Array<{
      label: string;
      description: string;
      profile: ConformanceProfile;
      tone: 'primary' | 'safe' | 'muted';
    }> = [
      {
        label: 'commonmarkSpec (full opt-in, trusted input)',
        description:
          'tinyMarkdown(commonmarkSpec({ allowRawHtml: true, allowAnyScheme: true, allowEntityInfoString: true }), htmlEntities) — full spec parity',
        profile: conformance.profiles.commonmarkSpecFull,
        tone: 'primary',
      },
      {
        label: 'commonmarkSpec (XSS-safe default)',
        description:
          'Intentional security win: URL & fenced-code info-string security gates stay active by default (only 6 intentionally blocked XSS/scheme spec examples)',
        profile: conformance.profiles.commonmarkSpecSafe,
        tone: 'safe',
      },
    ];

    for (const item of profileRows) {
      const pct = (item.profile.passed / conformance.totalExamples) * 100;

      const card = document.createElement('div');
      card.className = 'conformance-row';

      const top = document.createElement('div');
      top.className = 'conformance-row-top';

      const titleWrap = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = item.label;
      const desc = document.createElement('p');
      desc.className = 'conformance-desc';
      desc.textContent = item.description;
      titleWrap.appendChild(title);
      titleWrap.appendChild(desc);

      const scoreWrap = document.createElement('div');
      scoreWrap.className = 'conformance-score';
      const rate = document.createElement('span');
      rate.className = 'conformance-rate';
      rate.textContent = item.profile.passRate;
      const fraction = document.createElement('span');
      fraction.className = 'conformance-fraction';
      fraction.textContent = `${item.profile.passed} / ${conformance.totalExamples}`;
      scoreWrap.appendChild(rate);
      scoreWrap.appendChild(fraction);

      top.appendChild(titleWrap);
      top.appendChild(scoreWrap);

      const track = document.createElement('div');
      track.className = 'progress-track';
      const fill = document.createElement('div');
      fill.className = `progress-fill progress-${item.tone}`;
      fill.style.width = `${pct.toFixed(1)}%`;
      track.appendChild(fill);

      card.appendChild(top);
      card.appendChild(track);
      profilesContainer.appendChild(card);
    }
  }

  const highlightsEl = document.getElementById('conformance-highlights');
  if (highlightsEl) {
    highlightsEl.innerHTML = '';

    const featuredSections = [
      'Emphasis and strong emphasis',
      'HTML blocks',
      'Fenced code blocks',
      'Images',
      'Raw HTML',
      'ATX headings',
      'Hard line breaks',
      'Backslash escapes',
      'Indented code blocks',
      'Paragraphs',
      'Thematic breaks',
      'Link reference definitions',
      'Code spans',
      'Lists',
    ];

    const sections = conformance.profiles.commonmarkSpecFull.sections;
    for (const name of featuredSections) {
      const stats = sections[name];
      if (!stats) continue;

      const chip = document.createElement('span');
      chip.className = 'highlight-chip';

      const label = document.createElement('span');
      label.textContent = name;

      const rate = document.createElement('strong');
      rate.textContent = stats.passRate.replace(/\.0%$/, '%');

      chip.appendChild(label);
      chip.appendChild(rate);
      highlightsEl.appendChild(chip);
    }
  }
}

/** Wires copy-to-clipboard buttons for the install command and quickstart code panels. */
function setupCopyButtons() {
  const installBtn = document.getElementById('btn-copy-install');
  if (installBtn) {
    installBtn.addEventListener('click', async () => {
      const cmd = installBtn.dataset.copy ?? 'npm install tinymkdown';
      const ok = await copyText(cmd);
      const labelEl = installBtn.querySelector<HTMLElement>('.copy-label');
      if (ok && labelEl) {
        const previous = labelEl.textContent ?? 'Copy';
        labelEl.textContent = 'Copied!';
        installBtn.classList.add('copied');
        window.setTimeout(() => {
          labelEl.textContent = previous;
          installBtn.classList.remove('copied');
        }, 1800);
      }
    });
  }

  document.querySelectorAll<HTMLButtonElement>('.qs-copy-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const panel = btn.closest('.qs-panel');
      const code = panel?.querySelector('pre code')?.textContent ?? '';
      if (!code) return;
      const ok = await copyText(code);
      if (ok) {
        const previous = btn.textContent ?? 'Copy';
        btn.textContent = 'Copied!';
        btn.classList.add('copied');
        window.setTimeout(() => {
          btn.textContent = previous;
          btn.classList.remove('copied');
        }, 1800);
      }
    });
  });
}

/** Wires the Quickstart code example tab switcher. */
function setupQuickstartTabs() {
  const buttons = document.querySelectorAll<HTMLButtonElement>('.qs-tab-btn');
  const panels = document.querySelectorAll<HTMLElement>('.qs-panel');

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.qsTab;
      if (!target) return;

      buttons.forEach((b) => {
        const isActive = b === btn;
        b.classList.toggle('active', isActive);
        b.setAttribute('aria-selected', String(isActive));
      });

      panels.forEach((panel) => {
        panel.classList.toggle('active', panel.id === `qs-panel-${target}`);
      });
    });
  });
}

/**
 * Realistic multi-block LLM response streamed token-by-token inside `#streaming`
 * to demonstrate headings, bold text, inline code, fenced code blocks, links,
 * and bullet lists with committed-vs-active DOM partitioning.
 */
const STREAM_SAMPLE = `### Streaming Markdown in TinyMarkdown

Use **createMarkdownStream** with \`completePartialMarkdown\` to render tokens **flicker-free** as they arrive.

\`\`\`ts
import { gfmSafe } from 'tinymkdown/presets';
import { createMarkdownStream, completePartialMarkdown } from 'tinymkdown/streaming';

const stream = createMarkdownStream(gfmSafe, {
  heal: completePartialMarkdown,
});
stream.append(tokenChunk);
\`\`\`

Read the docs on [GitHub](https://github.com/SimonEast/TinyMarkdown) for integration recipes:

- **Fast single-pass scanning** as each new line arrives
- **Finished blocks stay locked** so text selection never jumps
- **Safe by default** to guard against unsafe AI output`;

type StreamState = 'streaming' | 'paused' | 'editing' | 'complete';

/**
 * Wires the interactive LLM & chat streaming showcase using the real
 * `createMarkdownStream` and `completePartialMarkdown` utilities.
 */
function setupStreamingShowcase() {
  const toggleBtn = document.getElementById('btn-stream-toggle') as HTMLButtonElement | null;
  const replayBtn = document.getElementById('btn-stream-replay') as HTMLButtonElement | null;
  const healToggle = document.getElementById('stream-heal-toggle') as HTMLInputElement | null;
  const statePill = document.getElementById('stream-state-pill');
  const committedCountEl = document.getElementById('stream-committed-count');
  const rawInputEl = document.getElementById('stream-raw-input') as HTMLTextAreaElement | null;
  const renderedViewEl = document.getElementById('stream-rendered-output');
  const committedEl = document.getElementById('stream-committed');
  const activeEl = document.getElementById('stream-active');

  if (
    !toggleBtn ||
    !replayBtn ||
    !healToggle ||
    !statePill ||
    !committedCountEl ||
    !rawInputEl ||
    !committedEl ||
    !activeEl
  ) {
    return;
  }

  const CHUNK_SIZE = 3;
  const TICK_MS = 42;
  const reducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let pos = 0;
  let renderedCommittedCount = 0;
  let state: StreamState = 'paused';
  let timerId: number | null = null;
  let stream: MarkdownStream = createStreamInstance();

  function createStreamInstance(): MarkdownStream {
    return createMarkdownStream(
      gfmSafe,
      healToggle!.checked ? { heal: completePartialMarkdown } : undefined
    );
  }

  function stopTimer() {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
  }

  function updateStatusUI(nextState: StreamState, committedLen: number) {
    state = nextState;
    statePill!.classList.remove('is-streaming', 'is-paused', 'is-complete');
    if (nextState === 'streaming') {
      statePill!.textContent = 'Streaming…';
      statePill!.classList.add('is-streaming');
      toggleBtn!.textContent = 'Pause';
      toggleBtn!.setAttribute('aria-label', 'Pause streaming demo');
    } else if (nextState === 'paused') {
      statePill!.textContent = 'Paused';
      statePill!.classList.add('is-paused');
      toggleBtn!.textContent = 'Play';
      toggleBtn!.setAttribute('aria-label', 'Resume streaming demo');
    } else if (nextState === 'editing') {
      statePill!.textContent = 'Editing';
      statePill!.classList.add('is-paused');
      toggleBtn!.textContent = 'Play';
      toggleBtn!.setAttribute('aria-label', 'Replay streaming demo');
    } else {
      statePill!.textContent = 'Complete';
      statePill!.classList.add('is-complete');
      toggleBtn!.textContent = 'Play';
      toggleBtn!.setAttribute('aria-label', 'Replay streaming demo');
    }
    committedCountEl!.textContent = `Finished blocks: ${committedLen}`;
  }

  function syncDomFromStream(isComplete: boolean, shouldUpdateInput: boolean, shouldAutoScroll: boolean) {
    const { committed, active } = stream.blocks();

    // Only replace committed DOM nodes if a late definition triggered a full re-render
    if (committed.length < renderedCommittedCount) {
      committedEl!.innerHTML = '';
      renderedCommittedCount = 0;
    }

    for (let i = renderedCommittedCount; i < committed.length; i++) {
      const node = document.createElement('div');
      node.className = 'stream-block-node';
      node.innerHTML = committed[i];
      committedEl!.appendChild(node);
    }
    renderedCommittedCount = committed.length;

    activeEl!.innerHTML = active;
    activeEl!.style.display = active ? 'block' : 'none';
    if (shouldUpdateInput) {
      rawInputEl!.value = STREAM_SAMPLE.slice(0, pos);
    }
    // Keep newly streamed lines at the bottom visible in both panes
    if (shouldAutoScroll) {
      rawInputEl!.scrollTop = rawInputEl!.scrollHeight;
      if (renderedViewEl) {
        renderedViewEl.scrollTop = renderedViewEl.scrollHeight;
      }
    }
    updateStatusUI(isComplete ? 'complete' : state, committed.length);
  }

  function renderFromSource(source: string, shouldFlush: boolean, nextState: StreamState, shouldAutoScroll: boolean) {
    stream = createStreamInstance();
    committedEl!.innerHTML = '';
    renderedCommittedCount = 0;

    if (source.length > 0) {
      stream.append(source);
    }
    if (shouldFlush) {
      stream.flush();
    }
    state = nextState;
    syncDomFromStream(nextState === 'complete', false, shouldAutoScroll);
  }

  function resetStreamState() {
    stopTimer();
    pos = 0;
    renderedCommittedCount = 0;
    stream = createStreamInstance();
    committedEl!.innerHTML = '';
    activeEl!.innerHTML = '';
    activeEl!.style.display = 'none';
    rawInputEl!.value = '';
    rawInputEl!.scrollTop = 0;
    if (renderedViewEl) {
      renderedViewEl.scrollTop = 0;
    }
  }

  function finishImmediately() {
    stopTimer();
    const remaining = STREAM_SAMPLE.slice(pos);
    if (remaining) {
      stream.append(remaining);
      pos = STREAM_SAMPLE.length;
    }
    stream.flush();
    syncDomFromStream(true, true, true);
  }

  function step() {
    if (pos >= STREAM_SAMPLE.length) {
      finishImmediately();
      return;
    }
    const nextPos = Math.min(STREAM_SAMPLE.length, pos + CHUNK_SIZE);
    const chunk = STREAM_SAMPLE.slice(pos, nextPos);
    pos = nextPos;
    stream.append(chunk);

    if (pos >= STREAM_SAMPLE.length) {
      stream.flush();
      stopTimer();
      syncDomFromStream(true, true, true);
    } else {
      syncDomFromStream(false, true, true);
    }
  }

  function startStreaming() {
    stopTimer();
    if (state === 'editing' || pos >= STREAM_SAMPLE.length) {
      resetStreamState();
    }
    state = 'streaming';
    updateStatusUI('streaming', renderedCommittedCount);
    const tickOverride = (window as unknown as { __TINYMD_STREAM_TICK_MS__?: number }).__TINYMD_STREAM_TICK_MS__;
    const tickMs = typeof tickOverride === 'number' && tickOverride > 0 ? tickOverride : TICK_MS;
    timerId = window.setInterval(step, tickMs);
  }

  toggleBtn.addEventListener('click', () => {
    if (state === 'streaming') {
      stopTimer();
      updateStatusUI('paused', renderedCommittedCount);
    } else {
      startStreaming();
    }
  });

  replayBtn.addEventListener('click', () => {
    resetStreamState();
    startStreaming();
  });

  rawInputEl.addEventListener('input', () => {
    stopTimer();
    // Re-parse without flush() so trailing partial syntax responds live to editing and Auto-heal
    renderFromSource(rawInputEl.value, false, 'editing', false);
  });

  healToggle.addEventListener('change', () => {
    const shouldFlush = state === 'complete';
    renderFromSource(rawInputEl.value, shouldFlush, state, false);
  });

  // Initial load: render full output immediately for reduced motion, else animate
  if (reducedMotion) {
    finishImmediately();
  } else {
    startStreaming();
  }
}

/** Initializes all dynamic data and interactive controls for the showcase page. */
export function initShowcase() {
  hydrateInlineStats();
  renderBundleSummaryTable();
  renderModuleSizesTable();
  renderConformanceSection();
  setupCopyButtons();
  setupQuickstartTabs();
  setupStreamingShowcase();
}

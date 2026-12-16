import buildStatsRaw from './build-stats.json';
import conformanceRaw from '../tests/conformance/baseline.json';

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
  };
}

interface ModuleMeta {
  presets: string[];
  summary: string;
}

const buildStats = buildStatsRaw as unknown as BuildStats;
const conformance = conformanceRaw as unknown as ConformanceBaseline;

/**
 * Concise preset membership and descriptions for every module in `src/modules/`,
 * matching `README.md`. Sizes are merged dynamically from `demo/build-stats.json`.
 */
const MODULE_META: Record<string, ModuleMeta> = {
  strikethrough: { presets: [], summary: '~~deleted~~ text' },
  italics: { presets: ['basic', 'standard'], summary: 'Simple *italic* / _italic_' },
  bold: { presets: ['basic', 'standard'], summary: 'Simple **bold** / __bold__' },
  taskLists: { presets: [], summary: '- [ ] / - [x] checkboxes' },
  brs: { presets: ['standard'], summary: 'Hard line breaks (two trailing spaces or \\)' },
  hr: { presets: ['standard'], summary: '--- / *** / ___ horizontal rules' },
  typography: { presets: [], summary: 'Smart quotes, -- en-dash, --- em-dash, ...' },
  blockquotes: { presets: ['standard'], summary: 'Nested > blockquotes' },
  inlineCode: { presets: ['basic', 'standard'], summary: '`code` and ``code`` spans' },
  headings: { presets: ['basic', 'standard'], summary: '# Headings and underlined (=== / ---) headings' },
  indentedCodeBlocks: { presets: [], summary: '4-space indented code blocks' },
  headerlessTables: { presets: [], summary: 'MultiMarkdown tables without a header row' },
  tables: { presets: [], summary: 'GFM pipe tables with column alignment' },
  codeBlocks: { presets: ['standard'], summary: 'Fenced ``` and ~~~ code blocks' },
  links: { presets: ['basic', 'standard'], summary: 'Inline [text](url "title") links' },
  footnotes: { presets: [], summary: 'MultiMarkdown [^id] footnotes' },
  images: { presets: ['standard'], summary: 'Inline ![alt](src "title") images' },
  autolink: { presets: [], summary: '<https://...>, <email>, and bare URLs/domains' },
  emphasis: { presets: [], summary: 'Full CommonMark bold & italic nesting' },
  htmlWhitelist: { presets: [], summary: 'Allowlist for safe HTML tags and attributes' },
  lists: { presets: ['standard'], summary: 'Ordered, unordered, nested, tight, and loose lists' },
  htmlUnrestricted: { presets: [], summary: 'Raw HTML blocks and inline tags (trusted input only)' },
  referenceLinks: { presets: ['standard'], summary: 'Reference links & images ([text][id], [id][], [id], ![alt][id])' },
};

/** Formats a byte count with thousands separators (e.g., 12088 -> "12,088 B"). */
function formatBytes(bytes: number): string {
  return `${bytes.toLocaleString('en-US')} B`;
}

/** Formats a byte count in kibibytes to two decimal places (e.g., 847 -> "0.83 KB"). */
function formatKb(bytes: number): string {
  return `${(bytes / 1024).toFixed(2)} KB`;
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
    'core-bytes': formatBytes(core.gzipBytes),
    'core-bytes-long': `${core.gzipBytes.toLocaleString('en-US')} bytes`,
    'core-kb': formatKb(core.gzipBytes),
    'presets-kb': formatKb(presets.gzipBytes),
    'full-kb': formatKb(full.gzipBytes),
    'module-count': String(moduleCount),
    'simple-emphasis-bytes': `${simpleEmphasisBytes} bytes`,
    'full-emphasis-kb': formatKb(fullEmphasisBytes),
    'cm-version': conformance.version,
    'cm-total': String(conformance.totalExamples),
    'cm-full-rate': conformance.profiles.fullCommonMark.passRate,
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
      detail: 'basicPreset + standardPreset',
      metric: buildStats.bundles.presets,
    },
    {
      name: 'Full Library',
      detail: `all ${moduleCount} modules`,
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
    tdRaw.textContent = formatBytes(row.metric.rawBytes);

    const tdGzip = document.createElement('td');
    tdGzip.className = 'num-cell';
    const gzipStrong = document.createElement('strong');
    gzipStrong.textContent = formatBytes(row.metric.gzipBytes);
    const kbSpan = document.createElement('span');
    kbSpan.className = 'table-sub';
    kbSpan.textContent = ` (${formatKb(row.metric.gzipBytes)})`;
    tdGzip.appendChild(gzipStrong);
    tdGzip.appendChild(kbSpan);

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
    ([, a], [, b]) => a.gzipBytes - b.gzipBytes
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
    tdGzip.textContent = formatBytes(metric.gzipBytes);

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
        label: 'CommonMark opt-in',
        description: 'standardPreset (emphasis) + tables, indentedCodeBlocks, autolink, htmlUnrestricted',
        profile: conformance.profiles.fullCommonMark,
        tone: 'primary',
      },
      {
        label: 'Full XSS-safe',
        description: 'standardPreset + tables, headerlessTables, indentedCodeBlocks, footnotes, autolink, htmlWhitelist()',
        profile: conformance.profiles.fullSafe,
        tone: 'safe',
      },
      {
        label: 'tinyMarkdownStandard',
        description: 'Minimal default preset (leaves out raw HTML, indented code, autolinks, and nested emphasis)',
        profile: conformance.profiles.standard,
        tone: 'muted',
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
      'ATX headings',
      'Hard line breaks',
      'HTML blocks',
      'Fenced code blocks',
      'Emphasis and strong emphasis',
      'Backslash escapes',
      'Indented code blocks',
      'Images',
      'Lists',
    ];

    const sections = conformance.profiles.fullCommonMark.sections;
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
      const cmd = installBtn.dataset.copy ?? 'npm install tinymarkdown';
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

/** Initializes all dynamic data and interactive controls for the showcase page. */
export function initShowcase() {
  hydrateInlineStats();
  renderBundleSummaryTable();
  renderModuleSizesTable();
  renderConformanceSection();
  setupCopyButtons();
  setupQuickstartTabs();
}

import katex from 'katex';
import * as TinyMD from '../src/index';
import type { Plugin, Hook } from '../src/types';
import buildStatsRaw from './build-stats.json';

export interface DiscoveredModule {
  id: string;
  name: string;
  description?: string;
  plugin: Plugin;
  category: 'block' | 'inline' | 'render';
  rawBytes?: number;
  gzipBytes?: number;
  priority?: number;
}

const EXCLUDED_KEYS = new Set([
  'tinyMarkdown',
  'basic',
  'standard',
  'qa',
  'gfmSafe',
  'gfm',
  'commonmark',
  'commonmarkFull',
  'vitepress',
  'shikiHighlighter',
  'prismHighlighter',
  'tinyMarkdownBasic',
  'tinyMarkdownStandard',
  'tinyMarkdownQa',
  'tinyMarkdownGfmSafe',
  'tinyMarkdownGfm',
  'tinyMarkdownCommonmark',
  'tinyMarkdownCommonmarkWithFullEntities',
  'basicPreset',
  'standardPreset',
  'qaPreset',
  'gfmSafePreset',
  'gfmPreset',
  'commonmarkPreset',
  'commonmarkWithFullEntitiesPreset',
  'classes',
  'escapeHtml',
  'escapeAttr',
  'isSafeUrl',
]);

const FACTORY_MODULES = new Set([
  'htmlWhitelist',
  'autolink',
  'containers',
  'codeGroups',
  'emojis',
  'headingIds',
  'toc',
  'alerts',
  'frontmatter',
  'attrs',
  'markdownInHtml',
  'math',
  'safeOutput',
  'codeAnnotations',
  'codeHighlight',
  'commonmarkSpec',
  'brs',
]);

const FRIENDLY_NAMES: Record<string, string> = {
  frontmatter: 'Frontmatter (YAML/TOML)',
  headings: 'Headings',
  headingIds: 'Heading IDs',
  toc: 'Table of Contents',
  bold: 'Bold',
  italics: 'Italics',
  emphasis: 'Emphasis (CommonMark)',
  strikethrough: 'Strikethrough',
  mark: 'Highlight / Mark',
  ins: 'Inserted Text',
  subSup: 'Subscript & Superscript',
  inlineCode: 'Inline Code',
  math: 'Math (TeX)',
  codeBlocks: 'Fenced Code Blocks',
  codeAnnotations: 'Code Annotations (VitePress)',
  codeGroups: 'Code Groups (Zero-JS Tabs)',
  codeHighlight: 'Code Highlight (Connector)',
  blockquotes: 'Blockquotes',
  containers: 'Containers (VitePress)',
  alerts: 'Alerts (Callouts)',
  lists: 'Lists',
  taskLists: 'Task Lists',
  definitionLists: 'Definition Lists',
  hr: 'Horizontal Rule',
  links: 'Links',
  referenceLinks: 'Reference Links',
  autolink: 'Autolink',
  images: 'Images',
  brs: 'Line Breaks',
  typography: 'Typography',
  emojis: 'Emojis (Opt-in)',
  indentedCodeBlocks: 'Indented Code',
  tables: 'Tables (GFM)',
  headerlessTables: 'Headerless Tables',
  footnotes: 'Footnotes',
  abbreviations: 'Abbreviations',
  htmlWhitelist: 'HTML Whitelist',
  htmlUnrestricted: 'HTML Unrestricted',
  htmlEntities: 'HTML Entities (Full)',
  htmlEntitiesLite: 'HTML Entities Lite (Opt-in)',
  markdownInHtml: 'Markdown in HTML',
  attrs: 'Attributes & Classes',
  safeOutput: 'Safe Output (Hardening)',
  commonmarkSpec: 'CommonMark 0.31.2 (100% Spec)',
};

const MODULE_DESCRIPTIONS: Record<string, string> = {
  codeGroups:
    'Opt-in VitePress-style zero-JS tabbed code groups (::: code-group ... :::) using accessible CSS radio tabs.',
  containers:
    'VitePress-style custom callout containers (::: info, tip, warning, danger, details) with custom titles and iterative nesting.',
  alerts:
    'Opt-in GitHub / Obsidian callout alerts (> [!NOTE], [!TIP], [!IMPORTANT], [!WARNING], [!CAUTION]) with optional custom titles. Requires Blockquotes.',
  definitionLists:
    'Opt-in MultiMarkdown / PHP Markdown Extra definition lists (<dl>, <dt>, <dd>) supporting multiple terms, multiple definitions, and continuation lines.',
  frontmatter:
    'Strips leading YAML (--- ... --- / ...) and TOML (+++ ... +++) frontmatter blocks with an optional onFrontmatter(raw, format) callback.',
  emphasis:
    'Drop-in CommonMark-compliant replacement for bold + italics with full nesting, Rule of 3, and punctuation flanking.',
  emojis:
    'Strictly opt-in GitHub-style :shortcode: emoji converter with a curated 116-shortcode default map and custom/map overrides.',
  mark:
    'Opt-in text highlight plugin converting ==highlighted text== into <mark>highlighted text</mark>.',
  ins:
    'Opt-in inserted-text plugin converting ++inserted text++ into <ins>inserted text</ins>.',
  abbreviations:
    'Opt-in MultiMarkdown / markdown-it abbreviation definitions (*[HTML]: Hyper Text Markup Language) expanded on whole-word matches into <abbr title="...">.',
  subSup:
    'Opt-in Pandoc/MultiMarkdown single-delimiter subscript (H~2~O) and superscript (x^2^) syntax.',
  markdownInHtml:
    'Opt-in PHP Markdown Extra / MultiMarkdown containers (`<div markdown="1">` and `markdown="span"`) with safe container tag and attribute allowlists.',
  htmlEntities:
    'Strictly opt-in CommonMark §2.5 decoder for numeric and all 2,125 HTML5 named entities (~7.63 KB gzip; only included in commonmarkWithFullEntitiesPreset).',
  headingIds:
    'Strictly opt-in GitHub-style unique slug IDs for h1–h6 headings with optional permalink anchor links and custom prefix/slugify.',
  toc:
    'Strictly opt-in Table of Contents generator replacing [[toc]] or [TOC] markers with a nested <nav> list of document headings.',
  htmlEntitiesLite:
    'Lightweight opt-in decoder (1,022 bytes gzip, 86.9% smaller than htmlEntities) for all numeric entities plus 80 security & publishing named entities; unknown valid-syntax entities pass through for native browser rendering.',
  attrs:
    'Opt-in curly-brace attributes ({.class #id key=value}) for inline and block elements with strict XSS blocklisting (also exports class-only classes() wrapper).',
  math:
    'Opt-in TeX math delimiter & protection plugin ($...$ inline and $$...$$ display blocks) with currency-safe rules and optional KaTeX/MathJax render hook.',
  safeOutput:
    'Opt-in Phase-6b HTML hardening plugin enforcing link rel policy (noopener/noreferrer/nofollow/ugc), external targetBlank, referrerpolicy, lazyImages, and global idPrefix.',
  codeAnnotations:
    'Opt-in VitePress fenced code annotations: line highlighting ({1,4-6}), :line-numbers/:no-line-numbers/:line-numbers=N, bracketed [title], and magic comments (highlight, focus, focus:N, ++, --, warning, error).',
  codeHighlight:
    'Opt-in zero-dependency connector plugin for Shiki, Prism, or custom synchronous syntax highlighters (never bundles shiki or prismjs).',
  commonmarkSpec:
    'Opt-in standalone CommonMark 0.31.2 parser achieving 652/652 (100%) parity with secure-by-default options (allowRawHtml, allowAnyScheme, and allowEntityInfoString all default false).',
};

export function getDiscoveredModules(): DiscoveredModule[] {
  const result: DiscoveredModule[] = [];
  const stats = (buildStatsRaw as unknown as { modules?: Record<string, { rawBytes: number; gzipBytes: number }> })?.modules ?? {};

  for (const [key, value] of Object.entries(TinyMD)) {
    if (EXCLUDED_KEYS.has(key)) continue;

    let plugin: Plugin | undefined;
    if (Array.isArray(value)) {
      plugin = value as Plugin;
    } else if (key === 'math' && typeof value === 'function') {
      plugin = TinyMD.math({
        render: (tex, displayMode) =>
          katex.renderToString(tex, {
            displayMode,
            trust: false,
            throwOnError: false,
            maxSize: 20,
          }),
      });
    } else if (typeof value === 'function' && FACTORY_MODULES.has(key)) {
      plugin = (value as () => Plugin)();
    }

    if (!plugin) continue;

    const firstHook = plugin[0] as Hook | undefined;
    const category: 'block' | 'inline' | 'render' = firstHook?.phase ?? 'inline';
    const priority = firstHook?.priority;

    const modStats = stats[key];

    result.push({
      id: key,
      name: FRIENDLY_NAMES[key] ?? key,
      description: MODULE_DESCRIPTIONS[key],
      plugin,
      category,
      rawBytes: modStats?.rawBytes,
      gzipBytes: modStats?.gzipBytes,
      priority,
    });
  }

  // Sort by category (block, inline) then priority
  return result.sort((a, b) => {
    if (a.category !== b.category) {
      if (a.category === 'block') return -1;
      if (b.category === 'block') return 1;
    }
    return (a.priority ?? 0) - (b.priority ?? 0);
  });
}

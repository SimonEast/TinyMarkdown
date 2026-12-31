export interface ModuleOptionMeta {
  /** Option property name matching the module's `*Options` interface in `src/modules/*.ts`. */
  name: string;
  /** Valid JS/TS example literal shown in the commented property line. */
  example: string;
  /** Concise note stating the exact runtime default value or behavior. */
  defaultNote: string;
}

/**
 * Exact option metadata for every configurable factory module in `demo/modules-registry.ts`.
 * Every option name and default is audited directly against `src/modules/*.ts` and
 * `src/internal/linkPolicy.ts`.
 */
export const MODULE_OPTIONS_META: Record<string, readonly ModuleOptionMeta[]> = {
  alerts: [
    {
      name: 'types',
      example: "['note', 'tip', 'important', 'warning', 'caution']",
      defaultNote: "default: ['note', 'tip', 'important', 'warning', 'caution']",
    },
    { name: 'classPrefix', example: "'markdown-alert'", defaultNote: "default: 'markdown-alert'" },
    { name: 'titles', example: "{ tip: 'Pro Tip' }", defaultNote: 'default: none (capitalizes alert type)' },
  ],
  attrs: [
    { name: 'allowed', example: "['id', 'class']", defaultNote: "default: ['id', 'class']" },
    { name: 'allowDataAttributes', example: 'false', defaultNote: 'default: false' },
    { name: 'allowOpener', example: 'false', defaultNote: 'default: false' },
    { name: 'noreferrer', example: 'false', defaultNote: 'default: false' },
    { name: 'nofollow', example: 'false', defaultNote: 'default: false' },
  ],
  autolink: [
    { name: 'emails', example: 'false', defaultNote: 'default: false' },
    { name: 'bareDomains', example: 'false', defaultNote: 'default: false' },
    { name: 'bareUrls', example: 'true', defaultNote: 'default: true' },
  ],
  brs: [{ name: 'breaks', example: 'false', defaultNote: 'default: false' }],
  codeAnnotations: [{ name: 'lineNumbers', example: 'false', defaultNote: 'default: false' }],
  codeGroups: [{ name: 'idPrefix', example: "'vp-cg-'", defaultNote: "default: 'vp-cg-'" }],
  codeHighlight: [
    { name: 'highlight', example: '(code, lang) => null', defaultNote: 'default: none (escaped fallback)' },
    { name: 'aliases', example: "{ ts: 'typescript', sh: 'bash' }", defaultNote: 'default: none' },
    { name: 'fallbackLang', example: "'text'", defaultNote: 'default: none' },
    { name: 'onError', example: '(error, lang) => {}', defaultNote: 'default: none' },
  ],
  commonmarkSpec: [
    { name: 'allowRawHtml', example: 'false', defaultNote: 'default: false' },
    { name: 'allowAnyScheme', example: 'false', defaultNote: 'default: false' },
    { name: 'allowEntityInfoString', example: 'false', defaultNote: 'default: false' },
    { name: 'breaks', example: 'false', defaultNote: 'default: false' },
  ],
  containers: [
    {
      name: 'types',
      example: "['info', 'tip', 'warning', 'danger', 'details', 'raw']",
      defaultNote: "default: ['info', 'tip', 'warning', 'danger', 'details', 'raw']",
    },
    { name: 'classPrefix', example: "'custom-block'", defaultNote: "default: 'custom-block'" },
    { name: 'titles', example: "{ info: 'Note' }", defaultNote: "default: none ('Details' or uppercase type)" },
  ],
  emojis: [
    { name: 'custom', example: "{ party: '🎉' }", defaultNote: 'default: none (merged over built-in map)' },
    { name: 'map', example: "{ hi: '👋' }", defaultNote: 'default: none (replaces built-in map)' },
  ],
  frontmatter: [
    { name: 'onFrontmatter', example: '(raw, format) => {}', defaultNote: 'default: none' },
    { name: 'formats', example: "['yaml', 'toml']", defaultNote: "default: ['yaml', 'toml']" },
  ],
  headingIds: [
    { name: 'prefix', example: "''", defaultNote: "default: ''" },
    { name: 'prefixExistingIds', example: 'false', defaultNote: 'default: false' },
    { name: 'slugify', example: '(text) => text.toLowerCase()', defaultNote: 'default: GitHub-style slugify' },
    {
      name: 'anchor',
      example: 'false',
      defaultNote: "default: false (or { symbol: '#', className: 'header-anchor', position: 'after' })",
    },
  ],
  htmlWhitelist: [
    { name: 'tags', example: "['b', 'i', 'kbd']", defaultNote: 'default: 43 safe semantic HTML tags' },
    {
      name: 'globalAttributes',
      example: "['title', 'dir', 'lang']",
      defaultNote: "default: ['title', 'dir', 'lang']",
    },
    {
      name: 'tagAttributes',
      example: "{ a: ['href', 'target', 'title', 'rel'] }",
      defaultNote: 'default: safe per-tag allowlist',
    },
    { name: 'allowOpener', example: 'false', defaultNote: 'default: false' },
    { name: 'noreferrer', example: 'false', defaultNote: 'default: false' },
    { name: 'nofollow', example: 'false', defaultNote: 'default: false' },
  ],
  markdownInHtml: [
    {
      name: 'allowedTags',
      example: "['div', 'section', 'article']",
      defaultNote: 'default: 15 safe semantic container tags',
    },
    {
      name: 'allowedAttributes',
      example: "['id', 'class', 'title', 'dir', 'lang', 'role', 'open', 'aria-*', 'data-*']",
      defaultNote: "default: ['id', 'class', 'title', 'dir', 'lang', 'role', 'open', 'aria-*', 'data-*']",
    },
    { name: 'allowOpener', example: 'false', defaultNote: 'default: false' },
    { name: 'noreferrer', example: 'false', defaultNote: 'default: false' },
    { name: 'nofollow', example: 'false', defaultNote: 'default: false' },
  ],
  math: [
    { name: 'render', example: '(tex, displayMode) => tex', defaultNote: 'default: none (HTML-escapes TeX)' },
    { name: 'delimiters', example: 'false', defaultNote: 'default: false' },
    { name: 'classPrefix', example: "'math'", defaultNote: "default: 'math'" },
  ],
  safeOutput: [
    { name: 'noopener', example: 'true', defaultNote: 'default: true' },
    { name: 'allowOpener', example: 'false', defaultNote: 'default: false' },
    { name: 'noreferrer', example: 'false', defaultNote: 'default: false' },
    { name: 'nofollow', example: 'false', defaultNote: 'default: false' },
    { name: 'ugc', example: 'false', defaultNote: 'default: false' },
    { name: 'targetBlank', example: 'false', defaultNote: 'default: false' },
    { name: 'referrerPolicy', example: "'no-referrer'", defaultNote: 'default: none' },
    { name: 'lazyImages', example: 'false', defaultNote: 'default: false' },
    { name: 'idPrefix', example: "''", defaultNote: 'default: none' },
  ],
  toc: [
    { name: 'minLevel', example: '2', defaultNote: 'default: 2' },
    { name: 'maxLevel', example: '3', defaultNote: 'default: 3' },
    { name: 'listType', example: "'ul'", defaultNote: "default: 'ul'" },
    { name: 'className', example: "'table-of-contents'", defaultNote: "default: 'table-of-contents'" },
  ],
};

const BASIC_IDS = ['headings', 'bold', 'italics', 'inlineCode', 'links'] as const;
const STANDARD_IDS = [
  ...BASIC_IDS,
  'referenceLinks',
  'images',
  'codeBlocks',
  'blockquotes',
  'lists',
  'hr',
  'brs',
] as const;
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
] as const;

const PRESET_DEFINITIONS: ReadonlyArray<{ name: string; ids: ReadonlySet<string> }> = [
  { name: 'basic', ids: new Set(BASIC_IDS) },
  { name: 'standard', ids: new Set(STANDARD_IDS) },
  {
    name: 'qa',
    ids: new Set([...STANDARD_IDS, 'tables', 'strikethrough', 'indentedCodeBlocks', 'autolink', 'typography', 'htmlWhitelist']),
  },
  {
    name: 'gfmSafe',
    ids: new Set([...STANDARD_EMPHASIS_IDS, 'tables', 'strikethrough', 'taskLists', 'autolink', 'indentedCodeBlocks', 'htmlWhitelist']),
  },
  {
    name: 'gfm',
    ids: new Set([...STANDARD_EMPHASIS_IDS, 'tables', 'strikethrough', 'taskLists', 'autolink', 'indentedCodeBlocks', 'htmlUnrestricted']),
  },
  {
    name: 'commonmark',
    ids: new Set([...STANDARD_EMPHASIS_IDS, 'indentedCodeBlocks', 'autolink', 'htmlUnrestricted']),
  },
  {
    name: 'vitepress',
    ids: new Set([
      ...STANDARD_EMPHASIS_IDS,
      'tables',
      'strikethrough',
      'taskLists',
      'autolink',
      'indentedCodeBlocks',
      'htmlUnrestricted',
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
    ]),
  },
];

function findMatchingPreset(activeSet: ReadonlySet<string>): string | null {
  for (const preset of PRESET_DEFINITIONS) {
    if (
      activeSet.size === preset.ids.size &&
      [...preset.ids].every((id) => activeSet.has(id))
    ) {
      return preset.name;
    }
  }
  return null;
}

/**
 * Generates a copy-ready JS/TS parsing snippet for the active module selection.
 * Omits the markdown input string itself (`const html = md(markdown).html();`) and
 * lists every active configurable factory module's options as commented properties
 * with their exact runtime defaults.
 */
export function generateParserCode(activeModuleIds: readonly string[]): string {
  const uniqueIds: string[] = [];
  const seen = new Set<string>();
  for (const id of activeModuleIds) {
    if (!seen.has(id)) {
      seen.add(id);
      uniqueIds.push(id);
    }
  }

  const imports = ['tinyMarkdown', ...uniqueIds];
  const importBlock =
    imports.length <= 3
      ? `import { ${imports.join(', ')} } from 'tinymkdown';`
      : `import {\n  ${imports.join(',\n  ')},\n} from 'tinymkdown';`;

  const matchedPreset = findMatchingPreset(seen);
  const presetTip = matchedPreset
    ? `// Tip: this selection matches the built-in \`${matchedPreset}\` preset ('tinymkdown/presets')\n`
    : '';

  if (uniqueIds.length === 0) {
    return `${importBlock}\n\nconst md = tinyMarkdown();\nconst html = md(markdown).html();`;
  }

  const moduleEntries = uniqueIds.map((id) => {
    const options = MODULE_OPTIONS_META[id];
    if (!options) {
      return `  ${id},`;
    }
    const optionLines = options.map(
      (opt) => `    // ${opt.name}: ${opt.example}, // ${opt.defaultNote}`,
    );
    return `  ${id}({\n${optionLines.join('\n')}\n  }),`;
  });

  const parserBlock = `const md = tinyMarkdown(\n${moduleEntries.join('\n')}\n);`;
  return `${importBlock}\n\n${presetTip}${parserBlock}\nconst html = md(markdown).html();`;
}

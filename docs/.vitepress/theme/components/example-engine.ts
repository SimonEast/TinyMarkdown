import katex from 'katex';
import * as TinyMD from 'tinymkdown';
import { tinyMarkdown, type ParserInstance, type Plugin, type PluginInput, type PresetInstance } from 'tinymkdown';
import * as Presets from 'tinymkdown/presets';
import { completePartialMarkdown, createMarkdownStream, type MarkdownStream } from 'tinymkdown/streaming';

export type PresetName =
  | 'basic'
  | 'standard'
  | 'qa'
  | 'gfmSafe'
  | 'gfm'
  | 'commonmark'
  | 'vitepress';

export interface ExampleConfig {
  preset?: PresetName | string;
  modules?: readonly string[];
  moduleOptions?: Readonly<Record<string, Record<string, unknown>>>;
  katex?: boolean;
}

export interface RenderExampleResult {
  html: string;
  warning?: string;
  isUnsafeRawHtml: boolean;
}

const PRESET_MAP: Readonly<Record<string, PresetInstance>> = {
  basic: Presets.basic,
  standard: Presets.standard,
  qa: Presets.qa,
  gfmSafe: Presets.gfmSafe,
  gfm: Presets.gfm,
  commonmark: Presets.commonmark,
  vitepress: Presets.vitepress,
};

const UNSAFE_PRESETS = new Set(['gfm', 'commonmark', 'vitepress']);

/** Plugin factories in `tinymkdown` that accept an optional options object. */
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
  'classes',
  'markdownInHtml',
  'math',
  'safeOutput',
  'codeAnnotations',
  'codeHighlight',
  'commonmarkSpec',
  'brs',
]);

const KATEX_RENDER_OPTIONS = {
  trust: false,
  maxSize: 20,
  throwOnError: false,
} as const;

const SANDBOX_WARNING =
  'Trusted-input mode: raw HTML is passed through verbatim. Preview is isolated in a sandboxed iframe.';

/**
 * Returns `true` when the given configuration passes arbitrary raw HTML through
 * verbatim or allows arbitrary URL schemes (`commonmarkSpec({ allowAnyScheme: true })`),
 * requiring sandboxed iframe preview in documentation pages.
 */
export function isUnsafeRawHtmlConfig(config: ExampleConfig = {}): boolean {
  if (config.preset && UNSAFE_PRESETS.has(config.preset)) {
    return true;
  }
  const modules = config.modules ?? [];
  if (modules.includes('htmlUnrestricted')) {
    return true;
  }
  if (
    modules.includes('commonmarkSpec') &&
    (config.moduleOptions?.commonmarkSpec?.allowRawHtml === true ||
      config.moduleOptions?.commonmarkSpec?.allowAnyScheme === true)
  ) {
    return true;
  }
  return false;
}

function createKatexMathPlugin(extraOptions?: Record<string, unknown>): Plugin {
  return TinyMD.math({
    ...extraOptions,
    render: (tex, displayMode) =>
      katex.renderToString(tex, {
        displayMode,
        ...KATEX_RENDER_OPTIONS,
      }),
  });
}

function resolveModule(name: string, config: ExampleConfig): Plugin | undefined {
  const entry = (TinyMD as Record<string, unknown>)[name];
  if (Array.isArray(entry)) {
    return entry as Plugin;
  }
  if (typeof entry === 'function' && FACTORY_MODULES.has(name)) {
    const opts = config.moduleOptions?.[name];
    if (name === 'math' && config.katex) {
      return createKatexMathPlugin(opts);
    }
    return opts ? (entry as (o: Record<string, unknown>) => Plugin)(opts) : (entry as () => Plugin)();
  }
  return undefined;
}

/**
 * Builds a live TinyMarkdown parser instance for a preset/module configuration.
 */
export function buildExampleParser(config: ExampleConfig = {}): ParserInstance {
  const inputs: PluginInput[] = [];

  if (config.preset && config.preset in PRESET_MAP) {
    inputs.push(PRESET_MAP[config.preset]);
  }

  const modules = config.modules ?? [];
  let hasMath = false;

  for (const name of modules) {
    if (name === 'math') hasMath = true;
    const plugin = resolveModule(name, config);
    if (plugin) inputs.push(plugin);
  }

  // Automatically enable KaTeX math when `katex: true` is passed without explicitly listing `math`.
  if (config.katex && !hasMath) {
    inputs.push(createKatexMathPlugin(config.moduleOptions?.math));
  }

  return tinyMarkdown(...inputs);
}

/**
 * Renders Markdown to HTML using the live TinyMarkdown package and flags
 * configurations that allow unrestricted raw HTML.
 */
export function renderExampleMarkdown(
  markdown: string,
  config: ExampleConfig = {},
): RenderExampleResult {
  const parser = buildExampleParser(config);
  const html = parser.render(markdown);
  const isUnsafeRawHtml = isUnsafeRawHtmlConfig(config);
  return {
    html,
    isUnsafeRawHtml,
    warning: isUnsafeRawHtml ? SANDBOX_WARNING : undefined,
  };
}

/**
 * Creates a streaming Markdown buffer backed by the configured TinyMarkdown parser.
 */
export function createExampleStream(
  config: ExampleConfig = {},
  autoHeal = true,
): MarkdownStream {
  const parser = buildExampleParser(config);
  return createMarkdownStream(
    parser,
    autoHeal ? { heal: completePartialMarkdown } : undefined,
  );
}

/**
 * Wraps rendered HTML in a standalone document string for `<iframe sandbox="" :srcdoc="...">`.
 * Keeping the iframe sandbox empty blocks scripts, forms, popups, and same-origin access.
 */
export function buildSandboxedSrcdoc(html: string): string {
  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    '<style>',
    'body{margin:0;padding:12px 14px;font:14px/1.6 system-ui,-apple-system,sans-serif;color:#1f2937;background:#ffffff;}',
    'h1,h2,h3,h4{margin:0.75em 0 0.35em;line-height:1.25;}',
    'h1:first-child,h2:first-child,p:first-child{margin-top:0;}',
    'p{margin:0.5em 0;}',
    'pre{padding:10px 12px;border-radius:6px;background:#f3f4f6;overflow-x:auto;}',
    'code{font:0.9em/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;}',
    'blockquote{margin:0.6em 0;padding:0.2em 0 0.2em 12px;border-left:3px solid #d1d5db;color:#4b5563;}',
    'table{border-collapse:collapse;width:100%;margin:0.5em 0;}',
    'th,td{border:1px solid #d1d5db;padding:6px 8px;text-align:left;}',
    'a{color:#2563eb;}',
    '</style>',
    '</head>',
    `<body>${html}</body>`,
    '</html>',
  ].join('\n');
}

function formatLiteral(value: unknown): string {
  if (typeof value === 'string') {
    return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  }
  if (Array.isArray(value)) {
    return `[${value.map(formatLiteral).join(', ')}]`;
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).map(([k, v]) => {
      const key = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(k) ? k : formatLiteral(k);
      return `${key}: ${formatLiteral(v)}`;
    });
    return `{ ${entries.join(', ')} }`;
  }
  return String(value);
}

/**
 * Generates a concise, copy-ready TypeScript snippet showing the imports and
 * `tinyMarkdown(...)` call for the given example configuration.
 */
export function generateExampleCode(config: ExampleConfig = {}): string {
  const preset = config.preset && config.preset in PRESET_MAP ? config.preset : undefined;
  const modules = [...(config.modules ?? [])];
  const needsKatex = Boolean(config.katex);
  const autoMath = needsKatex && !modules.includes('math');
  if (autoMath) {
    modules.push('math');
  }

  // Standalone preset without extra plugins or KaTeX
  if (preset && modules.length === 0) {
    return [
      `import { ${preset} } from 'tinymkdown/presets';`,
      '',
      `const html = ${preset}(markdown).html();`,
    ].join('\n');
  }

  const imports: string[] = [
    `import { ${['tinyMarkdown', ...modules].join(', ')} } from 'tinymkdown';`,
  ];
  if (preset) {
    imports.push(`import { ${preset} } from 'tinymkdown/presets';`);
  }
  if (needsKatex) {
    imports.push("import katex from 'katex';");
  }

  const args: string[] = [];
  if (preset) args.push(preset);

  for (const name of modules) {
    const opts = config.moduleOptions?.[name];
    if (name === 'math' && needsKatex) {
      const katexExpr =
        '(tex, displayMode) => katex.renderToString(tex, { displayMode, trust: false, maxSize: 20, throwOnError: false })';
      if (opts && Object.keys(opts).length > 0) {
        const extra = Object.entries(opts)
          .map(([k, v]) => `${k}: ${formatLiteral(v)}`)
          .join(', ');
        args.push(`math({ ${extra}, render: ${katexExpr} })`);
      } else {
        args.push(`math({ render: ${katexExpr} })`);
      }
      continue;
    }
    if (FACTORY_MODULES.has(name)) {
      args.push(opts && Object.keys(opts).length > 0 ? `${name}(${formatLiteral(opts)})` : `${name}()`);
    } else {
      args.push(name);
    }
  }

  const callBody =
    args.length <= 3 && args.join(', ').length <= 72
      ? `tinyMarkdown(${args.join(', ')})`
      : `tinyMarkdown(\n${args.map((a) => `  ${a},`).join('\n')}\n)`;

  return [...imports, '', `const render = ${callBody};`, 'const html = render(markdown).html();'].join('\n');
}

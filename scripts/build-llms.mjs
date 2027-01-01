/**
 * Post-build generator for AI-friendly Markdown docs and `llms.txt` files.
 *
 * Emits (with zero new npm dependencies):
 * - `dist-site/llms.txt` — root project index for `/TinyMarkdown/llms.txt`
 * - `dist-site/docs/llms.txt` — `llms.txt` v2.1 docs index grouped by sidebar sections
 * - `dist-site/docs/llms-full.txt` — concatenated cleaned Markdown of all docs pages
 * - `dist-site/docs/<route>.md` (and `index.md`) — per-page Markdown twins
 *
 * Embedded `<LiveMarkdownExample>` and `<LiveStreamExample>` widgets are expanded
 * at build time using TinyMarkdown's built `./dist/` exports (plus `katex` when
 * `:katex="true"`), producing Input Markdown + TypeScript + exact Rendered HTML.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const SITE_ROOT_URL = 'https://simoneast.github.io/TinyMarkdown/';
export const DOCS_BASE_URL = 'https://simoneast.github.io/TinyMarkdown/docs/';

const REPO_ROOT = resolve(import.meta.dirname, '..');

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
};

const PRESET_NAMES = new Set([
  'basic',
  'standard',
  'qa',
  'gfmSafe',
  'gfm',
  'commonmark',
  'vitepress',
]);

const CONTAINER_LABELS = {
  tip: 'Tip',
  warning: 'Warning',
  info: 'Info',
  danger: 'Danger',
  caution: 'Caution',
  details: 'Details',
};

const NAMED_ENTITIES = {
  quot: '"',
  apos: "'",
  lt: '<',
  gt: '>',
  amp: '&',
  nbsp: '\u00A0',
};

// ---------------------------------------------------------------------------
// Frontmatter & VitePress sidebar parsing
// ---------------------------------------------------------------------------

/**
 * Parse YAML frontmatter delimited by leading `---` lines without external deps.
 *
 * Example:
 * parseFrontmatter('---\ntitle: "Hello"\n---\n# Body')
 * → { frontmatter: { title: 'Hello' }, body: '# Body' }
 */
export function parseFrontmatter(raw) {
  const normalized = raw.replace(/\r\n/g, '\n');
  if (!normalized.startsWith('---\n')) {
    return { frontmatter: {}, body: normalized };
  }

  const endIndex = normalized.indexOf('\n---\n', 4);
  const endsAtEof = endIndex === -1 && normalized.endsWith('\n---');
  if (endIndex === -1 && !endsAtEof) {
    return { frontmatter: {}, body: normalized };
  }

  const yamlBlock = endsAtEof
    ? normalized.slice(4, -4)
    : normalized.slice(4, endIndex);
  const body = endsAtEof ? '' : normalized.slice(endIndex + 5);

  const frontmatter = {};
  for (const line of yamlBlock.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const colonIndex = trimmed.indexOf(':');
    if (colonIndex === -1) continue;

    const key = trimmed.slice(0, colonIndex).trim();
    let value = trimmed.slice(colonIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      const quote = value[0];
      value = value.slice(1, -1);
      if (quote === '"') {
        value = value.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
      } else {
        value = value.replace(/''/g, "'");
      }
    } else if (value === 'true') {
      value = true;
    } else if (value === 'false') {
      value = false;
    }

    frontmatter[key] = value;
  }

  return { frontmatter, body };
}

/**
 * Parse sidebar groups (`{ text, items: [{ text, link }] }`) from `docs/.vitepress/config.mts`.
 */
export function parseSidebarGroups(configSource) {
  const sidebarStart = configSource.indexOf('sidebar:');
  if (sidebarStart === -1) return [];

  const arrayStart = configSource.indexOf('[', sidebarStart);
  if (arrayStart === -1) return [];

  // Extract balanced `[ ... ]` block for `sidebar:` so unrelated config arrays are ignored.
  let depth = 0;
  let quote = null;
  let arrayEnd = -1;
  for (let i = arrayStart; i < configSource.length; i++) {
    const ch = configSource[i];
    if (quote) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
      continue;
    }
    if (ch === '[') depth++;
    else if (ch === ']') {
      depth--;
      if (depth === 0) {
        arrayEnd = i;
        break;
      }
    }
  }

  if (arrayEnd === -1) return [];
  const sidebarSlice = configSource.slice(arrayStart + 1, arrayEnd);

  // Match each group block: `text: '<Group>', items: [ ... ]`
  const groupRe =
    /text:\s*['"]([^'"]+)['"]\s*,\s*items:\s*\[([\s\S]*?)\]/g;
  const itemRe =
    /text:\s*['"]([^'"]+)['"]\s*,\s*link:\s*['"]([^'"]+)['"]/g;

  const groups = [];
  let groupMatch;
  while ((groupMatch = groupRe.exec(sidebarSlice)) !== null) {
    const items = [];
    itemRe.lastIndex = 0;
    let itemMatch;
    while ((itemMatch = itemRe.exec(groupMatch[2])) !== null) {
      items.push({ text: itemMatch[1], link: itemMatch[2] });
    }
    groups.push({ text: groupMatch[1], items });
  }

  return groups;
}

// ---------------------------------------------------------------------------
// HTML entity decoding & safe JS literal parser (no eval / new Function)
// ---------------------------------------------------------------------------

/**
 * Decode common HTML named and numeric character references used inside Vue attributes.
 */
export function decodeHtmlEntities(input) {
  // Subpattern:
  //   &#x([0-9a-fA-F]+);  — hexadecimal numeric entity (e.g. &#x1F600;)
  //   &#(\d+);            — decimal numeric entity (e.g. &#10;)
  //   &([a-zA-Z]+);       — named entity (e.g. &quot;, &lt;, &gt;, &amp;)
  return input.replace(/&#x([0-9a-fA-F]+);|&#(\d+);|&([a-zA-Z]+);/g, (match, hex, dec, name) => {
    if (hex) {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    if (dec) {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, name)
      ? NAMED_ENTITIES[name]
      : match;
  });
}

/**
 * Safely parse a JS literal expression (string, template literal, number, boolean,
 * null, undefined, array, or plain object) without `eval()` or `new Function()`.
 *
 * Example:
 * parseJsLiteral("{ brs: { breaks: true }, list: ['a', 'b'] }")
 * → { brs: { breaks: true }, list: ['a', 'b'] }
 */
export function parseJsLiteral(source) {
  let pos = 0;
  const len = source.length;

  function skipWhitespaceAndComments() {
    while (pos < len) {
      const ch = source[pos];
      if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
        pos++;
      } else if (ch === '/' && source[pos + 1] === '/') {
        while (pos < len && source[pos] !== '\n') pos++;
      } else if (ch === '/' && source[pos + 1] === '*') {
        const end = source.indexOf('*/', pos + 2);
        pos = end === -1 ? len : end + 2;
      } else {
        break;
      }
    }
  }

  function parseString(quote) {
    pos++; // consume opening quote
    let out = '';
    while (pos < len) {
      const ch = source[pos++];
      if (ch === quote) return out;
      if (ch === '\\') {
        if (pos >= len) throw new SyntaxError('Unexpected end of escape sequence');
        const next = source[pos++];
        if (next === 'n') out += '\n';
        else if (next === 'r') out += '\r';
        else if (next === 't') out += '\t';
        else if (next === 'b') out += '\b';
        else if (next === 'f') out += '\f';
        else if (next === '\\' || next === "'" || next === '"' || next === '`') out += next;
        else if (next === 'u' && source[pos] === '{') {
          const close = source.indexOf('}', pos + 1);
          const hex = source.slice(pos + 1, close);
          out += String.fromCodePoint(Number.parseInt(hex, 16));
          pos = close + 1;
        } else if (next === 'u') {
          const hex = source.slice(pos, pos + 4);
          out += String.fromCharCode(Number.parseInt(hex, 16));
          pos += 4;
        } else if (next === 'x') {
          const hex = source.slice(pos, pos + 2);
          out += String.fromCharCode(Number.parseInt(hex, 16));
          pos += 2;
        } else {
          out += next;
        }
      } else {
        out += ch;
      }
    }
    throw new SyntaxError(`Unterminated string literal starting with ${quote}`);
  }

  function parseArray() {
    pos++; // consume '['
    const arr = [];
    skipWhitespaceAndComments();
    while (pos < len && source[pos] !== ']') {
      arr.push(parseValue());
      skipWhitespaceAndComments();
      if (source[pos] === ',') {
        pos++;
        skipWhitespaceAndComments();
      } else if (source[pos] !== ']') {
        throw new SyntaxError(`Expected ',' or ']' at position ${pos}`);
      }
    }
    if (source[pos] !== ']') {
      throw new SyntaxError(`Unterminated array literal at position ${pos}`);
    }
    pos++; // consume ']'
    return arr;
  }

  function parseObject() {
    pos++; // consume '{'
    const obj = {};
    skipWhitespaceAndComments();
    while (pos < len && source[pos] !== '}') {
      let key;
      const ch = source[pos];
      if (ch === "'" || ch === '"' || ch === '`') {
        key = parseString(ch);
      } else {
        const keyStart = pos;
        while (pos < len && /[a-zA-Z0-9_$]/.test(source[pos])) pos++;
        if (pos === keyStart) {
          throw new SyntaxError(`Expected object key at position ${pos}`);
        }
        key = source.slice(keyStart, pos);
      }
      skipWhitespaceAndComments();
      if (source[pos] !== ':') {
        throw new SyntaxError(`Expected ':' after key "${key}" at position ${pos}`);
      }
      pos++; // consume ':'
      skipWhitespaceAndComments();
      obj[key] = parseValue();
      skipWhitespaceAndComments();
      if (source[pos] === ',') {
        pos++;
        skipWhitespaceAndComments();
      } else if (source[pos] !== '}') {
        throw new SyntaxError(`Expected ',' or '}' at position ${pos}`);
      }
    }
    if (source[pos] !== '}') {
      throw new SyntaxError(`Unterminated object literal at position ${pos}`);
    }
    pos++; // consume '}'
    return obj;
  }

  function parseValue() {
    skipWhitespaceAndComments();
    if (pos >= len) {
      throw new SyntaxError('Unexpected end of literal input');
    }
    const ch = source[pos];
    if (ch === "'" || ch === '"' || ch === '`') return parseString(ch);
    if (ch === '[') return parseArray();
    if (ch === '{') return parseObject();

    // Number literal: optional `-`, digits, optional fractional part
    if (ch === '-' || (ch >= '0' && ch <= '9')) {
      const start = pos;
      if (source[pos] === '-') pos++;
      while (pos < len && source[pos] >= '0' && source[pos] <= '9') pos++;
      if (source[pos] === '.') {
        pos++;
        while (pos < len && source[pos] >= '0' && source[pos] <= '9') pos++;
      }
      const num = Number(source.slice(start, pos));
      if (!Number.isFinite(num)) {
        throw new SyntaxError(`Invalid number at position ${start}`);
      }
      return num;
    }

    // Keywords: true, false, null, undefined
    const identStart = pos;
    while (pos < len && /[a-zA-Z0-9_$]/.test(source[pos])) pos++;
    const ident = source.slice(identStart, pos);
    if (ident === 'true') return true;
    if (ident === 'false') return false;
    if (ident === 'null') return null;
    if (ident === 'undefined') return undefined;

    throw new SyntaxError(`Unsupported literal token "${ident || ch}" at position ${identStart}`);
  }

  const value = parseValue();
  skipWhitespaceAndComments();
  if (pos < len) {
    throw new SyntaxError(`Unexpected trailing input at position ${pos}: ${source.slice(pos, pos + 20)}`);
  }
  return value;
}

// ---------------------------------------------------------------------------
// Quote- and brace-aware Vue widget tag parsing
// ---------------------------------------------------------------------------

/**
 * Find the end offset (right after `/>`) of a self-closing Vue widget tag.
 * Respects nested double quotes, single quotes, backticks, and backslash escapes
 * so `/>` inside attribute values (like `<my-badge ... />` in a template literal)
 * never terminates the tag early.
 */
export function findWidgetTagEnd(source, startIndex) {
  let i = startIndex;
  let attrQuote = null;
  let innerQuote = null;

  while (i < source.length) {
    const ch = source[i];
    if (attrQuote) {
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (innerQuote) {
        if (ch === innerQuote) innerQuote = null;
        i++;
        continue;
      }
      if (ch === attrQuote) {
        attrQuote = null;
        i++;
        continue;
      }
      if (ch === "'" || ch === '`') {
        innerQuote = ch;
        i++;
        continue;
      }
      i++;
      continue;
    }

    if (ch === '"' || ch === "'") {
      attrQuote = ch;
      i++;
      continue;
    }

    if (ch === '/' && source[i + 1] === '>') {
      return i + 2;
    }

    i++;
  }

  return -1;
}

/**
 * Convert kebab-case Vue prop names (e.g. `module-options`) to camelCase (`moduleOptions`).
 */
function toCamelCase(name) {
  return name.replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
}

/**
 * Parse a self-closing `<LiveMarkdownExample ... />` or `<LiveStreamExample ... />` tag
 * into `{ tagName, props }`.
 *
 * Example:
 * parseWidgetTag('<LiveMarkdownExample title="Demo" preset="gfmSafe" :katex="true" />')
 * → { tagName: 'LiveMarkdownExample', props: { title: 'Demo', preset: 'gfmSafe', katex: true } }
 */
export function parseWidgetTag(tagSource) {
  const nameMatch = /^<\s*(LiveMarkdownExample|LiveStreamExample)\b/.exec(tagSource);
  if (!nameMatch) {
    throw new Error(`Unsupported widget tag: ${tagSource.slice(0, 60)}`);
  }

  const tagName = nameMatch[1];
  const props = {};
  let i = nameMatch[0].length;
  const len = tagSource.length;

  while (i < len) {
    // Skip whitespace
    while (i < len && /\s/.test(tagSource[i])) i++;
    if (i >= len || (tagSource[i] === '/' && tagSource[i + 1] === '>') || tagSource[i] === '>') {
      break;
    }

    // Read attribute name (supports Vue `:` shorthand)
    let isBound = false;
    if (tagSource[i] === ':') {
      isBound = true;
      i++;
    }
    const nameStart = i;
    while (i < len && /[a-zA-Z0-9_-]/.test(tagSource[i])) i++;
    const rawName = tagSource.slice(nameStart, i);
    if (!rawName) {
      i++;
      continue;
    }

    while (i < len && /\s/.test(tagSource[i])) i++;

    let rawValue = '';
    if (tagSource[i] === '=') {
      i++; // consume '='
      while (i < len && /\s/.test(tagSource[i])) i++;
      const quote = tagSource[i];
      if (quote === '"' || quote === "'") {
        i++; // consume opening quote
        const valStart = i;
        while (i < len && tagSource[i] !== quote) {
          i++;
        }
        rawValue = tagSource.slice(valStart, i);
        if (tagSource[i] === quote) i++; // consume closing quote
      } else {
        const valStart = i;
        while (i < len && !/[\s/>]/.test(tagSource[i])) i++;
        rawValue = tagSource.slice(valStart, i);
      }
    } else {
      // Boolean shorthand attribute
      props[toCamelCase(rawName)] = true;
      continue;
    }

    const propKey = toCamelCase(rawName);
    const decoded = decodeHtmlEntities(rawValue);
    props[propKey] = isBound ? parseJsLiteral(decoded) : decoded;
  }

  return { tagName, props };
}

// ---------------------------------------------------------------------------
// TypeScript snippet generation & build-time widget expansion
// ---------------------------------------------------------------------------

function formatLiteral(value) {
  if (typeof value === 'string') {
    return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  }
  if (Array.isArray(value)) {
    return `[${value.map(formatLiteral).join(', ')}]`;
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value).map(([k, v]) => {
      const key = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(k) ? k : formatLiteral(k);
      return `${key}: ${formatLiteral(v)}`;
    });
    return `{ ${entries.join(', ')} }`;
  }
  return String(value);
}

/**
 * Wrap content in a Markdown fenced code block, automatically extending the
 * fence length if the content itself contains triple (or more) backticks.
 */
function fenceBlock(content, lang = '') {
  const matches = content.match(/`{3,}/g);
  const longestRun = matches ? Math.max(...matches.map((m) => m.length)) : 0;
  const fence = '`'.repeat(Math.max(3, longestRun + 1));
  return `${fence}${lang}\n${content}\n${fence}`;
}

function buildParserSetupParts(config = {}) {
  const preset = config.preset && PRESET_NAMES.has(config.preset) ? config.preset : undefined;
  const modules = [...(config.modules ?? [])];
  const needsKatex = Boolean(config.katex);
  if (needsKatex && !modules.includes('math')) {
    modules.push('math');
  }

  const imports = [];
  if (modules.length > 0) {
    imports.push(`import { ${['tinyMarkdown', ...modules].join(', ')} } from 'tinymkdown';`);
  }
  if (preset) {
    imports.push(`import { ${preset} } from 'tinymkdown/presets';`);
  }
  if (needsKatex) {
    imports.push("import katex from 'katex';");
  }

  const args = [];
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

  return { preset, modules, needsKatex, imports, args };
}

/**
 * Generate a copy-ready TypeScript snippet for a `<LiveMarkdownExample>` configuration.
 */
export function generateExampleCode(config = {}) {
  const { preset, modules, imports, args } = buildParserSetupParts(config);

  if (preset && modules.length === 0) {
    return [
      `import { ${preset} } from 'tinymkdown/presets';`,
      '',
      `const html = ${preset}(markdown).html();`,
    ].join('\n');
  }

  const callBody =
    args.length <= 3 && args.join(', ').length <= 72
      ? `tinyMarkdown(${args.join(', ')})`
      : `tinyMarkdown(\n${args.map((a) => `  ${a},`).join('\n')}\n)`;

  return [...imports, '', `const render = ${callBody};`, 'const html = render(markdown).html();'].join('\n');
}

/**
 * Generate a copy-ready TypeScript snippet for a `<LiveStreamExample>` configuration.
 */
export function generateStreamCode(config = {}, { autoHeal = true } = {}) {
  const { preset, modules, imports, args } = buildParserSetupParts(config);
  const streamImports = autoHeal
    ? "import { createMarkdownStream, completePartialMarkdown } from 'tinymkdown/streaming';"
    : "import { createMarkdownStream } from 'tinymkdown/streaming';";

  const parserExpr =
    preset && modules.length === 0
      ? preset
      : `tinyMarkdown(${args.join(', ')})`;
  const healArg = autoHeal ? ', { heal: completePartialMarkdown }' : '';

  return [
    ...imports,
    streamImports,
    '',
    `const stream = createMarkdownStream(${parserExpr}${healArg});`,
    'stream.append(chunk);',
    'const html = stream.flush();',
  ].join('\n');
}

function buildParserInstance(config, engine) {
  const { tinyMd, presets, katex } = engine;
  const inputs = [];

  if (config.preset && PRESET_NAMES.has(config.preset)) {
    const presetFn = presets[config.preset];
    if (!presetFn) {
      throw new Error(`Unknown preset "${config.preset}"`);
    }
    inputs.push(presetFn);
  }

  const makeKatexPlugin = (extraOptions) => {
    if (!katex) {
      throw new Error('KaTeX is required to expand a widget with :katex="true"');
    }
    return tinyMd.math({
      ...extraOptions,
      render: (tex, displayMode) =>
        katex.renderToString(tex, {
          displayMode,
          ...KATEX_RENDER_OPTIONS,
        }),
    });
  };

  const modules = config.modules ?? [];
  let hasMath = false;
  for (const name of modules) {
    if (name === 'math') hasMath = true;
    const entry = tinyMd[name];
    if (Array.isArray(entry)) {
      inputs.push(entry);
    } else if (typeof entry === 'function' && FACTORY_MODULES.has(name)) {
      const opts = config.moduleOptions?.[name];
      if (name === 'math' && config.katex) {
        inputs.push(makeKatexPlugin(opts));
      } else {
        inputs.push(opts ? entry(opts) : entry());
      }
    } else {
      throw new Error(`Unknown module "${name}" in widget config`);
    }
  }

  if (config.katex && !hasMath) {
    inputs.push(makeKatexPlugin(config.moduleOptions?.math));
  }

  return tinyMd.tinyMarkdown(...inputs);
}

/**
 * Expand a parsed `<LiveMarkdownExample>` tag using TinyMarkdown's real parser.
 */
export function renderMarkdownExample(props, engine) {
  const title = props.title ?? 'Interactive Example';
  const markdown = String(props.markdown ?? '');
  const config = {
    preset: props.preset,
    modules: props.modules,
    moduleOptions: props.moduleOptions,
    katex: Boolean(props.katex),
  };

  const parser = buildParserInstance(config, engine);
  const html = parser.render(markdown);
  const code = generateExampleCode(config);

  return [
    `#### Example: ${title}`,
    '',
    '**Input Markdown:**',
    '',
    fenceBlock(markdown, 'markdown'),
    '',
    '**TypeScript:**',
    '',
    fenceBlock(code, 'ts'),
    '',
    '**Rendered HTML:**',
    '',
    fenceBlock(html, 'html'),
  ].join('\n');
}

/**
 * Expand a parsed `<LiveStreamExample>` tag using TinyMarkdown's real streaming buffer.
 */
export function renderStreamExample(props, engine) {
  const title = props.title ?? 'Streaming Example';
  const markdown = String(props.markdown ?? '');
  const chunkSize = Number(props.chunkSize ?? 5);
  const intervalMs = Number(props.intervalMs ?? 55);
  const autoHeal = props.autoHeal !== false;
  const config = {
    preset: props.preset,
    modules: props.modules,
    moduleOptions: props.moduleOptions,
    katex: Boolean(props.katex),
  };

  const parser = buildParserInstance(config, engine);
  const stream = engine.streaming.createMarkdownStream(
    parser,
    autoHeal ? { heal: engine.streaming.completePartialMarkdown } : undefined,
  );
  for (let i = 0; i < markdown.length; i += Math.max(1, chunkSize)) {
    stream.append(markdown.slice(i, i + Math.max(1, chunkSize)));
  }
  const html = stream.flush();
  const code = generateStreamCode(config, { autoHeal });

  const configParts = [];
  if (config.preset) configParts.push(`preset \`${config.preset}\``);
  configParts.push(`chunk size \`${chunkSize}\``);
  configParts.push(`interval \`${intervalMs}ms\``);
  configParts.push(`auto-heal \`${autoHeal ? 'on' : 'off'}\``);

  return [
    `#### Streaming Example: ${title}`,
    '',
    '**Input Markdown:**',
    '',
    fenceBlock(markdown, 'markdown'),
    '',
    `- **Stream config:** ${configParts.join(', ')}`,
    '',
    '**TypeScript:**',
    '',
    fenceBlock(code, 'ts'),
    '',
    '**Final Rendered HTML:**',
    '',
    fenceBlock(html, 'html'),
  ].join('\n');
}

/**
 * Replace all `<LiveMarkdownExample ... />` and `<LiveStreamExample ... />` tags
 * outside fenced code blocks with build-time rendered Markdown blocks.
 */
export function expandWidgets(source, engine) {
  let result = '';
  let cursor = 0;

  while (cursor < source.length) {
    const nextMd = source.indexOf('<LiveMarkdownExample', cursor);
    const nextStream = source.indexOf('<LiveStreamExample', cursor);
    let next = -1;
    if (nextMd !== -1 && nextStream !== -1) next = Math.min(nextMd, nextStream);
    else next = nextMd !== -1 ? nextMd : nextStream;

    if (next === -1) {
      result += source.slice(cursor);
      break;
    }

    result += source.slice(cursor, next);
    const end = findWidgetTagEnd(source, next);
    if (end === -1) {
      throw new Error(`Unterminated widget tag starting near: ${source.slice(next, next + 80)}`);
    }

    const rawTag = source.slice(next, end);
    const { tagName, props } = parseWidgetTag(rawTag);
    const expanded =
      tagName === 'LiveMarkdownExample'
        ? renderMarkdownExample(props, engine)
        : renderStreamExample(props, engine);

    result += `\n${expanded}\n`;
    cursor = end;
  }

  return result;
}

// ---------------------------------------------------------------------------
// VitePress container & link cleanup (fence-aware)
// ---------------------------------------------------------------------------

/**
 * Apply a line-level transform function only to lines outside fenced code blocks.
 */
function transformOutsideCodeFences(markdown, transformFn) {
  const lines = markdown.split('\n');
  const segments = [];
  let buffer = [];
  let inFence = false;
  let fenceChar = '';
  let fenceLen = 0;

  const flush = (isCode) => {
    if (buffer.length === 0) return;
    const text = buffer.join('\n');
    segments.push(isCode ? text : transformFn(text));
    buffer = [];
  };

  for (const line of lines) {
    const fenceMatch = /^\s*(`{3,}|~{3,})/.exec(line);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      if (!inFence) {
        flush(false);
        inFence = true;
        fenceChar = marker[0];
        fenceLen = marker.length;
        buffer.push(line);
      } else if (marker[0] === fenceChar && marker.length >= fenceLen && /^\s*(`+|~+)\s*$/.test(line)) {
        buffer.push(line);
        flush(true);
        inFence = false;
        fenceChar = '';
        fenceLen = 0;
      } else {
        buffer.push(line);
      }
      continue;
    }
    buffer.push(line);
  }
  flush(inFence);
  return segments.join('\n');
}

/**
 * Convert VitePress `::: tip/warning/info/danger/details ... :::` containers
 * into clean Markdown blockquotes.
 */
export function transformContainers(text) {
  const lines = text.split('\n');
  const out = [];
  let active = null;

  for (const line of lines) {
    if (!active) {
      // Opening fence: `:::` followed by container type and optional title
      const openMatch = /^:::\s*(tip|warning|info|danger|caution|details)\b(?:\s+(.*))?$/.exec(line.trim());
      if (openMatch) {
        const type = openMatch[1];
        const title = (openMatch[2] ?? '').trim() || CONTAINER_LABELS[type] || type;
        active = { type, title, lines: [] };
        continue;
      }
      out.push(line);
      continue;
    }

    if (line.trim() === ':::') {
      const label = CONTAINER_LABELS[active.type] ?? active.type;
      const heading = active.title === label ? `**${label}**` : `**${label}: ${active.title}**`;
      out.push(`> ${heading}`);
      for (const inner of active.lines) {
        out.push(inner.trim() === '' ? '>' : `> ${inner}`);
      }
      active = null;
      continue;
    }

    active.lines.push(line);
  }

  // Fallback if a container was unclosed
  if (active) {
    out.push(`> **${active.title}**`);
    for (const inner of active.lines) out.push(inner.trim() === '' ? '>' : `> ${inner}`);
  }

  return out.join('\n');
}

/**
 * Strip VitePress `<Badge ... />` tags (preserving text if present) and empty `<div id="..."></div>` anchors.
 */
export function stripVitePressNoise(text) {
  return text
    .replace(/<Badge\b[^>]*\btext="([^"]*)"[^>]*\/?>/g, '($1)')
    .replace(/<Badge\b[^>]*\/?>/g, '')
    .replace(/<div\s+id="[^"]*"\s*><\/div>/g, '');
}

/**
 * Rewrite internal VitePress docs links (e.g. `/learn/streaming#foo`) to absolute `.md` URLs
 * so LLM clients can follow cross-references directly.
 */
export function rewriteInternalLinks(text, baseUrl = DOCS_BASE_URL) {
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  // Subpattern:
  //   \[([^\]]+)\]          — Markdown link text
  //   \((\/(?!\/)[^)#\s]+)  — root-relative path starting with single `/`
  //   (#[^)\s]*)?\)         — optional #anchor
  return text.replace(/\[([^\]]+)\]\((\/(?!\/)[^)#\s]+)(#[^)\s]*)?\)/g, (match, label, rawPath, hash = '') => {
    if (rawPath.startsWith('/TinyMarkdown/')) return match;
    if (rawPath === '/') return `[${label}](${normalizedBase}index.md${hash})`;
    const cleanPath = rawPath.replace(/^\/+/, '').replace(/\/+$/, '').replace(/\.(?:html|md)$/, '');
    return `[${label}](${normalizedBase}${cleanPath}.md${hash})`;
  });
}

/**
 * Full transformation pipeline for converting a VitePress Markdown source file
 * into clean LLM-friendly Markdown.
 */
export function transformMarkdownForLlm(raw, options = {}) {
  const { frontmatter, body } = parseFrontmatter(raw);
  let text = body;

  // Step 1: Expand embedded Vue widgets first (if an engine is provided)
  if (options.engine) {
    text = expandWidgets(text, options.engine);
  }

  // Step 2: Clean VitePress-only syntax & rewrite internal links outside fenced code blocks
  text = transformOutsideCodeFences(text, (segment) => {
    let cleaned = transformContainers(segment);
    cleaned = stripVitePressNoise(cleaned);
    cleaned = rewriteInternalLinks(cleaned, options.baseUrl ?? DOCS_BASE_URL);
    return cleaned;
  });

  // Step 3: Collapse 3+ consecutive blank lines and trim outer whitespace
  text = text.replace(/\n{3,}/g, '\n\n').trim();

  return {
    frontmatter,
    markdown: `${text}\n`,
  };
}

// ---------------------------------------------------------------------------
// Artifact generation (`llms.txt`, `llms-full.txt`, per-page `.md`)
// ---------------------------------------------------------------------------

/**
 * Build `dist-site/llms.txt`, `dist-site/docs/llms.txt`, `dist-site/docs/llms-full.txt`,
 * and per-page `.md` twins for every route listed in `docs/urls.txt`.
 */
export async function buildLlmsArtifacts(options = {}) {
  const repoRoot = options.repoRoot ?? REPO_ROOT;
  const docsDir = resolve(repoRoot, 'docs');
  const distSiteDir = options.outDir ?? resolve(repoRoot, 'dist-site');
  const distDocsDir = resolve(distSiteDir, 'docs');
  const urlsFile = resolve(docsDir, 'urls.txt');
  const configFile = resolve(docsDir, '.vitepress/config.mts');

  if (!options.engine) {
    const [tinyMd, presets, streaming, katexMod] = await Promise.all([
      import(pathToFileURL(resolve(repoRoot, 'dist/index.js')).href),
      import(pathToFileURL(resolve(repoRoot, 'dist/presets.js')).href),
      import(pathToFileURL(resolve(repoRoot, 'dist/streaming.js')).href),
      import('katex'),
    ]);
    options.engine = {
      tinyMd,
      presets,
      streaming,
      katex: katexMod.default ?? katexMod,
    };
  }

  const urls = readFileSync(urlsFile, 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const sidebarGroups = parseSidebarGroups(readFileSync(configFile, 'utf8'));

  // Map every URL in docs/urls.txt to its source `.md` file and output `.md` path
  const pageByRoute = new Map();
  for (const url of urls) {
    const route = url.replace(/^\/TinyMarkdown\/docs\/?/, '').replace(/\/+$/, '');
    const srcRel = route === '' ? 'index.md' : `${route}.md`;
    const srcFile = resolve(docsDir, srcRel);
    if (!existsSync(srcFile)) {
      throw new Error(`Missing source Markdown file for ${url}: ${srcFile}`);
    }
    const raw = readFileSync(srcFile, 'utf8');
    const { frontmatter, markdown } = transformMarkdownForLlm(raw, {
      engine: options.engine,
      baseUrl: DOCS_BASE_URL,
    });
    const outFile = resolve(distDocsDir, srcRel);
    mkdirSync(dirname(outFile), { recursive: true });
    writeFileSync(outFile, markdown, 'utf8');

    pageByRoute.set(`/${route}`, {
      route,
      relPath: srcRel,
      title: frontmatter.title ?? (route === '' ? 'TinyMarkdown Documentation' : route),
      description: frontmatter.description ?? '',
      markdown,
    });
  }

  // Build ordered list following sidebar groups (home page first, then any ungrouped fallback)
  const orderedPages = [];
  const seenRoutes = new Set();
  if (pageByRoute.has('/')) {
    orderedPages.push(pageByRoute.get('/'));
    seenRoutes.add('/');
  }

  const docsIndexLines = [
    '# TinyMarkdown Documentation',
    '',
    '> TinyMarkdown (`tinymkdown`) is a tiny, zero-dependency, XSS-safe, tree-shakable Markdown-to-HTML parser for JavaScript and TypeScript.',
    '',
    `Base URL: ${DOCS_BASE_URL}`,
    '',
    `- Full documentation bundle: [llms-full.txt](${DOCS_BASE_URL}llms-full.txt)`,
    `- Root project overview: [llms.txt](${SITE_ROOT_URL}llms.txt)`,
  ];

  for (const group of sidebarGroups) {
    docsIndexLines.push('', `## ${group.text}`);
    for (const item of group.items) {
      const page = pageByRoute.get(item.link);
      if (!page) continue;
      seenRoutes.add(item.link);
      orderedPages.push(page);
      const desc = page.description ? `: ${page.description}` : '';
      docsIndexLines.push(`- [${item.text}](${page.relPath})${desc}`);
    }
  }

  // Append any published route not present in sidebar groups
  const remaining = [...pageByRoute.entries()].filter(([key]) => !seenRoutes.has(key));
  if (remaining.length > 0) {
    docsIndexLines.push('', '## Other');
    for (const [, page] of remaining) {
      orderedPages.push(page);
      const desc = page.description ? `: ${page.description}` : '';
      docsIndexLines.push(`- [${page.title}](${page.relPath})${desc}`);
    }
  }

  mkdirSync(distDocsDir, { recursive: true });
  writeFileSync(resolve(distDocsDir, 'llms.txt'), `${docsIndexLines.join('\n')}\n`, 'utf8');

  const fullText = orderedPages
    .map((page) => `<!-- Source: ${DOCS_BASE_URL}${page.relPath} -->\n\n${page.markdown.trim()}`)
    .join('\n\n---\n\n');
  writeFileSync(resolve(distDocsDir, 'llms-full.txt'), `${fullText}\n`, 'utf8');

  const rootLlmsLines = [
    '# TinyMarkdown',
    '',
    '> A tiny, zero-dependency, XSS-safe, tree-shakable Markdown-to-HTML parser for JavaScript and TypeScript (`tinymkdown` on npm).',
    '',
    '## Key Links',
    `- [Interactive Showcase & Playground](${SITE_ROOT_URL}): Live demo, preset explorer, IR inspector, and bundle size overview.`,
    `- [Documentation Index (llms.txt)](${DOCS_BASE_URL}llms.txt): Structured index of all ${orderedPages.length} Markdown documentation pages.`,
    `- [Full Documentation (llms-full.txt)](${DOCS_BASE_URL}llms-full.txt): Single concatenated Markdown file of the entire docs site.`,
    '- [npm package: tinymkdown](https://www.npmjs.com/package/tinymkdown): Zero runtime dependencies, ESM + CJS + TypeScript types.',
    '- [GitHub Repository](https://github.com/SimonEast/TinyMarkdown): Source code, issue tracker, and releases.',
  ];
  mkdirSync(distSiteDir, { recursive: true });
  writeFileSync(resolve(distSiteDir, 'llms.txt'), `${rootLlmsLines.join('\n')}\n`, 'utf8');

  return {
    pageCount: orderedPages.length,
    rootLlmsPath: resolve(distSiteDir, 'llms.txt'),
    docsLlmsPath: resolve(distDocsDir, 'llms.txt'),
    docsLlmsFullPath: resolve(distDocsDir, 'llms-full.txt'),
  };
}

// Run when executed directly from the CLI
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const result = await buildLlmsArtifacts();
  console.log(
    `build-llms: wrote ${result.pageCount} Markdown pages, llms.txt, docs/llms.txt, and docs/llms-full.txt`,
  );
}

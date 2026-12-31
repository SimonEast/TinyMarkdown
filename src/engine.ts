import type {
  BlockHook,
  Hook,
  InlineHook,
  IRTuple,
  ParseContext,
  ParserInstance,
  ParserResult,
  PluginInput,
  RenderHook,
} from './types';
import { escapeAttr, escapeHtml, ESCAPED_PUNCT_REGEX } from './utils';

/**
 * Built-in Phase-3 hook (priority 20 — after `inlineCode` at 10 and
 * `htmlWhitelist`/`htmlUnrestricted` at 15, before Phase-4 `escapeHtml`).
 * Stashes escaped ASCII punctuation with HTML and attribute escaping (`escapeAttr(escapeHtml(ch))`
 * escapes `&`, `<`, `>`, and `"` -> `&quot;` to prevent attribute breakout inside links/images)
 * so subsequent inline hooks ignore it.
 */
const BACKSLASH_ESCAPE_HOOK: InlineHook = {
  phase: 'inline',
  priority: 20,
  transform: (text, context) =>
    text.replace(ESCAPED_PUNCT_REGEX, (_, ch: string) =>
      context.stash(escapeAttr(escapeHtml(ch)))
    ),
};

/**
 * Serializes Intermediate Representation (IR) tuples into an HTML string.
 * Completely tag-agnostic:
 * - Tags starting with '/' render as closing tags: `</tag>`
 * - Undefined content renders as opening container tags: `<tag>`
 * - Defined content renders as full elements: `<tag>content</tag>`
 */
function serializeIR(blocks: IRTuple[]): string {
  return blocks
    .map(([tag, content, attrs]) => {
      const attrStr = attrs
        ? ' ' +
          Object.entries(attrs)
            .map(([k, v]) => (v === true ? k : `${k}="${escapeAttr(String(v))}"`))
            .join(' ')
        : '';

      if (tag[0] === '/') return `<${tag}>`;
      if (content === undefined) return `<${tag}${attrStr}>`;
      return `<${tag}${attrStr}>${content}</${tag}>`;
    })
    .join('\n');
}

/**
 * Creates a configured TinyMarkdown parser instance.
 *
 * Examples:
 * ```javascript
 * const md = tinyMarkdown();
 * md('Hello world').html(); // '<p>Hello world</p>'
 *
 * const mdWithPlugins = tinyMarkdown(inlineCode, bold);
 * mdWithPlugins.render('`code`'); // '<p><code>code</code></p>'
 * ```
 *
 * @param plugins - Plugin modules, individual hooks, or nested/readonly preset arrays
 * @returns Callable parser function with attached `.render()` method
 */
export function tinyMarkdown(...plugins: PluginInput[]): ParserInstance {
  // Step 1: Flatten plugin inputs (callable presets, zero-arg factories, and nested arrays)
  // with "last plugin wins" deduplication for leaf hook arrays sharing an `id`.
  const isArr = Array.isArray;
  const isHook = (h: unknown): h is Hook => !!h && typeof h === 'object' && 'phase' in h;
  let flattened: Hook[] = [];
  const unpack = (items: readonly unknown[]): void => {
    for (const x of items) {
      const p = x && (x as { plugins?: unknown }).plugins;
      // Branch 1: Callable presets expose `.plugins`; check before `typeof x === 'function'`
      // so presets unpack their plugin list instead of being invoked as parser functions.
      if (isArr(p)) unpack(p);
      // Branch 2: Zero-arg-capable factory plugin (e.g. `tinyMarkdown(brs)`).
      else if (typeof x === 'function') unpack([x()]);
      // Branch 3: Array input — either a leaf Plugin (every item is a Hook) or a nested list.
      else if (isArr(x)) {
        if (x.every(isHook)) {
          // Leaf Plugin: remove earlier hooks sharing any truthy `id` so the last plugin wins.
          // For an empty array `[]`, `.filter(...).concat([])` is a safe no-op.
          flattened = flattened.filter((f) => !f.id || !x.some((h) => h.id === f.id)).concat(x);
        } else {
          unpack(x);
        }
      }
      // Branch 4: Bare single Hook objects and falsy values are intentionally ignored (v2.0.0).
    }
  };
  unpack(plugins);

  flattened.push(BACKSLASH_ESCAPE_HOOK);
  flattened.sort((a, b) => a.priority - b.priority);
  const blockHooks = flattened.filter((h): h is BlockHook => h.phase === 'block');
  const preInlineHooks = flattened.filter(
    (h): h is InlineHook => h.phase === 'inline' && h.priority < 50
  );
  const postInlineHooks = flattened.filter(
    (h): h is InlineHook => h.phase === 'inline' && h.priority >= 50
  );
  const renderHooks = flattened.filter((h): h is RenderHook => h.phase === 'render');

  // Shared result builder so empty and non-empty inputs reuse one object shape.
  const makeResult = (html: string, ir: readonly IRTuple[]): ParserResult => {
    const getHtml = () => html;
    return { html: getHtml, toString: getHtml, ir: Object.freeze(ir) };
  };

  // Step 2: Define parser runner
  const parse = function (input: string): ParserResult {
    const raw = input ? String(input) : '';
    if (!raw.trim()) return makeResult('', []);

    // Phase 1: Input Normalization (strip sentinel char, CRLF -> LF, outer blank lines in linear O(N) time)
    let normalized = raw
      .replace(/\u001A/g, '')
      .replace(/\r\n?/g, '\n')
      .replace(/^(?:[^\S\n]*\n)+/, '');
    let end = normalized.length;
    for (let i = end; i > 0; ) {
      const ch = normalized[--i];
      if (ch === '\n') end = i;
      else if (!/\s/.test(ch)) break;
    }
    normalized = normalized.slice(0, end);

    // Per-render request context and stash for protected sentinels
    const stashList: string[] = [];
    const unstash = (str: string): string =>
      stashList.length
        ? str.replace(/\u001A(\d+)\u001A/g, (_, idx) => stashList[+idx] ?? '')
        : str;
    const context: ParseContext = {
      stash(html: string): string {
        return `\u001A${stashList.push(html) - 1}\u001A`;
      },
      unstash,
      data: new Map<string | symbol, unknown>(),
      raw: normalized,
      hooks: flattened,
    };

    // Phase 1b: Block Partitioning (split by blank lines into paragraphs)
    let blocks: IRTuple[] = normalized
      .split(/\n\s*\n/)
      .map((chunk) => ['p', chunk, undefined]);

    // Phase 2: Block Phase Hooks
    for (const hook of blockHooks) {
      blocks = hook.transform(blocks, context);
    }

    // Phase 3 to 5: Single-pass Inline Processing over text-bearing blocks
    blocks = blocks.map((block) => {
      const [tag, content, attrs, isRaw] = block;
      if (tag === 'pre' || isRaw || typeof content !== 'string') {
        return block;
      }

      let text = content;
      // Phase 3: Sentinel Stashing (early hooks e.g. inlineCode, htmlWhitelist, backslash escapes)
      for (const hook of preInlineHooks) {
        text = hook.transform(text, context);
      }
      // Phase 4: Pre-Inline Base Escaping (Secure by Default)
      text = escapeHtml(text);
      // Phase 5: Standard Inline Formatting (e.g. bold, italics, links)
      for (const hook of postInlineHooks) {
        text = hook.transform(text, context);
      }

      return isRaw !== undefined ? [tag, text, attrs, isRaw] : [tag, text, attrs];
    });

    // Phase 6: HTML Serialization
    let html = unstash(serializeIR(blocks));

    // Phase 6b: Render Phase Hooks
    for (const hook of renderHooks) {
      html = hook.transform(html, context);
    }

    return makeResult(html.trim(), blocks);
  };

  // Attach convenience `.render()` method
  parse.render = (input: string): string => parse(input).html();

  return parse as ParserInstance;
}

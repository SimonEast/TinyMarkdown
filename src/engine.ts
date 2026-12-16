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
import { escapeAttr, escapeHtml } from './utils';

/**
 * Matches CommonMark §2.4 backslash-escaped ASCII punctuation characters.
 * Excludes `\n` so trailing backslashes remain intact for `brs` hard line breaks.
 *
 * Subpattern breakdown:
 * - \\: Literal backslash escape prefix.
 * - ([!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]): Captures any of the 32 ASCII punctuation characters.
 */
const ESCAPED_PUNCT_REGEX = /\\([!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~])/g;

/**
 * Built-in Phase-3 hook (priority 20 — after `inlineCode` at 10 and
 * `htmlWhitelist`/`htmlUnrestricted` at 15, before Phase-4 `escapeHtml`).
 * Stashes escaped ASCII punctuation with HTML escaping (`&`, `<`, `>`, and `"` -> `&quot;`
 * to prevent attribute breakout inside links/images) so subsequent inline hooks ignore it.
 */
const BACKSLASH_ESCAPE_HOOK: InlineHook = {
  phase: 'inline',
  priority: 20,
  transform: (text, context) =>
    text.replace(ESCAPED_PUNCT_REGEX, (_, ch: string) =>
      context.stash(ch === '"' ? '&quot;' : escapeHtml(ch))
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
            .map(([k, v]) => `${k}="${escapeAttr(String(v))}"`)
            .join(' ')
        : '';

      if (tag.startsWith('/')) return `<${tag}>`;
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
  // Step 1: Flatten plugin inputs and sort by priority
  const flattened = ((plugins as unknown[]).flat(Infinity) as Hook[]).filter(
    (h): h is Hook => Boolean(h) && typeof h === 'object' && 'phase' in h
  );

  const byPriority = (a: Hook, b: Hook) => a.priority - b.priority;
  const blockHooks = flattened.filter((h): h is BlockHook => h.phase === 'block').sort(byPriority);
  const preInlineHooks = [
    ...flattened.filter((h): h is InlineHook => h.phase === 'inline' && h.priority < 50),
    BACKSLASH_ESCAPE_HOOK,
  ].sort(byPriority);
  const postInlineHooks = flattened.filter((h): h is InlineHook => h.phase === 'inline' && h.priority >= 50).sort(byPriority);
  const renderHooks = flattened.filter((h): h is RenderHook => h.phase === 'render').sort(byPriority);

  // Step 2: Define parser runner
  const parse = function (input: string): ParserResult {
    if (!input || !String(input).trim()) {
      return { html: () => '', toString: () => '', ir: [] };
    }
    const raw = String(input);

    // Phase 1: Input Normalization (strip sentinel char, CRLF -> LF, outer blank lines in linear O(N) time)
    let normalized = raw
      .replace(/\u001A/g, '')
      .replace(/\r\n?/g, '\n')
      .replace(/^(?:[^\S\n]*\n)+/, '');
    let end = normalized.length;
    while (end > 0) {
      let i = end;
      while (i > 0 && normalized[i - 1] !== '\n' && /\s/.test(normalized[i - 1])) i--;
      if (i > 0 && normalized[i - 1] === '\n') end = i - 1;
      else break;
    }
    if (end < normalized.length) normalized = normalized.slice(0, end);

    // Per-render request context and stash for protected sentinels
    const stashList: string[] = [];
    const unstash = (str: string): string =>
      stashList.length > 0
        ? str.replace(/\u001A(\d+)\u001A/g, (_, idx) => stashList[Number(idx)] ?? '')
        : str;
    const context: ParseContext = {
      stash(html: string): string {
        const idx = stashList.length;
        stashList.push(html);
        return `\u001A${idx}\u001A`;
      },
      unstash,
      data: new Map<string | symbol, unknown>(),
      raw: normalized,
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
    blocks = blocks.map(([tag, content, attrs, isRaw]) => {
      if (tag === 'pre' || isRaw || typeof content !== 'string') {
        return isRaw !== undefined ? [tag, content, attrs, isRaw] : [tag, content, attrs];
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

    const finalHtml = html.trim();
    return {
      html: () => finalHtml,
      toString: () => finalHtml,
      ir: Object.freeze(blocks),
    };
  };

  // Attach convenience `.render()` method
  parse.render = (input: string): string => parse(input).html();

  return parse as ParserInstance;
}

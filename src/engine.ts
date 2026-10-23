import type {
  BlockHook,
  Hook,
  InlineHook,
  IRTuple,
  ParseContext,
  ParserInstance,
  ParserResult,
  Plugin,
  RenderHook,
} from './types';
import { escapeAttr, escapeHtml } from './utils';

/**
 * Serializes Intermediate Representation (IR) tuples into an HTML string.
 * Completely tag-agnostic while ensuring strict HTML5 list nesting:
 * - Tags starting with '/' render as closing tags: `</tag>`
 * - Undefined content renders as opening container tags: `<tag>`
 * - Defined content renders as full elements: `<tag>content</tag>`
 * - For `<li>` followed by child list container (`<ul>`/`<ol>`), leaves `<li>` unclosed
 *   until child container closes, producing strict HTML5 `<li>Parent<ul>...</ul></li>`.
 */
function serializeIR(blocks: IRTuple[]): string {
  const nestedInLi: boolean[] = [];
  return blocks
    .map(([tag, content, attrs], i) => {
      const attrStr = attrs
        ? ' ' +
          Object.entries(attrs)
            .map(([k, v]) => `${k}="${escapeAttr(String(v))}"`)
            .join(' ')
        : '';

      if (tag === 'ul' || tag === 'ol') {
        nestedInLi.push(blocks[i - 1]?.[0] === 'li');
        return `<${tag}${attrStr}>`;
      }
      if (tag === '/ul' || tag === '/ol') {
        const inLi = nestedInLi.pop();
        return inLi ? `<${tag}>\n</li>` : `<${tag}>`;
      }
      if (tag === 'li') {
        const nextTag = blocks[i + 1]?.[0];
        const hasChildList = nextTag === 'ul' || nextTag === 'ol';
        return hasChildList
          ? `<li${attrStr}>${content}`
          : `<li${attrStr}>${content}</li>`;
      }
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
 * @param plugins - Array or rest arguments of plugin modules or individual hooks
 * @returns Callable parser function with attached `.render()` method
 */
export function tinyMarkdown(
  ...plugins: (Plugin | Hook | (Plugin | Hook)[])[]
): ParserInstance {
  // Step 1: Flatten plugin inputs and sort by priority
  const flattened = (plugins.flat(Infinity) as Hook[]).filter(
    (h): h is Hook => Boolean(h) && typeof h === 'object' && 'phase' in h
  );

  const byPriority = (a: Hook, b: Hook) => a.priority - b.priority;
  const blockHooks = flattened.filter((h): h is BlockHook => h.phase === 'block').sort(byPriority);
  const preInlineHooks = flattened.filter((h): h is InlineHook => h.phase === 'inline' && h.priority < 50).sort(byPriority);
  const postInlineHooks = flattened.filter((h): h is InlineHook => h.phase === 'inline' && h.priority >= 50).sort(byPriority);
  const renderHooks = flattened.filter((h): h is RenderHook => h.phase === 'render').sort(byPriority);

  // Step 2: Define parser runner
  const parse = function (input: string): ParserResult {
    if (!input || !String(input).trim()) {
      return { html: () => '', toString: () => '', ir: [] };
    }
    const raw = String(input);

    // Per-render request context and stash for protected sentinels
    const stashList: string[] = [];
    const context: ParseContext = {
      stash(html: string): string {
        const idx = stashList.length;
        stashList.push(html);
        return `\u001A${idx}\u001A`;
      },
      getStash(index: number): string | undefined {
        return stashList[index];
      },
    };

    // Phase 1: Input Normalization (CRLF -> LF and strip outer blank lines)
    const normalized = raw
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .replace(/^(\s*\n)+|(\n\s*)+$/g, '');

    // Phase 1b: Block Partitioning (split by blank lines into paragraphs)
    let blocks: IRTuple[] = normalized
      .split(/\n\s*\n/)
      .map((chunk) => ['p', chunk, undefined]);

    // Phase 2: Block Phase Hooks
    for (const hook of blockHooks) {
      blocks = hook.transform(blocks);
    }

    // Phase 3 to 5: Single-pass Inline Processing over text-bearing blocks
    blocks = blocks.map(([tag, content, attrs]) => {
      if (tag === 'pre' || typeof content !== 'string') {
        return [tag, content, attrs];
      }

      let text = content;
      // Phase 3: Sentinel Stashing (early hooks e.g. inlineCode, htmlWhitelist)
      for (const hook of preInlineHooks) {
        text = hook.transform(text, context);
      }
      // Phase 4: Pre-Inline Base Escaping (Secure by Default)
      text = escapeHtml(text);
      // Phase 5: Standard Inline Formatting (e.g. bold, italics, links)
      for (const hook of postInlineHooks) {
        text = hook.transform(text, context);
      }

      return [tag, text, attrs];
    });

    // Phase 6: HTML Serialization
    let html = serializeIR(blocks);

    // Restore stashed sentinels (\u001A<index>\u001A)
    if (stashList.length > 0) {
      html = html.replace(/\u001A(\d+)\u001A/g, (_, idx) => stashList[Number(idx)] ?? '');
    }

    // Phase 6b: Render Phase Hooks
    for (const hook of renderHooks) {
      html = hook.transform(html);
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

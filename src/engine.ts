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

/**
 * Escapes raw HTML syntax characters in untrusted user text.
 * Converts &, <, and > into their corresponding safe HTML entities.
 *
 * @param str - Untrusted string to escape
 * @returns Escaped safe string
 */
function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Helper to close an open <li> element cleanly.
 * If the last output element is an unclosed <li>, append '</li>' inline.
 * Otherwise, push '</li>' as a closing block.
 */
function closeOpenLi(output: string[]): void {
  const lastIdx = output.length - 1;
  if (lastIdx >= 0 && output[lastIdx].startsWith('<li') && !output[lastIdx].includes('</li>')) {
    output[lastIdx] += '</li>';
  } else {
    output.push('</li>');
  }
}

/**
 * Serializes intermediate representation (IR) tuples into an HTML string.
 * Uses a stack-aware algorithm to correctly close container tags and manage
 * valid HTML5 list item nesting.
 *
 * @param blocks - Array of IR tuples
 * @returns Serialized HTML string
 */
function serializeIR(blocks: IRTuple[]): string {
  const output: string[] = [];
  const listStack: { tag: string; hasOpenLi: boolean }[] = [];

  for (const [tag, content, attrs] of blocks) {
    const attrStr = attrs
      ? ' ' +
        Object.entries(attrs)
          .map(([k, v]) => `${k}="${String(v).replace(/"/g, '&quot;')}"`)
          .join(' ')
      : '';

    // Step A: Container open (ul, ol)
    if (tag === 'ul' || tag === 'ol') {
      output.push(`<${tag}${attrStr}>`);
      listStack.push({ tag, hasOpenLi: false });
    }
    // Step B: Container close (/ul, /ol)
    else if (tag === '/ul' || tag === '/ol') {
      const top = listStack.pop();
      if (top && top.hasOpenLi) {
        closeOpenLi(output);
      }
      output.push(`<${tag}>`);
    }
    // Step C: List item (li)
    else if (tag === 'li') {
      const top = listStack[listStack.length - 1];
      if (top && top.hasOpenLi) {
        closeOpenLi(output);
      }
      if (top) {
        top.hasOpenLi = true;
      }
      output.push(`<li${attrStr}>${content ?? ''}`);
    }
    // Step D: Generic container close (e.g. /blockquote)
    else if (tag.startsWith('/')) {
      output.push(`<${tag}>`);
    }
    // Step E: Generic container open (content is undefined)
    else if (content === undefined) {
      output.push(`<${tag}${attrStr}>`);
    }
    // Step F: Leaf block with content (p, h1-h6, pre, hr)
    else {
      // Close open list item if moving to an outside block
      if (listStack.length > 0 && listStack[listStack.length - 1].hasOpenLi) {
        closeOpenLi(output);
        listStack[listStack.length - 1].hasOpenLi = false;
      }
      output.push(`<${tag}${attrStr}>${content}</${tag}>`);
    }
  }

  // Auto-close any unclosed list containers on the stack
  while (listStack.length > 0) {
    const top = listStack.pop()!;
    if (top.hasOpenLi) {
      closeOpenLi(output);
    }
    output.push(`</${top.tag}>`);
  }

  return output.join('\n');
}

/**
 * Creates a configured TinyMarkdown parser instance.
 *
 * Examples:
 * ```javascript
 * const md = tinyMarkdown();
 * md('Hello world').html(); // '<p>Hello world</p>'
 *
 * const mdWithPlugins = tinyMarkdown(bold, headings);
 * mdWithPlugins.render('# Title'); // '<h1>Title</h1>'
 * ```
 *
 * @param plugins - Array or rest arguments of plugin modules or individual hooks
 * @returns Callable parser function with attached `.render()` method
 */
export function tinyMarkdown(
  ...plugins: (Plugin | Hook | (Plugin | Hook)[])[]
): ParserInstance {
  // Step 1: Flatten plugin inputs
  const flattened: Hook[] = [];
  for (const item of plugins) {
    if (Array.isArray(item)) {
      for (const sub of item) {
        if (Array.isArray(sub)) {
          flattened.push(...sub);
        } else if (sub && typeof sub === 'object' && 'phase' in sub) {
          flattened.push(sub);
        }
      }
    } else if (item && typeof item === 'object' && 'phase' in item) {
      flattened.push(item);
    }
  }

  // Step 2: Group and sort hooks by phase and priority ascending
  const blockHooks: BlockHook[] = [];
  const inlineHooks: InlineHook[] = [];
  const renderHooks: RenderHook[] = [];

  for (const hook of flattened) {
    if (hook.phase === 'block') blockHooks.push(hook);
    else if (hook.phase === 'inline') inlineHooks.push(hook);
    else if (hook.phase === 'render') renderHooks.push(hook);
  }

  const byPriority = (a: Hook, b: Hook) => a.priority - b.priority;
  blockHooks.sort(byPriority);
  inlineHooks.sort(byPriority);
  renderHooks.sort(byPriority);

  // Split inline hooks into pre-escape (priority < 50) and post-escape (priority >= 50)
  const preInlineHooks = inlineHooks.filter((h) => h.priority < 50);
  const postInlineHooks = inlineHooks.filter((h) => h.priority >= 50);

  // Step 3: Define parser runner
  const parse = function (input: string): ParserResult {
    // Handle nullish and non-string inputs
    if (input === null || input === undefined) {
      return { html: () => '', toString: () => '', ir: [] };
    }
    const raw = String(input);
    if (!raw.trim()) {
      return { html: () => '', toString: () => '', ir: [] };
    }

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

    // Pipeline Phase 1: Input Normalization (CRLF -> LF and trim)
    const normalized = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();

    // Pipeline Phase 1b: Block Partitioning (split by blank lines)
    const rawBlocks = normalized.split(/\n\s*\n/);
    let blocks: IRTuple[] = rawBlocks.map((chunk) => ['p', chunk, undefined]);

    // Pipeline Phase 2: Block Phase Hooks
    for (const hook of blockHooks) {
      blocks = hook.transform(blocks);
    }

    // Pipeline Phase 3: Sentinel Stashing (Pre-Escape Inline Hooks, e.g. inlineCode)
    for (const hook of preInlineHooks) {
      blocks = blocks.map(([tag, content, attrs]) => {
        if (tag !== 'pre' && typeof content === 'string') {
          return [tag, hook.transform(content, context), attrs];
        }
        return [tag, content, attrs];
      });
    }

    // Pipeline Phase 4: Pre-Inline Base Escaping (Secure by Default)
    // Escape all raw < and > in text-bearing tuples, protecting against XSS
    blocks = blocks.map(([tag, content, attrs]) => {
      if (tag !== 'pre' && typeof content === 'string') {
        return [tag, escapeHtml(content), attrs];
      }
      return [tag, content, attrs];
    });

    // Pipeline Phase 5: Standard Inline Phase Hooks (Bold, Italics, Links)
    for (const hook of postInlineHooks) {
      blocks = blocks.map(([tag, content, attrs]) => {
        if (tag !== 'pre' && typeof content === 'string') {
          return [tag, hook.transform(content, context), attrs];
        }
        return [tag, content, attrs];
      });
    }

    // Pipeline Phase 6: HTML Serialization
    let html = serializeIR(blocks);

    // Restore stashed sentinels (\u001A<index>\u001A)
    if (stashList.length > 0) {
      html = html.replace(/\u001A(\d+)\u001A/g, (_, idx) => stashList[Number(idx)] ?? '');
    }

    // Pipeline Phase 6b: Render Phase Hooks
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

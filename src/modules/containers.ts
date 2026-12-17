import type { IRTuple, Plugin } from '../types';

/**
 * Options configuration for the custom containers plugin.
 */
export interface ContainersOptions {
  /**
   * Allowed container type names (case-insensitive on input, normalized to lowercase).
   * Each type must match `/^[a-z0-9-]+$/`; invalid entries are ignored.
   * Defaults to `['info', 'tip', 'warning', 'danger', 'details']`.
   */
  types?: readonly string[];
  /**
   * CSS class prefix applied to the container wrapper (`class="${classPrefix} ${type}"`)
   * and title paragraph (`class="${classPrefix}-title"`).
   * Must match `/^[a-zA-Z0-9_-]+$/`; falls back to `'custom-block'` if invalid.
   * Defaults to `'custom-block'`.
   */
  classPrefix?: string;
}

/** Default VitePress container types permitted when `options.types` is omitted. */
const DEFAULT_TYPES = ['info', 'tip', 'warning', 'danger', 'details'];

/** Strict allowlist pattern for container type names emitted into HTML `class` attributes. */
const SAFE_TYPE_REGEX = /^[a-z0-9-]+$/;

/** Strict allowlist pattern for CSS class prefixes emitted into HTML `class` attributes. */
const SAFE_PREFIX_REGEX = /^[a-zA-Z0-9_-]+$/;

/**
 * Internal placeholder tag for standard container title paragraphs emitted before
 * block hooks (`blockquotes`, `headings`, `hr`, `lists`, etc.) run, then converted
 * to `'p'` at block priority 99 so block hooks never hijack title text while Phase 3–5
 * inline hooks and Phase-4 `escapeHtml` still process it cleanly.
 */
const TITLE_PLACEHOLDER_TAG = '\u0000ct';

/**
 * Matches a custom container opening fence (`::: type [Optional Title]`).
 *
 * Subpattern breakdown:
 * - ^ {0,3}: 0 to 3 leading ASCII spaces (4+ spaces are indented code).
 * - (:{3,}): 3 or more colons defining the opening fence run length.
 * - [ \t]*: Optional horizontal whitespace between fence and container type.
 * - ([a-zA-Z0-9-]+): Container type identifier (further checked against the allowlist).
 * - (?:[ \t]+(.*))?$: Optional custom title separated by horizontal whitespace (trimmed in JS for O(N) safety).
 */
const OPEN_CONTAINER_REGEX = /^ {0,3}(:{3,})[ \t]*([a-zA-Z0-9-]+)(?:[ \t]+(.*))?$/;

/**
 * Matches a custom container closing fence (`:::`).
 *
 * Subpattern breakdown:
 * - ^ {0,3}: 0 to 3 leading ASCII spaces.
 * - (:{3,}): 3 or more colons; closes the innermost open container when length >= its opening fence.
 * - [ \t]*$: Optional trailing horizontal whitespace.
 */
const CLOSE_CONTAINER_REGEX = /^ {0,3}(:{3,})[ \t]*$/;

/**
 * Matches a fenced code block opening line (CommonMark §4.5) so `:::` inside
 * code fences is never treated as a container delimiter even without `codeBlocks`.
 *
 * Subpattern breakdown:
 * - ^ {0,3}: 0 to 3 leading ASCII spaces.
 * - (`{3,})[^`]*: 3+ backticks with info string containing no backticks.
 * - (~{3,}).*: 3+ tildes with optional info string.
 */
const CODE_FENCE_OPEN_REGEX = /^ {0,3}(?:(`{3,})[^`]*|(~{3,}).*)$/;

/**
 * Matches a fenced code block closing line (CommonMark §4.5).
 *
 * Subpattern breakdown:
 * - ^ {0,3}: 0 to 3 leading ASCII spaces.
 * - (`{3,}|~{3,}): 3+ backticks or 3+ tildes.
 * - [ \t]*$: Optional trailing horizontal whitespace.
 */
const CODE_FENCE_CLOSE_REGEX = /^ {0,3}(`{3,}|~{3,})[ \t]*$/;

interface OpenContainer {
  fenceLen: number;
  closeTag: '/div' | '/details';
  bqDepth: number;
}

/**
 * Iteratively scans `p` tuples for VitePress-style custom containers (`::: type`),
 * supporting arbitrary nesting depth via longer fence runs (`::::` wrapping `:::`),
 * shielding fenced code blocks (` ``` ` / `~~~`), and auto-closing unclosed containers
 * cleanly at parent blockquote boundaries or EOF.
 */
function parseContainers(
  blocks: IRTuple[],
  allowedTypes: Set<string>,
  prefix: string
): IRTuple[] {
  if (allowedTypes.size === 0) return blocks;

  const out: IRTuple[] = [];
  const stack: OpenContainer[] = [];
  let bqDepth = 0;
  let openFenceChar = '';
  let openFenceLen = 0;

  const closeAtDepth = (minBqDepth: number) => {
    while (stack.length > 0 && stack[stack.length - 1].bqDepth >= minBqDepth) {
      out.push([stack.pop()!.closeTag]);
    }
  };

  for (const block of blocks) {
    const [tag, content] = block;

    // Step 1: Pass through non-paragraph blocks (e.g. pre-parsed `pre` code blocks, blockquotes)
    if (tag !== 'p' || typeof content !== 'string') {
      if (tag === 'blockquote') {
        openFenceChar = '';
        bqDepth++;
      } else if (tag === '/blockquote') {
        openFenceChar = '';
        closeAtDepth(bqDepth);
        if (bqDepth > 0) bqDepth--;
      }
      out.push(block);
      continue;
    }

    // Fast path: skip line splitting when outside any open container/fence and no delimiter chars exist
    if (
      stack.length === 0 &&
      !openFenceChar &&
      !content.includes(':') &&
      !content.includes('`') &&
      !content.includes('~')
    ) {
      out.push(block);
      continue;
    }

    // Step 2: Scan paragraph lines for code fences, container openings, and container closings
    const lines = content.split('\n');
    let currentP: string[] = [];

    const flushP = () => {
      if (currentP.length > 0) {
        out.push(['p', currentP.join('\n')]);
        currentP = [];
      }
    };

    for (const line of lines) {
      const first = line.trimStart()[0];

      // Shield lines inside raw fenced code blocks (when `codeBlocks` is not registered)
      if (openFenceChar) {
        if (first === openFenceChar) {
          const closeCode = line.match(CODE_FENCE_CLOSE_REGEX);
          if (closeCode && closeCode[1].length >= openFenceLen) {
            openFenceChar = '';
            openFenceLen = 0;
          }
        }
        currentP.push(line);
        continue;
      }

      if (first === '`' || first === '~') {
        const openCode = line.match(CODE_FENCE_OPEN_REGEX);
        if (openCode) {
          const marker = openCode[1] ?? openCode[2];
          openFenceChar = marker[0];
          openFenceLen = marker.length;
        }
        currentP.push(line);
        continue;
      }

      if (first === ':') {
        // Check closing fence for the innermost open container
        if (stack.length > 0) {
          const closeMatch = line.match(CLOSE_CONTAINER_REGEX);
          if (closeMatch && closeMatch[1].length >= stack[stack.length - 1].fenceLen) {
            flushP();
            out.push([stack.pop()!.closeTag]);
            continue;
          }
        }

        // Check opening fence against the validated allowlist
        const openMatch = line.match(OPEN_CONTAINER_REGEX);
        if (openMatch) {
          const type = openMatch[2].toLowerCase();
          if (allowedTypes.has(type)) {
            flushP();
            const customTitle = openMatch[3]?.trim() ?? '';
            const isDetails = type === 'details';

            if (isDetails) {
              out.push(['details', undefined, { class: `${prefix} ${type}` }]);
              out.push(['summary', customTitle || 'Details']);
            } else {
              out.push(['div', undefined, { class: `${prefix} ${type}` }]);
              out.push([
                TITLE_PLACEHOLDER_TAG,
                customTitle || type.toUpperCase(),
                { class: `${prefix}-title` },
              ]);
            }

            stack.push({
              fenceLen: openMatch[1].length,
              closeTag: isDetails ? '/details' : '/div',
              bqDepth,
            });
            continue;
          }
        }
      }

      currentP.push(line);
    }

    if (currentP.length === lines.length) {
      out.push(block);
    } else {
      flushP();
    }
  }

  // Step 3: Auto-close any remaining open containers at EOF
  closeAtDepth(0);

  return out;
}

/**
 * VitePress-style custom containers plugin module (`markdown-it-container` syntax).
 * Converts `::: type [Optional Title] ... :::` fenced blocks into semantic `<div class="custom-block ...">`
 * or `<details class="custom-block details">` callout containers.
 *
 * Runs at block priority 22 (after top-level `codeBlocks` at 20 so `:::` inside fenced code blocks
 * is shielded, and before `blockquotes`, `headings`, `tables`, and `lists` so inner block Markdown
 * renders normally), with a post-blockquote pass at priority 28.5 and title finalization at priority 99.
 *
 * **Supported syntax:**
 * - Default VitePress callout types: `::: info`, `::: tip`, `::: warning`, `::: danger`, `::: details`
 * - Optional custom titles with safe inline Markdown & HTML escaping: `::: tip Pro **Tip**`
 * - Default titles when omitted: uppercase type name (`INFO`, `TIP`, `WARNING`, `DANGER`) or `Details` for `details`
 * - Compact opening syntax without space after colons (`:::tip`) and up to 3 leading ASCII spaces
 * - Arbitrary iterative nesting using longer outer fence runs (`::::` wrapping `:::`)
 * - Full inner block and inline Markdown (paragraphs, lists, headings, tables, blockquotes, fenced code blocks)
 * - Containers nested inside `blockquotes` (`> ::: info ...`) and unclosed containers auto-closed at EOF/boundary
 * - Configurable allowed `types` (validated against `/^[a-z0-9-]+$/`) and CSS `classPrefix` (validated against `/^[a-zA-Z0-9_-]+$/`)
 *
 * **Not supported:**
 * - Unlisted container types (ignored and rendered as plain text unless added via `containers({ types: [...] })`)
 * - GitHub-style blockquote alerts (`> [!NOTE]`, `> [!WARNING]`) — standard blockquotes are handled by `blockquotes`
 * - Custom attributes or directives on container fences (e.g. `::: info {.my-class #id}`) — intentionally rejected for XSS safety
 * - 4+ space or tab-indented `:::` fences (indented code blocks → use `indentedCodeBlocks`)
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, containers } from 'tinymarkdown';
 * const md = tinyMarkdown(containers());
 * md('::: tip Custom Title\nHello world!\n:::').html();
 * // '<div class="custom-block tip">\n<p class="custom-block-title">Custom Title</p>\n<p>Hello world!</p>\n</div>'
 * ```
 *
 * @param options - Optional container configuration (`types`, `classPrefix`)
 * @returns Configured TinyMarkdown plugin
 */
export function containers(options: ContainersOptions = {}): Plugin {
  const rawTypes = options.types ?? DEFAULT_TYPES;
  const allowedTypes = new Set(
    rawTypes.map((t) => String(t).toLowerCase()).filter((t) => SAFE_TYPE_REGEX.test(t))
  );
  const prefix =
    typeof options.classPrefix === 'string' && SAFE_PREFIX_REGEX.test(options.classPrefix)
      ? options.classPrefix
      : 'custom-block';

  return [
    {
      phase: 'block',
      priority: 22,
      transform: (blocks) => parseContainers(blocks, allowedTypes, prefix),
    },
    {
      phase: 'block',
      priority: 28.5,
      transform: (blocks) =>
        blocks.some(([tag]) => tag === 'blockquote')
          ? parseContainers(blocks, allowedTypes, prefix)
          : blocks,
    },
    {
      phase: 'block',
      priority: 99,
      transform: (blocks) =>
        blocks.map((block) =>
          block[0] === TITLE_PLACEHOLDER_TAG ? ['p', block[1], block[2]] : block
        ),
    },
  ];
}

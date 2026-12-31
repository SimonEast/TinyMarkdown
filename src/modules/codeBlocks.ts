import type { IRTuple, ParseContext, Plugin } from '../types';
import { escapeHtml, recoverRawGap } from '../utils';

/**
 * Shared Symbol under `context.data` mapping `pre` / `blockquote` IRTuples to their
 * leading column indentation so `lists` can absorb indented containers inside list items.
 */
const BLOCK_INDENT_KEY = Symbol.for('tinymarkdown.blockIndent');

/**
 * Matches a candidate opening fence of a code block (3 or more backticks or tildes).
 */
const OPEN_FENCE_REGEX = /^( {0,3})(`{3,}|~{3,})[ \t]*(\S*)(.*)$/;

/**
 * Matches a closing fence line for an active open code block.
 */
const CLOSE_FENCE_REGEX = /^ {0,3}(`+|~+)[ \t]*$/;

/**
 * Scans `p` tuples for fenced code blocks (` ``` ` or `~~~`), flushing any open fence
 * cleanly at non-`p` container boundaries (such as `['/blockquote']`) or EOF.
 */
function parseCodeBlocks(blocks: IRTuple[], context?: ParseContext): IRTuple[] {
  const result: IRTuple[] = [];
  const raw = context?.raw;
  let rawPos = 0;
  let inCodeBlock = false;
  let fenceIndent = 0;
  let fenceChar = '';
  let fenceLength = 0;
  let codeLang = '';
  let codeLines: string[] = [];
  let currentP: string[] = [];

  const flushP = () => {
    if (currentP.length > 0) {
      result.push(['p', currentP.join('\n')]);
      currentP = [];
    }
  };

  const flushCode = () => {
    // Truncate at `&` before filtering so HTML entity payloads (e.g. `js&#x20;xss`, CVE-2025-66400) yield clean `language-js`
    const safeLang = codeLang.split('&', 1)[0].replace(/[^a-zA-Z0-9_+#.;-]/g, '');
    const body =
      codeLines.length > 0
        ? (fenceIndent > 0
            ? codeLines.map((l) => l.replace(/^ +/, (m) => m.slice(fenceIndent)))
            : codeLines
          ).join('\n') + '\n'
        : '';
    const preTuple: IRTuple = [
      'pre',
      `<code${safeLang ? ` class="language-${safeLang}"` : ''}>${escapeHtml(body)}</code>`,
      undefined,
      true,
    ];
    if (context && fenceIndent > 0) {
      let map = context.data.get(BLOCK_INDENT_KEY) as WeakMap<IRTuple, number> | undefined;
      if (!map) {
        map = new WeakMap();
        context.data.set(BLOCK_INDENT_KEY, map);
      }
      map.set(preTuple, fenceIndent);
    }
    result.push(preTuple);
    inCodeBlock = false;
    fenceIndent = 0;
    codeLines = [];
    codeLang = '';
  };

  for (const block of blocks) {
    const [tag, content] = block;
    if (tag !== 'p' || typeof content !== 'string') {
      if (inCodeBlock) flushCode();
      flushP();
      result.push(block);
      continue;
    }

    // Step 1: Recover exact blank/whitespace-only lines between blocks from normalized input
    let gapLines: string[];
    [gapLines, rawPos] = recoverRawGap(raw, content, rawPos, inCodeBlock);

    if (inCodeBlock) {
      // Preserve exact blank and whitespace-only lines separating blocks inside an open code block
      codeLines.push(...gapLines);
    }

    // Step 2: Scan lines for opening/closing fences
    const lines = content.split('\n');
    for (const line of lines) {
      if (inCodeBlock) {
        const closeMatch = line.match(CLOSE_FENCE_REGEX);
        if (closeMatch && closeMatch[1][0] === fenceChar && closeMatch[1].length >= fenceLength) {
          flushCode();
        } else {
          codeLines.push(line);
        }
      } else {
        const match = line.match(OPEN_FENCE_REGEX);
        // CommonMark §4.5: backtick opening fences cannot contain backticks in their info string
        if (match && !(match[2][0] === '`' && (match[3] + match[4]).includes('`'))) {
          flushP();
          inCodeBlock = true;
          fenceIndent = match[1].length;
          fenceChar = match[2][0];
          fenceLength = match[2].length;
          codeLang = match[3];
          codeLines = [];
        } else {
          currentP.push(line);
        }
      }
    }
    if (!inCodeBlock && currentP.length === lines.length) {
      result.push(block);
      currentP = [];
    } else {
      flushP();
    }
  }

  if (inCodeBlock) flushCode();

  return result;
}

/**
 * Fenced code blocks plugin module.
 * Converts fenced code blocks (` ``` ` or `~~~`) into `<pre><code>...</code></pre>`.
 * Runs at block priority 20 (shielding top-level fences containing literal `>` lines from
 * `blockquotes` at priority 25) and re-runs at priority 28 whenever `blockquote` containers
 * are present so fenced code blocks nested inside blockquotes are also parsed and shielded
 * from all subsequent block and inline phase hooks.
 *
 * **Supported syntax:**
 * - Backtick and tilde fences (3+ characters): `` ``` `` ... `` ``` `` and `~~~` ... `~~~` (0–3 leading ASCII spaces)
 * - Optional language info string (first token): `` ```ts `` → `<pre><code class="language-ts">...</code></pre>`
 * - Longer closing fences matching the opening fence character (e.g. 4-backtick block containing 3-backtick lines)
 * - Dedenting body lines up to the opening fence's indent, blank/whitespace-only lines inside fences,
 *   unclosed fences auto-closed at EOF/container end, and fences nested inside `blockquotes`
 *
 * **Not supported:**
 * - 4-space or tab-indented code blocks → use `indentedCodeBlocks`
 * - Inline backtick code spans (`` `code` ``) → use `inlineCode`
 * - Extra info-string metadata beyond the first language token (e.g. `` ```js title="a.js" `` ignores `title="a.js"`)
 *   or tab-indented opening/closing fences
 * - Built-in syntax highlighting markup (emits `class="language-..."` for external highlighters)
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, codeBlocks } from 'tinymkdown';
 * const md = tinyMarkdown(codeBlocks);
 * md('```js\nconst x = 1;\n```').html();
 * // '<pre><code class="language-js">const x = 1;\n</code></pre>'
 * ```
 */
export const codeBlocks: Plugin = [
  {
    id: 'codeBlocks',
    phase: 'block',
    priority: 20,
    transform: parseCodeBlocks,
  },
  {
    id: 'codeBlocks',
    phase: 'block',
    priority: 28,
    // Omit `context` on the post-blockquote pass: stripped blockquote text no longer aligns
    // with `context.raw`, so blank `>` gaps cleanly fall back to a single empty line.
    transform: (blocks) =>
      blocks.some(([tag]) => tag === 'blockquote') ? parseCodeBlocks(blocks) : blocks,
  },
];

import type { IRTuple, ParseContext, Plugin } from '../types';
import { escapeHtml } from '../utils';

/**
 * Matches a candidate opening fence of a code block (3 or more backticks or tildes).
 *
 * Subpattern breakdown:
 * - ^( {0,3}): Captures 0 to 3 leading spaces so body lines can be dedented up to that width
 *   (tabs count as 4 spaces and do not open a fenced code block).
 * - (`{3,}|~{3,}): Captures 3 or more backticks or tildes.
 * - [ \t]*: Optional horizontal whitespace between fence characters and info string.
 * - (\S*): Captures the first non-whitespace token (language identifier) without truncating at `~`.
 * - (.*)$: Captures the remainder of the info string so backtick fences can reject any backtick anywhere in it.
 */
const OPEN_FENCE_REGEX = /^( {0,3})(`{3,}|~{3,})[ \t]*(\S*)(.*)$/;

/**
 * Matches a closing fence line for an active open code block.
 *
 * Subpattern breakdown:
 * - ^ {0,3}: Allows 0 to 3 leading spaces only (prevents tab-indented lines from prematurely closing a block).
 * - (`+|~+): Sequence of fence characters (checked against active fence char and minimum length).
 * - [ \t]*$: Optional trailing horizontal whitespace until end of line (rejects trailing text).
 */
const CLOSE_FENCE_REGEX = /^ {0,3}(`+|~+)[ \t]*$/;

/**
 * Matches a blank-line separator between blocks produced by Phase 1b partitioning (`/\n\s*\n/`).
 *
 * Subpattern breakdown:
 * - ^\n: Leading newline terminating the previous block.
 * - \s*: Zero or more whitespace characters (additional blank lines or whitespace-only lines).
 * - \n$: Trailing newline preceding the next block.
 */
const BLANK_GAP_REGEX = /^\n\s*\n$/;

/**
 * Checks if a line matches a closing fence for the active open code block.
 */
function isClosingFence(line: string, fenceChar: string, fenceLength: number): boolean {
  const match = line.match(CLOSE_FENCE_REGEX);
  if (!match) return false;
  const chars = match[1];
  return chars[0] === fenceChar && chars.length >= fenceLength;
}

/**
 * Strips up to `indent` leading ASCII spaces from a code body line (CommonMark §4.5).
 */
function dedentLine(line: string, indent: number): string {
  let i = 0;
  while (i < indent && line[i] === ' ') i++;
  return i > 0 ? line.slice(i) : line;
}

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
      result.push(['p', currentP.join('\n'), undefined]);
      currentP = [];
    }
  };

  const flushCode = () => {
    // Allow benign language punctuation (including `;` per CommonMark #144) while stripping
    // HTML/attribute-breaking characters (`"`, `'`, `<`, `>`, `=`, `/`, `~`, etc.)
    const safeLang = codeLang.replace(/[^a-zA-Z0-9_+#.;-]/g, '');
    const classAttr = safeLang ? ` class="language-${safeLang}"` : '';
    // CommonMark §4.5: strip up to opening fence indent and emit trailing `\n` for non-empty blocks
    const body =
      codeLines.length > 0
        ? (fenceIndent > 0 ? codeLines.map((l) => dedentLine(l, fenceIndent)) : codeLines).join('\n') + '\n'
        : '';
    const escaped = escapeHtml(body);
    result.push(['pre', `<code${classAttr}>${escaped}</code>`, undefined, true]);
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
    let gapLines: string[] = [''];
    if (raw !== undefined) {
      const idx = raw.indexOf(content, rawPos);
      if (idx !== -1) {
        if (inCodeBlock && idx > rawPos) {
          const gap = raw.slice(rawPos, idx);
          if (BLANK_GAP_REGEX.test(gap)) {
            gapLines = gap.slice(1, -1).split('\n');
          }
        }
        rawPos = idx + content.length;
      }
    }

    if (!inCodeBlock && !content.includes('```') && !content.includes('~~~')) {
      result.push(block);
      continue;
    }

    if (inCodeBlock) {
      // Preserve exact blank and whitespace-only lines separating blocks inside an open code block
      codeLines.push(...gapLines);
    }

    // Step 2: Scan lines for opening/closing fences
    const lines = content.split('\n');
    for (const line of lines) {
      if (inCodeBlock) {
        if (isClosingFence(line, fenceChar, fenceLength)) {
          flushCode();
        } else {
          codeLines.push(line);
        }
      } else {
        const match = line.match(OPEN_FENCE_REGEX);
        // CommonMark §4.5: backtick opening fences cannot contain backticks in their info string
        // (prevents inline code spans like ```inline``` or ``` aa ``` from hijacking the document)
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

  if (inCodeBlock) {
    flushCode();
  }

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
 * import { tinyMarkdown, codeBlocks } from 'tinymarkdown';
 * const md = tinyMarkdown(codeBlocks);
 * md('```js\nconst x = 1;\n```').html();
 * // '<pre><code class="language-js">const x = 1;\n</code></pre>'
 * ```
 */
export const codeBlocks: Plugin = [
  {
    phase: 'block',
    priority: 20,
    transform: parseCodeBlocks,
  },
  {
    phase: 'block',
    priority: 28,
    // Omit `context` on the post-blockquote pass: stripped blockquote text no longer aligns
    // with `context.raw`, so blank `>` gaps cleanly fall back to a single empty line.
    transform: (blocks) =>
      blocks.some(([tag]) => tag === 'blockquote') ? parseCodeBlocks(blocks) : blocks,
  },
];

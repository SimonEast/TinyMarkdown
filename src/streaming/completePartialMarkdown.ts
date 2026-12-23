import { isEscaped } from '../utils';
import { getOpenFence, skipBlockquoteAndIndent, type OpenFence } from './fenceState';

/**
 * Configuration options for {@link completePartialMarkdown}.
 */
export interface CompletePartialMarkdownOptions {
  /**
   * Auto-close unclosed inline code spans (`` ` ``, ``` `` ```).
   * @default true
   */
  inlineCode?: boolean;
  /**
   * Auto-close unclosed bold and italic delimiters (`**`, `__`, `*`, `_`, `***`,
   * including partial closers such as `**bold*` -> `**bold**`).
   * @default true
   */
  emphasis?: boolean;
  /**
   * Auto-close unclosed GFM strikethrough delimiters (`~~`, including `~~del~` -> `~~del~~`).
   * @default true
   */
  strikethrough?: boolean;
  /**
   * Neutralize incomplete trailing links (`[label](url` -> `label`) and strip
   * incomplete trailing images (`![alt](url` / `![alt` / `![alt][ref` -> `""`)
   * without ever auto-closing `)` on partial URLs.
   * Overridden when {@link incompleteLinks} is explicitly specified.
   * @default true
   */
  links?: boolean;
  /**
   * Controls how incomplete trailing links (`[label](url` and, when
   * `stripTrailing: true`, `[label][ref`) are handled:
   * - `'text'` — unwrap to plain `label` (default when `links` is `true` / omitted).
   * - `'strip'` — hold back the entire half-complete link until `)` (or `]`) closes.
   * - `'keep'` — leave partial links untouched (equivalent to `links: false`).
   *
   * Images (`![alt](url`, `![alt`, `![alt][ref`) are always stripped unless `'keep'`.
   * When omitted, falls back to `links` (`true` -> `'text'`, `false` -> `'keep'`).
   */
  incompleteLinks?: 'text' | 'strip' | 'keep';
  /**
   * Strip an incomplete trailing raw HTML tag fragment (`<scr`, `<a href="..."`,
   * `</div`, `<https://...`) instead of auto-closing it with `>`.
   * @default true
   */
  incompleteHtml?: boolean;
  /**
   * Strip incomplete trailing tokens at EOF that flash raw syntax mid-stream and
   * cannot be safely auto-closed: bare `<`, partial HTML entities (`&amp`, `&#12`,
   * `&#x1f`), partial emoji shortcodes (`:smi`, `:+1`), partial attribute blocks
   * (`{.clas`, `{#id`), partial footnote refs (`[^1`, `[^`), trailing unescaped `\`,
   * bare empty inline openers (`*`, `**`, `***`, `_`, `__`, `~~`, `==`, `` ` ``,
   * `` `` ``), unclosed `[text][ref` reference-link tails, and partial closing
   * fence lines (`\n`` `) inside open code blocks.
   *
   * Also sets the default for `incompleteTables`, `incompleteHeadings`,
   * `incompleteTaskLists`, `incompleteAlerts`, and `incompleteSetext` to `'strip'`
   * when those options are omitted.
   * @default false
   */
  stripTrailing?: boolean;
  /**
   * Strip an incomplete trailing GFM pipe table header + partial separator row
   * (`| Col A | Col B |`, `| Col A | Col B |\n| -`) until a complete separator row arrives.
   * Defaults to `'strip'` when `stripTrailing: true`, otherwise `'keep'`.
   */
  incompleteTables?: 'strip' | 'keep';
  /**
   * Strip bare trailing ATX heading markers (`#`, `##`, `###`, ...) with no heading text yet.
   * Defaults to `'strip'` when `stripTrailing: true`, otherwise `'keep'`.
   */
  incompleteHeadings?: 'strip' | 'keep';
  /**
   * Strip incomplete trailing GFM task-list checkbox prefixes (`- [`, `- [ `, `- [x`, `- [X`)
   * until `]` closes. Defaults to `'strip'` when `stripTrailing: true`, otherwise `'keep'`.
   */
  incompleteTaskLists?: 'strip' | 'keep';
  /**
   * Strip partial GitHub alert markers (`> [!`, `> [!NO`, `> [!NOTE`) and partial
   * VitePress container openers/closers (`:::`, `::: ti`, `\n:`, `\n::` inside an open
   * container). Defaults to `'strip'` when `stripTrailing: true`, otherwise `'keep'`.
   */
  incompleteAlerts?: 'strip' | 'keep';
  /**
   * Strip trailing `-` / `--` / `=` / `==` lines directly under a paragraph so the
   * paragraph does not flip into `<h2>`/`<h1>` mid-line before a Setext underline or
   * thematic break completes. Defaults to `'strip'` when `stripTrailing: true`, otherwise `'keep'`.
   */
  incompleteSetext?: 'strip' | 'keep';
  /**
   * Auto-close unclosed `==mark` highlights (including partial closer `==mark=` -> `==mark==`).
   * @default false
   */
  mark?: boolean;
  /**
   * Auto-close unclosed `$$...` display math blocks and `$...` inline math spans,
   * protecting their internals from emphasis and HTML stripping. Opt-in because
   * bare `$` collides with currency in general prose.
   * @default false
   */
  math?: boolean;
}

type Span = [start: number, end: number];

interface DelimiterEntry {
  char: string;
  len: number;
  endPos: number;
}

/**
 * Matches ASCII alphanumeric word characters used to suppress intraword `_` emphasis
 * (e.g. `snake_case_var`).
 *
 * Subpattern breakdown:
 * - [A-Za-z0-9]: Single ASCII letter or digit.
 */
const WORD_CHAR_REGEX = /[A-Za-z0-9]/;

/**
 * Matches the first character after `<` that starts an HTML tag, closing tag,
 * comment, or declaration (`<div`, `</div`, `<!--`, `<!DOC`).
 *
 * Subpattern breakdown:
 * - [a-zA-Z!/]: ASCII letter, `!`, or `/`.
 */
const HTML_TAG_START_REGEX = /[a-zA-Z!/]/;

/**
 * Validates the suffix after `&` for a partial HTML entity (`&amp`, `&#12`, `&#x1f`,
 * `&#`, `&#x`) when `stripTrailing` is enabled. Anchored at both ends on a bounded slice.
 *
 * Subpattern breakdown:
 * - ^ ... $: Anchors the entire entity body slice.
 * - #[xX][0-9a-fA-F]*: Partial hexadecimal numeric character reference (`&#x`, `&#x1f`).
 * - #[0-9]*: Partial decimal numeric character reference (`&#`, `&#12`).
 * - [a-zA-Z][a-zA-Z0-9]*: Partial named HTML entity (`&amp`, `&nbsp`).
 */
const PARTIAL_ENTITY_BODY_REGEX = /^(?:#[xX][0-9a-fA-F]*|#[0-9]*|[a-zA-Z][a-zA-Z0-9]*)$/;

/**
 * Matches characters allowed inside a partial emoji shortcode name (`:smi`, `:+1`).
 *
 * Subpattern breakdown:
 * - [A-Za-z0-9_+-]: ASCII letter, digit, underscore, plus, or hyphen.
 */
const EMOJI_CHAR_REGEX = /[A-Za-z0-9_+-]/;

/**
 * Matches characters allowed inside a partial HTML entity body after `&`.
 *
 * Subpattern breakdown:
 * - [A-Za-z0-9#]: ASCII letter, digit, or `#`.
 */
const ENTITY_CHAR_REGEX = /[A-Za-z0-9#]/;

/**
 * Matches a standalone `$$` display-math fence line (0–3 leading ASCII spaces).
 *
 * Subpattern breakdown:
 * - ^ {0,3}: Optional 0 to 3 leading ASCII spaces.
 * - \$\$: Literal double-dollar fence delimiter.
 * - [ \t]*$: Optional trailing horizontal whitespace.
 */
const DISPLAY_MATH_FENCE_REGEX = /^ {0,3}\$\$[ \t]*$/;

/**
 * Matches a partial closing `$` line at the end of an open display-math block.
 *
 * Subpattern breakdown:
 * - ^ {0,3}: Optional 0 to 3 leading ASCII spaces.
 * - \$: Single literal dollar sign.
 * - [ \t]*$: Optional trailing horizontal whitespace.
 */
const PARTIAL_DISPLAY_MATH_CLOSE_REGEX = /^ {0,3}\$[ \t]*$/;

/** Bare ATX heading marker with no heading text yet (`#`, `##`, `### `). */
const BARE_HEADING_LINE_REGEX = /^ {0,3}#{1,6}[ \t]*$/;

/** Partial GFM task-list checkbox prefix (`- [`, `- [ `, `- [x`, `  * [X`). */
const PARTIAL_TASK_LIST_LINE_REGEX = /^[ \t]*(?:[-*+]|\d{1,9}[.)])[ \t]+\[[ xX]?$/;

/** Partial GitHub alert opener (`> [!`, `> [!NO`, `> [!NOTE`). */
const PARTIAL_ALERT_LINE_REGEX = /^ {0,3}>[ \t]*\[![A-Za-z]*$/;

/** Partial VitePress container opener (`:::`, `::: t`, `::: tip`). */
const PARTIAL_CONTAINER_OPENER_REGEX = /^ {0,3}:{3,}[ \t]*[A-Za-z]*$/;

/** Completed VitePress container opener line (`::: tip`, `::: tip Title`). */
const CONTAINER_OPENER_START_REGEX = /^ {0,3}:{3,}[ \t]+[A-Za-z]/;

/** Partial VitePress container closing fence line (`:`, `::`). */
const PARTIAL_CONTAINER_CLOSE_REGEX = /^ {0,3}:{1,2}[ \t]*$/;

/** Partial Setext underline (`-`, `--`, `=`, `==`) under a paragraph line. */
const PARTIAL_SETEXT_LINE_REGEX = /^ {0,3}(?:-{1,2}|={1,2})[ \t]*$/;

/** Block-start prefixes that prevent the previous line from being a Setext paragraph. */
const NON_PARAGRAPH_START_REGEX = /^ {0,3}(?:>|#{1,6}[ \t]|[-*+][ \t]|\d{1,9}[.)][ \t]|```|~~~|\|)/;

/** Starts a GFM pipe table header line (`| Col A | Col B |`). */
const PIPE_LINE_START_REGEX = /^ {0,3}\|/;

/** Partial GFM table separator line containing only pipes, colons, hyphens, and spaces. */
const TABLE_SEP_CHARS_REGEX = /^ {0,3}\|?[ \t:\-|]*$/;

/** Single valid GFM table separator cell (`---`, `:---`, `---:`, `:---:`). */
const TABLE_SEP_CELL_REGEX = /^[ \t]*:?-{1,}:?[ \t]*$/;

/** Strips the final line of `text` (including its preceding `\r?\n` if present). */
function stripLastLine(text: string, lastNl: number): string {
  if (lastNl === -1) return '';
  const stripAt = lastNl > 0 && text[lastNl - 1] === '\r' ? lastNl - 1 : lastNl;
  return text.slice(0, stripAt);
}

/** Counts cells in a pipe-delimited table line (ignoring optional outer pipes). */
function countTableCells(line: string): number {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|')) s = s.slice(0, -1);
  if (!s) return 0;
  return s.split('|').length;
}

/** Returns `true` when `line` is a complete GFM table separator row matching `headerCols`. */
function isCompleteTableSeparator(line: string, headerCols: number): boolean {
  if (headerCols <= 0) return false;
  let s = line.trim();
  if (!s.includes('-')) return false;
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|')) s = s.slice(0, -1);
  const cells = s.split('|');
  return cells.length === headerCols && cells.every((c) => TABLE_SEP_CELL_REGEX.test(c));
}

/**
 * Strips an incomplete trailing GFM pipe table header and partial separator row
 * until a complete separator row matching the header column count arrives.
 */
function stripIncompleteTable(tail: string): string {
  if (!PIPE_LINE_START_REGEX.test(tail)) return tail;
  const firstNl = tail.indexOf('\n');
  // Single header line with no separator row yet
  if (firstNl === -1) return '';

  const secondNl = tail.indexOf('\n', firstNl + 1);
  // Two lines: header + potential partial separator row
  if (secondNl === -1) {
    const header = tail.slice(0, firstNl);
    const sep = tail.slice(firstNl + 1);
    if (!TABLE_SEP_CHARS_REGEX.test(sep)) return tail;
    return isCompleteTableSeparator(sep, countTableCells(header)) ? tail : '';
  }

  return tail;
}

/** Strips a bare trailing ATX heading marker line (`#`, `##`, `### `). */
function stripIncompleteHeading(tail: string): string {
  const lastNl = tail.lastIndexOf('\n');
  const lastLine = lastNl === -1 ? tail : tail.slice(lastNl + 1);
  return BARE_HEADING_LINE_REGEX.test(lastLine) ? stripLastLine(tail, lastNl) : tail;
}

/** Strips a trailing incomplete GFM task-list prefix line (`- [`, `- [ `, `- [x`). */
function stripIncompleteTaskList(tail: string): string {
  const lastNl = tail.lastIndexOf('\n');
  const lastLine = lastNl === -1 ? tail : tail.slice(lastNl + 1);
  return PARTIAL_TASK_LIST_LINE_REGEX.test(lastLine) ? stripLastLine(tail, lastNl) : tail;
}

/**
 * Strips a trailing partial GitHub alert marker (`> [!`, `> [!NO`, `> [!NOTE`) or a
 * partial VitePress container opener (`:::`, `::: ti`, `::: tip`) / closer (`\n:`, `\n::`).
 */
function stripIncompleteAlertOrContainer(tail: string): string {
  const lastNl = tail.lastIndexOf('\n');
  const lastLine = lastNl === -1 ? tail : tail.slice(lastNl + 1);

  if (PARTIAL_ALERT_LINE_REGEX.test(lastLine)) {
    return stripLastLine(tail, lastNl);
  }
  if (lastNl === -1 && PARTIAL_CONTAINER_OPENER_REGEX.test(lastLine)) {
    return '';
  }
  if (
    lastNl !== -1 &&
    CONTAINER_OPENER_START_REGEX.test(tail) &&
    PARTIAL_CONTAINER_CLOSE_REGEX.test(lastLine)
  ) {
    return stripLastLine(tail, lastNl);
  }
  return tail;
}

/**
 * Strips a trailing `-` / `--` / `=` / `==` line directly under a paragraph so it
 * does not flip the paragraph into `<h2>`/`<h1>` mid-line before `---` / `===` finishes.
 */
function stripIncompleteSetext(tail: string): string {
  const lastNl = tail.lastIndexOf('\n');
  if (lastNl === -1) return tail;
  const lastLine = tail.slice(lastNl + 1);
  if (!PARTIAL_SETEXT_LINE_REGEX.test(lastLine)) return tail;

  const prevNl = tail.lastIndexOf('\n', lastNl - 1);
  const prevLine = tail.slice(prevNl + 1, lastNl);
  if (!prevLine.trim() || NON_PARAGRAPH_START_REGEX.test(prevLine)) return tail;

  return stripLastLine(tail, lastNl);
}

/** Returns `true` when `ch` is empty (string edge) or ASCII whitespace. */
function isSpaceOrEdge(ch: string): boolean {
  return !ch || ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r';
}

/**
 * Strips a trailing partial closing code-fence line (e.g. `\n`` ` inside a
 * ```` ``` ```` block or `\n~~` inside a `~~~` block) when `stripTrailing` is enabled.
 * Runs in O(last line) time.
 */
function stripPartialClosingFenceLine(markdown: string, openFence: OpenFence): string {
  const lastNl = markdown.lastIndexOf('\n');
  if (lastNl === -1) return markdown;

  const i = skipBlockquoteAndIndent(markdown, lastNl + 1, markdown.length);
  if (i >= markdown.length || markdown[i] !== openFence.char) return markdown;

  let j = i;
  while (j < markdown.length && markdown[j] === openFence.char) j++;
  if (j !== markdown.length) return markdown;

  const stripAt = lastNl > 0 && markdown[lastNl - 1] === '\r' ? lastNl - 1 : lastNl;
  return markdown.slice(0, stripAt);
}

/**
 * Scans backwards from the end of `text` to find the start offset of the active
 * trailing block (immediately after the last blank line `\n[ \t\r]*\n`).
 * Runs in O(tail) time with zero allocations.
 */
function findTrailingBlockStart(text: string): number {
  let i = text.length - 1;
  while (i >= 0) {
    const nl = text.lastIndexOf('\n', i);
    if (nl === -1) return 0;
    let j = nl - 1;
    while (j >= 0 && (text[j] === ' ' || text[j] === '\t' || text[j] === '\r')) {
      j--;
    }
    if (j < 0 || text[j] === '\n') {
      return nl + 1;
    }
    i = j;
  }
  return 0;
}

/**
 * Scans inline backtick code spans in `tail` in strictly linear O(N) time and,
 * when `closeInlineCode` is true, auto-closes a trailing unclosed code span
 * (or strips a bare trailing backtick opener when `stripTrailing` is true).
 * Returns the updated tail string and sorted protected code span ranges.
 */
function scanAndHealInlineCode(
  tail: string,
  closeInlineCode: boolean,
  stripTrailing: boolean
): { tail: string; codeSpans: Span[] } {
  const runs: Array<{ pos: number; len: number }> = [];
  const lastRunByLen = new Map<number, number>();

  // Step 1: Collect all backtick runs and record the last index of each run length
  let i = 0;
  while (i < tail.length) {
    if (tail[i] === '`') {
      const start = i;
      while (i < tail.length && tail[i] === '`') i++;
      const runLen = i - start;
      lastRunByLen.set(runLen, runs.length);
      runs.push({ pos: start, len: runLen });
    } else {
      i++;
    }
  }

  // Step 2: Pair opening runs with matching closing runs; heal a trailing unclosed span
  const codeSpans: Span[] = [];
  for (let r = 0; r < runs.length; r++) {
    const opener = runs[r];
    if (isEscaped(tail, opener.pos)) continue;

    if ((lastRunByLen.get(opener.len) ?? -1) > r) {
      // Find the next run with exact matching length (guaranteed to exist since lastRunByLen > r)
      let k = r + 1;
      while (runs[k].len !== opener.len) k++;
      codeSpans.push([opener.pos, runs[k].pos + runs[k].len]);
      r = k;
      continue;
    }

    // Unclosed inline code span: close only when non-empty content follows the opener
    const contentStart = opener.pos + opener.len;
    if (contentStart < tail.length) {
      if (closeInlineCode) {
        // Insert a separating space when content ends with a backtick so closing ticks do not merge
        const pad = tail[tail.length - 1] === '`' ? ' ' : '';
        tail += pad + '`'.repeat(opener.len);
      }
      // Protect everything inside the (now-closed or still-open) code span from further healing
      codeSpans.push([opener.pos, tail.length]);
    } else if (stripTrailing && closeInlineCode) {
      // Strip bare trailing backticks at EOF (e.g. ``Run ` `` or ``Run `` ``)
      tail = tail.slice(0, opener.pos);
    }
    break;
  }

  return { tail, codeSpans };
}

/**
 * Scans display math (`$$...$$`) and inline math (`$...$`) in `tail` in strictly
 * linear O(N) time, auto-closing an unclosed trailing math block/span and returning
 * protected math ranges so emphasis and HTML stripping do not corrupt TeX content.
 */
function scanAndHealMath(
  tail: string,
  codeSpans: Span[]
): { tail: string; mathSpans: Span[] } {
  if (!tail.includes('$')) return { tail, mathSpans: [] };

  const displaySpans: Span[] = [];

  // Step 1: Scan display math (`$$` multi-line and single-line blocks)
  if (tail.includes('$$')) {
    const lines = tail.split('\n');
    const lineStarts: number[] = [];
    let offset = 0;
    for (const line of lines) {
      lineStarts.push(offset);
      offset += line.length + 1;
    }

    let codeIdx = 0;
    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      const lineStart = lineStarts[li];
      const lineEnd = lineStart + line.length;

      // Skip `$$` lines whose start falls inside a protected inline code span
      while (codeIdx < codeSpans.length && codeSpans[codeIdx][1] <= lineStart) codeIdx++;
      if (codeIdx < codeSpans.length && lineStart >= codeSpans[codeIdx][0]) {
        continue;
      }

      // Multi-line `$$` fence line
      if (DISPLAY_MATH_FENCE_REGEX.test(line)) {
        let closeLi = -1;
        let closeCodeIdx = codeIdx;
        for (let j = li + 1; j < lines.length; j++) {
          const jStart = lineStarts[j];
          while (closeCodeIdx < codeSpans.length && codeSpans[closeCodeIdx][1] <= jStart) {
            closeCodeIdx++;
          }
          if (closeCodeIdx < codeSpans.length && jStart >= codeSpans[closeCodeIdx][0]) {
            continue;
          }
          if (DISPLAY_MATH_FENCE_REGEX.test(lines[j])) {
            closeLi = j;
            break;
          }
        }

        if (closeLi !== -1) {
          displaySpans.push([lineStart, lineStarts[closeLi] + lines[closeLi].length]);
          li = closeLi;
          continue;
        }

        // Unclosed multi-line display math at EOF
        const lastIdx = lines.length - 1;
        const lastLine = lines[lastIdx];
        const hasPartialCloser = lastIdx > li && PARTIAL_DISPLAY_MATH_CLOSE_REGEX.test(lastLine);
        const bodyEndLi = hasPartialCloser ? lastIdx - 1 : lastIdx;

        let hasBody = false;
        for (let j = li + 1; j <= bodyEndLi; j++) {
          if (lines[j].trim()) {
            hasBody = true;
            break;
          }
        }

        if (hasBody) {
          if (hasPartialCloser) {
            // Complete partial `\n$` closer into `\n$$`
            const dollarPos = tail.lastIndexOf('$');
            tail = tail.slice(0, dollarPos + 1) + '$' + tail.slice(dollarPos + 1);
          } else {
            tail += tail.endsWith('\n') ? '$$' : '\n$$';
          }
        }
        displaySpans.push([lineStart, tail.length]);
        return { tail, mathSpans: displaySpans };
      }

      // Single-line `$$...` display math (0–3 leading spaces)
      let lead = 0;
      while (lead < 4 && line[lead] === ' ') lead++;
      if (lead <= 3 && line.startsWith('$$', lead)) {
        let end = line.length;
        while (end > lead && (line[end - 1] === ' ' || line[end - 1] === '\t')) end--;
        const afterOpen = lead + 2;
        if (end > afterOpen) {
          if (end - lead > 4 && line.endsWith('$$', end)) {
            displaySpans.push([lineStart, lineEnd]);
            continue;
          }
          // Heal unclosed single-line display math on the final line
          if (li === lines.length - 1) {
            const absEnd = lineStart + end;
            const trailingWs = tail.slice(absEnd);
            const hasPartial = tail[absEnd - 1] === '$' && !isEscaped(tail, absEnd - 1);
            tail = tail.slice(0, absEnd) + (hasPartial ? '$' : '$$') + trailingWs;
            displaySpans.push([lineStart, tail.length]);
            return { tail, mathSpans: displaySpans };
          }
        }
      }
    }
  }

  // Step 2: Scan inline `$...$` math outside `codeSpans` and `displaySpans`
  const skip = mergeSkipSpans(codeSpans, displaySpans);
  const inlineSpans: Span[] = [];
  let spanIdx = 0;
  let i = 0;

  while (i < tail.length) {
    const start = tail.indexOf('$', i);
    if (start === -1) break;

    while (spanIdx < skip.length && skip[spanIdx][1] <= start) spanIdx++;
    if (spanIdx < skip.length && start >= skip[spanIdx][0]) {
      i = skip[spanIdx][1];
      continue;
    }

    if (isEscaped(tail, start)) {
      i = start + 1;
      continue;
    }

    // Skip `$$` runs so they never open single-`$` inline math
    if (tail[start + 1] === '$') {
      let runEnd = start + 2;
      while (runEnd < tail.length && tail[runEnd] === '$') runEnd++;
      i = runEnd;
      continue;
    }

    // Pandoc/GitHub opening rule: `$` must not be followed by whitespace or EOF
    if (start + 1 >= tail.length || isSpaceOrEdge(tail[start + 1])) {
      i = start + 1;
      continue;
    }

    // Find next unescaped `$`
    let close = -1;
    let search = start + 1;
    while (search < tail.length) {
      const next = tail.indexOf('$', search);
      if (next === -1) break;
      if (!isEscaped(tail, next)) {
        close = next;
        break;
      }
      search = next + 1;
    }

    if (close === -1) {
      // Unclosed inline math at EOF: trim trailing whitespace & dangling `\` so closing `$` is valid
      let coreEnd = tail.length;
      while (coreEnd > start + 1 && isSpaceOrEdge(tail[coreEnd - 1])) coreEnd--;
      let trailingWs = tail.slice(coreEnd);

      if (coreEnd > start + 1 && tail[coreEnd - 1] === '\\' && !isEscaped(tail, coreEnd - 1)) {
        coreEnd--;
        let wsStart = coreEnd;
        while (wsStart > start + 1 && isSpaceOrEdge(tail[wsStart - 1])) wsStart--;
        trailingWs = tail.slice(wsStart, coreEnd) + trailingWs;
        coreEnd = wsStart;
      }

      if (coreEnd > start + 1) {
        tail = tail.slice(0, coreEnd) + '$' + trailingWs;
      }
      inlineSpans.push([start, tail.length]);
      break;
    }

    // Check Pandoc/GitHub closing rules and ensure no protected span was crossed
    const nextChar = tail[close + 1];
    const crossesSkip = spanIdx < skip.length && skip[spanIdx][0] < close;
    if (
      crossesSkip ||
      nextChar === '$' ||
      (nextChar >= '0' && nextChar <= '9') ||
      isSpaceOrEdge(tail[close - 1])
    ) {
      i = start + 1;
      continue;
    }

    inlineSpans.push([start, close + 1]);
    i = close + 1;
  }

  return { tail, mathSpans: mergeSkipSpans(displaySpans, inlineSpans) };
}

/**
 * Scans `tail` outside `protectedSpans` to record completed link destination ranges
 * `(...)` and, when `neutralize` is true, safely neutralize trailing incomplete
 * links (`[label](url` -> `label`, plus `[label][ref` -> `label` under `stripTrailing`)
 * and strip incomplete images (`![alt](url` / `![alt` / `![alt]` / `![alt][ref` -> `""`).
 *
 * Security rationale:
 * - Never appends `)` to partial `[label](url` (prevents broken relative links like
 *   `href="java"` from `[click](java` and prevents `autolink` from linking partial URLs).
 * - Never auto-closes partial `![alt](url` or `![alt][ref` (prevents firing broken HTTP
 *   image requests on every streamed token).
 */
function scanAndNeutralizeLinks(
  tail: string,
  protectedSpans: Span[],
  linkMode: 'text' | 'strip' | 'keep',
  stripTrailing: boolean
): { tail: string; mutated: boolean; destSpans: Span[] } {
  const neutralize = linkMode !== 'keep';
  const stripLinks = linkMode === 'strip';
  const bracketStack: Array<{ start: number; labelStart: number; isImage: boolean }> = [];
  const destSpans: Span[] = [];
  let activeLink: {
    start: number;
    labelStart: number;
    labelEnd: number;
    parenStart: number;
    isImage: boolean;
    parenDepth: number;
  } | null = null;
  let activeRef: {
    start: number;
    labelStart: number;
    labelEnd: number;
    isImage: boolean;
  } | null = null;

  let spanIdx = 0;
  let i = 0;
  while (i < tail.length) {
    // Advance past any protected inline code or math span
    while (spanIdx < protectedSpans.length && protectedSpans[spanIdx][1] <= i) spanIdx++;
    if (spanIdx < protectedSpans.length && i >= protectedSpans[spanIdx][0]) {
      i = protectedSpans[spanIdx][1];
      continue;
    }

    const ch = tail[i];
    if (ch === '\\' && i + 1 < tail.length) {
      i += 2;
      continue;
    }

    if (ch === '[') {
      // Unescaped `[` invalidates an open reference label (CommonMark §4.7)
      activeRef = null;
      const isImage = i > 0 && tail[i - 1] === '!' && !isEscaped(tail, i - 1);
      bracketStack.push({ start: isImage ? i - 1 : i, labelStart: i + 1, isImage });
      i++;
      continue;
    }

    if (ch === ']') {
      if (activeRef) {
        activeRef = null;
        i++;
        continue;
      }
      if (bracketStack.length > 0) {
        const opener = bracketStack.pop()!;
        if (tail[i + 1] === '(') {
          activeLink = {
            start: opener.start,
            labelStart: opener.labelStart,
            labelEnd: i,
            parenStart: i + 1,
            isImage: opener.isImage,
            parenDepth: 1,
          };
          i += 2;
          continue;
        }
        // Track reference-style link/image tail (`![alt][ref` or `[label][ref`)
        if (tail[i + 1] === '[') {
          activeRef = {
            start: opener.start,
            labelStart: opener.labelStart,
            labelEnd: i,
            isImage: opener.isImage,
          };
          i += 2;
          continue;
        }
        // Strip a dangling `![alt]` at EOF right before `(` or `[` arrives
        if (neutralize && opener.isImage && i === tail.length - 1) {
          return { tail: tail.slice(0, opener.start), mutated: true, destSpans };
        }
      }
      i++;
      continue;
    }

    if (activeLink) {
      if (ch === '(') {
        activeLink.parenDepth++;
      } else if (ch === ')') {
        activeLink.parenDepth--;
        if (activeLink.parenDepth === 0) {
          destSpans.push([activeLink.parenStart, i + 1]);
          activeLink = null;
        }
      }
    }

    i++;
  }

  if (neutralize) {
    if (activeLink) {
      const replacement =
        activeLink.isImage || stripLinks
          ? ''
          : tail.slice(activeLink.labelStart, activeLink.labelEnd);
      return {
        tail: tail.slice(0, activeLink.start) + replacement,
        mutated: true,
        destSpans: destSpans.filter(([, end]) => end <= activeLink!.start),
      };
    }

    // Bug fix (always on for images): strip `![alt][ref`; opt-in for `[text][ref`
    if (activeRef && (activeRef.isImage || stripTrailing || stripLinks)) {
      const replacement =
        activeRef.isImage || stripLinks
          ? ''
          : tail.slice(activeRef.labelStart, activeRef.labelEnd);
      return {
        tail: tail.slice(0, activeRef.start) + replacement,
        mutated: true,
        destSpans: destSpans.filter(([, end]) => end <= activeRef!.start),
      };
    }

    // Strip an unclosed trailing `![alt...` image opener before `]` arrives
    for (let k = bracketStack.length - 1; k >= 0; k--) {
      if (bracketStack[k].isImage) {
        const imgStart = bracketStack[k].start;
        return {
          tail: tail.slice(0, imgStart),
          mutated: true,
          destSpans: destSpans.filter(([, end]) => end <= imgStart),
        };
      }
    }
  }

  return { tail, mutated: false, destSpans };
}

/**
 * Strips an incomplete trailing raw HTML tag fragment (`<scr`, `<a href="..."`,
 * `</div`, `<!--`) outside protected code/math spans. Never appends `>`.
 */
function stripIncompleteHtmlTag(tail: string, protectedSpans: Span[]): string {
  const minPos = protectedSpans.length > 0 ? protectedSpans[protectedSpans.length - 1][1] : 0;
  const lt = tail.lastIndexOf('<');
  if (
    lt >= minPos &&
    lt + 1 < tail.length &&
    !isEscaped(tail, lt) &&
    HTML_TAG_START_REGEX.test(tail[lt + 1]) &&
    tail.indexOf('>', lt + 1) === -1
  ) {
    return tail.slice(0, lt);
  }
  return tail;
}

/**
 * Strips incomplete trailing inline tokens at EOF outside `protectedSpans` when
 * `stripTrailing` is enabled: trailing unescaped `\`, bare `<`, partial HTML
 * entities (`&amp`, `&#12`, `&#x1f`), partial emoji shortcodes (`:smi`, `:+1`),
 * partial footnote refs (`[^1`, `[^`), and partial attribute blocks (`{.clas`, `{#id`).
 *
 * Scans backwards from EOF with zero backtracking to guarantee linear O(N) time.
 */
function stripIncompleteTrailingToken(tail: string, protectedSpans: Span[]): string {
  const minPos = protectedSpans.length > 0 ? protectedSpans[protectedSpans.length - 1][1] : 0;
  const len = tail.length;
  if (len <= minPos) return tail;

  const lastIdx = len - 1;
  const last = tail[lastIdx];

  // 1. Trailing unescaped backslash (`Hello \`) or bare `<` (`Hello <`)
  if ((last === '\\' || last === '<') && !isEscaped(tail, lastIdx)) {
    return tail.slice(0, lastIdx);
  }

  // 2. Partial HTML entity (`&amp`, `&#12`, `&#x1f`, `&#`, `&#x`)
  let idx = lastIdx;
  while (idx >= minPos && ENTITY_CHAR_REGEX.test(tail[idx])) idx--;
  if (
    idx >= minPos &&
    idx < lastIdx &&
    tail[idx] === '&' &&
    !isEscaped(tail, idx) &&
    PARTIAL_ENTITY_BODY_REGEX.test(tail.slice(idx + 1))
  ) {
    return tail.slice(0, idx);
  }

  // 3. Partial emoji shortcode (`:smi`, `:+1`) preceded by whitespace or start of block
  idx = lastIdx;
  while (idx >= minPos && EMOJI_CHAR_REGEX.test(tail[idx])) idx--;
  if (
    idx >= minPos &&
    idx < lastIdx &&
    tail[idx] === ':' &&
    (idx === 0 || isSpaceOrEdge(tail[idx - 1]))
  ) {
    return tail.slice(0, idx);
  }

  // 4. Partial footnote reference (`[^1`, `[^`)
  idx = lastIdx;
  while (idx >= minPos && tail[idx] !== ']' && tail[idx] !== '[' && !isSpaceOrEdge(tail[idx])) {
    idx--;
  }
  if (idx >= minPos && tail[idx] === '[' && tail[idx + 1] === '^' && !isEscaped(tail, idx)) {
    return tail.slice(0, idx);
  }

  // 5. Partial attribute block (`{.clas`, `{#my-id`)
  idx = lastIdx;
  while (idx >= minPos && tail[idx] !== '}' && tail[idx] !== '{' && tail[idx] !== '\n') {
    idx--;
  }
  if (
    idx >= minPos &&
    tail[idx] === '{' &&
    (tail[idx + 1] === '.' || tail[idx + 1] === '#') &&
    !isEscaped(tail, idx)
  ) {
    return tail.slice(0, idx);
  }

  return tail;
}

/**
 * Merges two sorted half-open span lists into a single sorted non-overlapping list of
 * ranges to skip during emphasis/strikethrough/mark/HTML scanning.
 * Coalesces adjacent (`curr[0] === prev[1]`) and overlapping spans without mutating inputs.
 */
function mergeSkipSpans(a: Span[], b: Span[]): Span[] {
  if (b.length === 0) return a;
  if (a.length === 0) return b;
  const combined = [...a, ...b].sort((x, y) => x[0] - y[0]);
  const merged: Span[] = [combined[0]];
  for (let i = 1; i < combined.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = combined[i];
    if (curr[0] <= prev[1]) {
      if (curr[1] > prev[1]) merged[merged.length - 1] = [prev[0], curr[1]];
    } else {
      merged.push(curr);
    }
  }
  return merged;
}

/**
 * Auto-closes unclosed emphasis (`**`, `__`, `*`, `_`, `***`), strikethrough
 * (`~~`), and optional mark (`==`) delimiters in `tail`, inserting closing markers
 * before trailing whitespace so right-flanking CommonMark rules hold.
 *
 * Bug fix: strips an unescaped trailing `\` before appending synthetic closing
 * delimiters so `**bold\` never becomes `**bold\**`.
 * When `stripTrailing` is enabled, also strips bare empty inline openers at EOF.
 */
function healEmphasisAndStrike(
  tail: string,
  skipSpans: Span[],
  healEmphasis: boolean,
  healStrike: boolean,
  healMark: boolean,
  stripTrailing: boolean
): string {
  // Split trailing whitespace so inserted closing delimiters remain right-flanking
  let coreEnd = tail.length;
  while (coreEnd > 0 && isSpaceOrEdge(tail[coreEnd - 1])) coreEnd--;
  if (coreEnd === 0) return tail;

  let coreTail = tail.slice(0, coreEnd);
  let trailingWs = tail.slice(coreEnd);

  const stack: DelimiterEntry[] = [];
  let bareTrailingOpenerStart = -1;
  let spanIdx = 0;
  let i = 0;

  while (i < coreTail.length) {
    while (spanIdx < skipSpans.length && skipSpans[spanIdx][1] <= i) spanIdx++;
    if (spanIdx < skipSpans.length && i >= skipSpans[spanIdx][0]) {
      i = skipSpans[spanIdx][1];
      continue;
    }

    const ch = coreTail[i];
    if (ch === '\\' && i + 1 < coreTail.length) {
      i += 2;
      continue;
    }

    if (ch !== '*' && ch !== '_' && ch !== '~' && ch !== '=') {
      i++;
      continue;
    }

    const start = i;
    while (i < coreTail.length && coreTail[i] === ch) i++;
    let runLen = i - start;

    if (ch === '~' || ch === '=') {
      const enabled = ch === '~' ? healStrike : healMark;
      if (runLen > 2) continue;
      if (!enabled) {
        // Under `stripTrailing`, still strip a bare trailing `==` at EOF even when `mark: false`
        if (
          ch === '=' &&
          stripTrailing &&
          trailingWs.length === 0 &&
          runLen === 2 &&
          i === coreTail.length &&
          isSpaceOrEdge(start > 0 ? coreTail[start - 1] : '')
        ) {
          bareTrailingOpenerStart = start;
        }
        continue;
      }
      // Single `~` or `=` only acts as a partial closer at EOF when matching opener is on top
      if (runLen === 1) {
        const top = stack[stack.length - 1];
        if (i !== coreTail.length || !top || top.char !== ch) continue;
      }
    } else {
      if (!healEmphasis || runLen > 3) continue;
    }

    const prev = start > 0 ? coreTail[start - 1] : '';
    const next = i < coreTail.length ? coreTail[i] : '';

    // Flanking rules: `_` cannot open/close intraword (or open directly after `/` in URLs)
    const canOpen =
      !isSpaceOrEdge(next) && (ch !== '_' || (!WORD_CHAR_REGEX.test(prev) && prev !== '/'));
    const canClose = !isSpaceOrEdge(prev) && (ch !== '_' || !WORD_CHAR_REGEX.test(next));

    // Step 1: Close matching delimiters on the stack (LIFO)
    if (canClose) {
      while (runLen > 0 && stack.length > 0) {
        const top = stack[stack.length - 1];
        if (top.char !== ch) break;

        if (runLen === top.len) {
          stack.pop();
          runLen = 0;
        } else if (runLen < top.len) {
          // Only partially consume an opener when this run cannot open an inner span
          // (e.g. `**bold*` at EOF or `***bold** and`), preserving `**a*b` -> `**a*b***`.
          if (!canOpen) {
            top.len -= runLen;
            runLen = 0;
          } else {
            break;
          }
        } else {
          // `runLen > top.len` (e.g. `***` closing inner `*` then outer `**`)
          runLen -= top.len;
          stack.pop();
        }
      }
    }

    // Step 2: Track bare trailing inline opener at EOF when `stripTrailing` is enabled
    if (
      stripTrailing &&
      trailingWs.length === 0 &&
      i === coreTail.length &&
      runLen > 0 &&
      !canClose &&
      (ch === '*' || ch === '_' || runLen === 2)
    ) {
      bareTrailingOpenerStart = start;
      continue;
    }

    // Step 3: Push any remaining left-flanking opener onto the stack
    if (runLen > 0 && canOpen) {
      stack.push({ char: ch, len: runLen, endPos: i });
    }
  }

  // Strip a bare trailing inline opener at EOF (e.g. `Hello **`, `Hello **bold *`)
  if (bareTrailingOpenerStart !== -1) {
    coreTail = coreTail.slice(0, bareTrailingOpenerStart);
    let trimmedEnd = coreTail.length;
    while (trimmedEnd > 0 && isSpaceOrEdge(coreTail[trimmedEnd - 1])) trimmedEnd--;
    trailingWs = coreTail.slice(trimmedEnd) + trailingWs;
    coreTail = coreTail.slice(0, trimmedEnd);
  }

  // Drop bare openers at EOF that have no content following them
  while (stack.length > 0 && stack[stack.length - 1].endPos >= coreTail.length) {
    stack.pop();
  }

  if (stack.length === 0) return coreTail + trailingWs;

  // Bug fix: strip an unescaped trailing `\` outside protected spans so it never escapes
  // the first synthetic closing delimiter (`Hello **bold\` -> `Hello **bold**`).
  if (
    coreTail.endsWith('\\') &&
    !isEscaped(coreTail, coreTail.length - 1) &&
    (skipSpans.length === 0 || skipSpans[skipSpans.length - 1][1] < coreTail.length)
  ) {
    coreTail = coreTail.slice(0, -1);
    let trimmedEnd = coreTail.length;
    while (trimmedEnd > 0 && isSpaceOrEdge(coreTail[trimmedEnd - 1])) trimmedEnd--;
    trailingWs = coreTail.slice(trimmedEnd) + trailingWs;
    coreTail = coreTail.slice(0, trimmedEnd);

    while (stack.length > 0 && stack[stack.length - 1].endPos >= coreTail.length) {
      stack.pop();
    }
    if (stack.length === 0) return coreTail + trailingWs;
  }

  let closing = '';
  for (let k = stack.length - 1; k >= 0; k--) {
    closing += stack[k].char.repeat(stack[k].len);
  }

  return coreTail + closing + trailingWs;
}

/**
 * Completes partial/unclosed Markdown syntax in the active trailing block so
 * progressive LLM/AI streams render smoothly without flashing raw delimiters,
 * broken relative links, premature image fetches, or partial HTML tags.
 *
 * Call this on every streaming frame before `md.render(...)`, then render the
 * raw unhealed buffer once the stream finishes.
 *
 * **Supported syntax:**
 * - Unclosed inline code spans (`` `code `` -> `` `code` ``, `` ``a `b` `` -> `` ``a `b` `` ``)
 * - Unclosed bold and italic delimiters (`**bold`, `__bold`, `*em`, `_em`, `***both`,
 *   partial closers like `**bold*` -> `**bold**`, and nested `**bold *em` -> `**bold *em***`)
 * - Unclosed GFM strikethrough (`~~old` -> `~~old~~`, `~~old~` -> `~~old~~`)
 * - Opt-in `mark: true` (`==hi` -> `==hi==`, `==hi=` -> `==hi==`) and `math: true`
 *   (`$$\nE = mc^2` -> `$$\nE = mc^2\n$$`, `$a + *b` -> `$a + *b$`)
 * - Safe neutralization of incomplete trailing links (`[label](https://ex` -> `label`,
 *   never auto-closing `)`) and images (`![alt](https://ex` / `![alt` / `![alt][ref` -> `""`)
 * - Safe stripping of incomplete trailing raw HTML tags (`<scr`, `<a href="..."`,
 *   never auto-closing `>`)
 * - Opt-in `stripTrailing: true` for bare `<`, partial HTML entities (`&amp`, `&#12`,
 *   `&#x1f`), partial emoji shortcodes (`:smi`), partial attribute blocks (`{.clas`),
 *   partial footnote refs (`[^1`), trailing `\`, bare empty inline openers, unclosed
 *   `[text][ref` ref-link tails, and partial closing code-fence lines (`\n`` `)
 * - Automatic pass-through inside open fenced code blocks (```` ``` ```` / `~~~`)
 *   and strict scoping to the trailing block after the last blank line
 *
 * **Not supported:**
 * - Stateful block caching or incremental DOM diffing -> planned for Phase 2 (`createMarkdownStream`)
 * - Partial GFM table header/delimiter synthesis (TinyMarkdown's `tables` module already streams partial body rows natively)
 * - Auto-closing raw HTML tags or partial link/image URLs (intentionally disabled for security)
 * - Block-level marker suppression for dangling `###`, `- `, or `>` shells
 *
 * Example:
 * ```ts
 * import { tinyMarkdownGfmSafe } from 'tinymkdown';
 * import { completePartialMarkdown } from 'tinymkdown/streaming';
 *
 * // While streaming:
 * const html = tinyMarkdownGfmSafe.render(completePartialMarkdown('Hello **world'));
 * // '<p>Hello <strong>world</strong></p>'
 * ```
 *
 * @param markdown - Partial Markdown buffer accumulated so far from a stream
 * @param options - Optional flags to toggle individual healing passes
 * @returns Healed Markdown safe to pass to any TinyMarkdown parser instance
 */
export function completePartialMarkdown(
  markdown: string,
  options: CompletePartialMarkdownOptions = {}
): string {
  if (!markdown) return markdown;

  const {
    inlineCode = true,
    emphasis = true,
    strikethrough = true,
    links = true,
    incompleteLinks,
    incompleteHtml = true,
    stripTrailing = false,
    incompleteTables,
    incompleteHeadings,
    incompleteTaskLists,
    incompleteAlerts,
    incompleteSetext,
    mark = false,
    math = false,
  } = options;

  const linkMode: 'text' | 'strip' | 'keep' = incompleteLinks ?? (links ? 'text' : 'keep');
  const defaultBlockMode = stripTrailing ? 'strip' : 'keep';
  const stripTables = (incompleteTables ?? defaultBlockMode) === 'strip';
  const stripHeadings = (incompleteHeadings ?? defaultBlockMode) === 'strip';
  const stripTaskLists = (incompleteTaskLists ?? defaultBlockMode) === 'strip';
  const stripAlerts = (incompleteAlerts ?? defaultBlockMode) === 'strip';
  const stripSetext = (incompleteSetext ?? defaultBlockMode) === 'strip';

  // Step 1: Never mutate content inside an open fenced code block (except stripping a
  // partial closing fence line like `\n`` ` when `stripTrailing` is enabled)
  const openFence = getOpenFence(markdown);
  if (openFence) {
    return stripTrailing ? stripPartialClosingFenceLine(markdown, openFence) : markdown;
  }

  // Step 2: Scope healing linearly to the active trailing block after the last blank line
  const tailStart = findTrailingBlockStart(markdown);
  const prefix = tailStart > 0 ? markdown.slice(0, tailStart) : '';
  let tail = tailStart > 0 ? markdown.slice(tailStart) : markdown;
  if (!tail) return markdown;

  // Step 2b: Apply opt-in block-level incomplete syntax strippers on the trailing block
  if (stripAlerts) {
    tail = stripIncompleteAlertOrContainer(tail);
    if (!tail) return prefix;
  }
  if (stripHeadings) {
    tail = stripIncompleteHeading(tail);
    if (!tail) return prefix;
  }
  if (stripTaskLists) {
    tail = stripIncompleteTaskList(tail);
    if (!tail) return prefix;
  }
  if (stripSetext) {
    tail = stripIncompleteSetext(tail);
    if (!tail) return prefix;
  }
  if (stripTables) {
    tail = stripIncompleteTable(tail);
    if (!tail) return prefix;
  }

  // Step 3: Scan and optionally close unclosed inline code spans (and opt-in math) first
  let { tail: codeHealedTail, codeSpans } = scanAndHealInlineCode(tail, inlineCode, stripTrailing);
  tail = codeHealedTail;

  let protectedSpans = codeSpans;
  if (math) {
    const mathResult = scanAndHealMath(tail, codeSpans);
    tail = mathResult.tail;
    protectedSpans = mergeSkipSpans(codeSpans, mathResult.mathSpans);
  }

  // Step 4: Neutralize incomplete trailing links/images and collect completed link destinations
  const linkResult = scanAndNeutralizeLinks(tail, protectedSpans, linkMode, stripTrailing);
  tail = linkResult.tail;
  if (linkResult.mutated) {
    // Re-index protected spans on the shortened tail (label shifted left by 1 when `[` was removed)
    ({ tail, codeSpans } = scanAndHealInlineCode(tail, inlineCode, stripTrailing));
    protectedSpans = codeSpans;
    if (math) {
      const mathResult = scanAndHealMath(tail, codeSpans);
      tail = mathResult.tail;
      protectedSpans = mergeSkipSpans(codeSpans, mathResult.mathSpans);
    }
  }

  // Step 5: Strip any incomplete trailing raw HTML tag fragment (and opt-in trailing tokens)
  if (incompleteHtml) {
    tail = stripIncompleteHtmlTag(tail, protectedSpans);
  }
  if (stripTrailing) {
    tail = stripIncompleteTrailingToken(tail, protectedSpans);
  }

  // Step 6: Auto-close unclosed emphasis, strikethrough, and opt-in mark delimiters
  if (emphasis || strikethrough || mark || stripTrailing) {
    const skipSpans = mergeSkipSpans(protectedSpans, linkResult.destSpans);
    tail = healEmphasisAndStrike(tail, skipSpans, emphasis, strikethrough, mark, stripTrailing);
  }

  return prefix + tail;
}

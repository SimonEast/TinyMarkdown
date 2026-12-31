import type { IRTuple, ParseContext, Plugin } from '../types';
import { escapeHtml, recoverRawGap } from '../utils';

/**
 * Configuration options for the {@link codeAnnotations} plugin.
 */
export interface CodeAnnotationsOptions {
  /**
   * Show line numbers by default on fenced code blocks.
   * Individual fences can override this with `:line-numbers`, `:line-numbers=N`, or `:no-line-numbers`.
   * @default false
   */
  lineNumbers?: boolean;
}

/**
 * Matches a candidate opening fence of a code block (3 or more backticks or tildes).
 *
 * Subpattern breakdown:
 * - ^( {0,3}): Optional 0–3 leading ASCII spaces (opening fence indent).
 * - (`{3,}|~{3,}): Captures the fence delimiter run.
 * - [ \t]*(.*)$: Captures the trimmed info string.
 */
const OPEN_FENCE_REGEX = /^( {0,3})(`{3,}|~{3,})[ \t]*(.*)$/;

/**
 * Matches a closing fence line for an active open code block.
 */
const CLOSE_FENCE_REGEX = /^ {0,3}(`+|~+)[ \t]*$/;

/**
 * Matches a trailing magic-comment directive starting at `[!code `.
 * Anchored at both ends against a short substring returned by `lastIndexOf('[!code ')`
 * for guaranteed linear-time O(N) execution.
 */
const DIRECTIVE_REGEX =
  /^\[!code[ \t]+(highlight|focus(?::(\d+))?|\+\+|--|warning|error)\][ \t]*(?:\*\/|-->)?[ \t]*$/;

/**
 * Matches a single comma-separated highlight entry (`N` or `A-B`).
 */
const RANGE_ITEM_REGEX = /^(\d+)(?:-(\d+))?$/;

const MAX_LINE_NUMBER_START = 1_000_000;
const DIRECTIVE_MARKER = '[!code ';
const COMMENT_OPENERS = ['<!--', '//', '/*', '#'];

interface ParsedFenceInfo {
  safeLang: string;
  rangeSpec: string;
  showLineNumbers: boolean;
  lineNumberStart: number;
  title: string;
  hasAnnotation: boolean;
}

/**
 * Parses a fenced code block's info string for language token, `{ranges}`,
 * `:line-numbers`/`:no-line-numbers`/`:line-numbers=N`, and bracketed `[title]`.
 */
function parseFenceInfo(info: string, defaultLineNumbers: boolean): ParsedFenceInfo {
  const firstTokenEnd = info.search(/[ \t]/);
  const firstToken = firstTokenEnd === -1 ? info : info.slice(0, firstTokenEnd);
  let rest = firstTokenEnd === -1 ? '' : info.slice(firstTokenEnd).trimStart();

  // Extract language token before `{` or `:line-numbers`/`:no-line-numbers`
  const langCutoff = firstToken.search(/[{:]/);
  const rawLang = langCutoff === -1 ? firstToken : firstToken.slice(0, langCutoff);
  if (langCutoff !== -1) {
    rest = firstToken.slice(langCutoff) + (rest ? ' ' + rest : '');
  }

  // Truncate at `&` before filtering so HTML entity payloads (CVE-2025-66400) yield clean `language-js`
  const safeLang = rawLang.split('&', 1)[0].replace(/[^a-zA-Z0-9_+#.;-]/g, '');

  let rangeSpec = '';
  let showLineNumbers = defaultLineNumbers;
  let lineNumberStart = 1;
  let title = '';
  let hasAnnotation = defaultLineNumbers;

  // Extract optional `{...}` highlight specification (attached or space-separated)
  const braceStart = rest.indexOf('{');
  if (braceStart !== -1) {
    const braceEnd = rest.indexOf('}', braceStart + 1);
    if (braceEnd !== -1) {
      rangeSpec = rest.slice(braceStart + 1, braceEnd).trim();
      if (rangeSpec) hasAnnotation = true;
      rest = `${rest.slice(0, braceStart)} ${rest.slice(braceEnd + 1)}`;
    }
  }

  // Extract optional `[title]` header
  const bracketStart = rest.indexOf('[');
  if (bracketStart !== -1) {
    const bracketEnd = rest.indexOf(']', bracketStart + 1);
    if (bracketEnd !== -1) {
      title = rest.slice(bracketStart + 1, bracketEnd).trim();
      if (title) hasAnnotation = true;
      rest = `${rest.slice(0, bracketStart)} ${rest.slice(bracketEnd + 1)}`;
    }
  }

  // Parse `:no-line-numbers` / `:line-numbers` / `:line-numbers=N` tokens
  for (const token of rest.split(/[ \t]+/)) {
    if (token === ':no-line-numbers') {
      showLineNumbers = false;
      hasAnnotation = true;
    } else if (token === ':line-numbers') {
      showLineNumbers = true;
      lineNumberStart = 1;
      hasAnnotation = true;
    } else if (token.startsWith(':line-numbers=')) {
      const parsed = Number.parseInt(token.slice(':line-numbers='.length), 10);
      showLineNumbers = true;
      lineNumberStart =
        Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, MAX_LINE_NUMBER_START) : 1;
      hasAnnotation = true;
    }
  }

  return { safeLang, rangeSpec, showLineNumbers, lineNumberStart, title, hasAnnotation };
}

/**
 * Expands a 1-indexed inclusive highlight specification (e.g. `1,4,6-8`) into a bounded
 * set of 0-indexed line indices in O(lineCount) worst-case time.
 */
function expandHighlightRanges(spec: string, lineCount: number): Set<number> {
  const result = new Set<number>();
  if (!spec || lineCount <= 0) return result;

  for (const part of spec.split(',')) {
    const m = part.trim().match(RANGE_ITEM_REGEX);
    if (!m) continue;
    const rawStart = Number.parseInt(m[1], 10);
    const rawEnd = m[2] !== undefined ? Number.parseInt(m[2], 10) : rawStart;
    if (!Number.isFinite(rawStart) || !Number.isFinite(rawEnd) || rawStart > rawEnd) continue;

    // Clamp to actual line count so inputs like `{1-999999999}` run in O(lineCount) time
    const start = Math.max(1, rawStart);
    const end = Math.min(lineCount, rawEnd);
    for (let lineNum = start; lineNum <= end; lineNum++) {
      result.add(lineNum - 1);
    }
  }
  return result;
}

interface ParsedDirective {
  cleanedLine: string;
  directive: string;
  focusCount?: number;
}

/**
 * Extracts and strips a trailing magic comment (`//`, `#`, `/* ... *\/`, `<!-- ... -->`)
 * wrapping `[!code ...]` in guaranteed linear time O(N).
 */
function stripMagicComment(line: string): ParsedDirective | null {
  const idx = line.lastIndexOf(DIRECTIVE_MARKER);
  if (idx === -1) return null;

  const match = line.slice(idx).match(DIRECTIVE_REGEX);
  if (!match) return null;

  // Trim horizontal whitespace immediately preceding `[!code ...]` to locate comment opener
  let openerEnd = idx;
  while (openerEnd > 0 && (line[openerEnd - 1] === ' ' || line[openerEnd - 1] === '\t')) {
    openerEnd--;
  }

  let opener = '';
  for (const candidate of COMMENT_OPENERS) {
    if (openerEnd >= candidate.length && line.slice(openerEnd - candidate.length, openerEnd) === candidate) {
      opener = candidate;
      break;
    }
  }
  if (!opener) return null;

  let codeEnd = openerEnd - opener.length;
  while (codeEnd > 0 && (line[codeEnd - 1] === ' ' || line[codeEnd - 1] === '\t')) {
    codeEnd--;
  }

  const rawDirective = match[1];
  const focusCount = match[2] !== undefined ? Number.parseInt(match[2], 10) : undefined;
  return {
    cleanedLine: line.slice(0, codeEnd),
    directive: rawDirective.startsWith('focus') ? 'focus' : rawDirective,
    focusCount,
  };
}

/**
 * Renders an annotated fenced code block into a shielded raw `div` IR tuple.
 */
function renderAnnotatedBlock(
  info: ParsedFenceInfo,
  rawLines: string[],
  fenceIndent: number
): IRTuple {
  const lines =
    fenceIndent > 0
      ? rawLines.map((l) => l.replace(/^ +/, (m) => m.slice(fenceIndent)))
      : rawLines;

  const highlighted = expandHighlightRanges(info.rangeSpec, lines.length);
  const lineFlags = lines.map((_, i) => ({
    highlighted: highlighted.has(i),
    focused: false,
    diffAdd: false,
    diffRemove: false,
    warning: false,
    error: false,
  }));

  let hasFocused = false;
  let hasDiff = false;

  const cleanedLines = lines.map((line, i) => {
    let current = line;
    // Strip trailing magic comment directives (bounded: `current` strictly shrinks)
    let parsed = stripMagicComment(current);
    while (parsed) {
      current = parsed.cleanedLine;
      const flags = lineFlags[i];
      if (parsed.directive === 'highlight') {
        flags.highlighted = true;
      } else if (parsed.directive === 'warning') {
        flags.highlighted = true;
        flags.warning = true;
      } else if (parsed.directive === 'error') {
        flags.highlighted = true;
        flags.error = true;
      } else if (parsed.directive === '++') {
        flags.diffAdd = true;
        hasDiff = true;
      } else if (parsed.directive === '--') {
        flags.diffRemove = true;
        hasDiff = true;
      } else if (parsed.directive === 'focus') {
        hasFocused = true;
        const count =
          parsed.focusCount !== undefined && Number.isFinite(parsed.focusCount) && parsed.focusCount > 0
            ? Math.min(parsed.focusCount, lines.length - i)
            : 1;
        for (let offset = 0; offset < count; offset++) {
          lineFlags[i + offset].focused = true;
        }
      }
      parsed = stripMagicComment(current);
    }
    return current;
  });

  const codeHtml = cleanedLines
    .map((line, i) => {
      const f = lineFlags[i];
      const cls = ['line'];
      if (f.highlighted) cls.push('highlighted');
      if (f.warning) cls.push('warning');
      if (f.error) cls.push('error');
      if (f.diffAdd) cls.push('diff', 'add');
      if (f.diffRemove) cls.push('diff', 'remove');
      if (f.focused) cls.push('focused');
      return `<span class="${cls.join(' ')}">${escapeHtml(line)}</span>`;
    })
    .join('\n');

  const langAttr = info.safeLang ? ` class="language-${info.safeLang}"` : '';
  const titleHtml = info.title ? `<div class="vp-code-title">${escapeHtml(info.title)}</div>` : '';
  const numbersHtml = info.showLineNumbers
    ? `<div class="line-numbers-wrapper" aria-hidden="true">${cleanedLines
        .map((_, i) => `<span class="line-number">${info.lineNumberStart + i}</span><br>`)
        .join('')}</div>`
    : '';

  const bodyHtml = cleanedLines.length > 0 ? `${codeHtml}\n` : '';
  const preHtml = `<pre><code${langAttr}>${bodyHtml}</code></pre>`;
  const innerHtml = info.showLineNumbers
    ? `${titleHtml}<div class="vp-code-content">${numbersHtml}${preHtml}</div>`
    : `${titleHtml}${preHtml}`;

  const wrapperClasses = ['vp-code-block'];
  if (info.showLineNumbers) wrapperClasses.push('line-numbers-mode');
  if (hasFocused) wrapperClasses.push('has-focused-lines');
  if (hasDiff) wrapperClasses.push('has-diff');

  return ['div', innerHtml, { class: wrapperClasses.join(' ') }, true];
}

/**
 * Returns `true` if any line inside a fenced code block contains a recognized magic comment.
 */
function hasAnyMagicComment(lines: string[]): boolean {
  return lines.some((l) => stripMagicComment(l) !== null);
}

/**
 * Scans `p` tuples for fenced code blocks with VitePress annotations, titles, line numbers,
 * or magic comments. Plain unannotated blocks pass through untouched for `codeBlocks` (priority 20).
 */
function parseCodeAnnotations(
  blocks: IRTuple[],
  defaultLineNumbers: boolean,
  context?: ParseContext
): IRTuple[] {
  const result: IRTuple[] = [];
  const raw = context?.raw;
  let rawPos = 0;

  let inFence = false;
  let fenceIndent = 0;
  let fenceChar = '';
  let fenceLength = 0;
  let fenceInfo: ParsedFenceInfo | null = null;
  let fenceOpenLine = '';
  let fenceCloseLine = '';
  let codeLines: string[] = [];
  let plainBuffer: IRTuple[] = [];
  let currentP: string[] = [];

  const flushP = () => {
    if (currentP.length > 0) {
      result.push(['p', currentP.join('\n')]);
      currentP = [];
    }
  };

  const resetFence = () => {
    inFence = false;
    fenceIndent = 0;
    fenceChar = '';
    fenceLength = 0;
    fenceInfo = null;
    fenceOpenLine = '';
    fenceCloseLine = '';
    codeLines = [];
    plainBuffer = [];
  };

  const flushFence = (closed: boolean) => {
    if (!fenceInfo) {
      resetFence();
      return;
    }

    const shouldClaim = fenceInfo.hasAnnotation || hasAnyMagicComment(codeLines);
    if (shouldClaim) {
      result.push(renderAnnotatedBlock(fenceInfo, codeLines, fenceIndent));
    } else if (plainBuffer.length > 0) {
      // Multi-block plain fence: emit original tuples untouched so `codeBlocks` keeps exact blank gaps
      result.push(...plainBuffer);
    } else {
      // Single-block plain fence: push original lines back into `currentP`
      currentP.push(fenceOpenLine, ...codeLines);
      if (closed && fenceCloseLine) currentP.push(fenceCloseLine);
    }

    resetFence();
  };

  for (const block of blocks) {
    const [tag, content] = block;
    if (tag !== 'p' || typeof content !== 'string') {
      if (inFence) flushFence(false);
      flushP();
      result.push(block);
      continue;
    }

    let gapLines: string[];
    [gapLines, rawPos] = recoverRawGap(raw, content, rawPos, inFence);

    if (inFence) {
      codeLines.push(...gapLines);
    }

    const lines = content.split('\n');
    let blockStartedPlainFence = false;
    let blockHasAnnotatedFence = false;

    // Fast path: if we are inside a fence spanning multiple `p` tuples, track whether it closes
    if (inFence) {
      let closedAt = -1;
      for (let i = 0; i < lines.length; i++) {
        const cm = lines[i].match(CLOSE_FENCE_REGEX);
        if (cm && cm[1][0] === fenceChar && cm[1].length >= fenceLength) {
          closedAt = i;
          break;
        }
      }
      if (closedAt === -1) {
        codeLines.push(...lines);
        if (plainBuffer.length > 0) plainBuffer.push(block);
        continue;
      }
      codeLines.push(...lines.slice(0, closedAt));
      fenceCloseLine = lines[closedAt];
      if (plainBuffer.length > 0 && fenceInfo && !(fenceInfo.hasAnnotation || hasAnyMagicComment(codeLines))) {
        // Multi-block plain fence ends cleanly in this block
        const restLines = lines.slice(closedAt + 1);
        if (restLines.length === 0) {
          plainBuffer.push(block);
          result.push(...plainBuffer);
          resetFence();
          continue;
        }
        // Only the prefix belongs to the plain fence; flush prefix then scan remaining lines
        plainBuffer.push(['p', lines.slice(0, closedAt + 1).join('\n')]);
        result.push(...plainBuffer);
        resetFence();
        for (const line of restLines) currentP.push(line);
        flushP();
        continue;
      }
      flushFence(true);
      for (const line of lines.slice(closedAt + 1)) {
        currentP.push(line);
      }
      flushP();
      continue;
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (inFence) {
        const cm = line.match(CLOSE_FENCE_REGEX);
        if (cm && cm[1][0] === fenceChar && cm[1].length >= fenceLength) {
          fenceCloseLine = line;
          const willClaim =
            fenceInfo !== null && (fenceInfo.hasAnnotation || hasAnyMagicComment(codeLines));
          if (willClaim) blockHasAnnotatedFence = true;
          flushFence(true);
        } else {
          codeLines.push(line);
        }
      } else {
        const match = line.match(OPEN_FENCE_REGEX);
        // CommonMark §4.5: backtick opening fences cannot contain backticks in their info string
        if (match && !(match[2][0] === '`' && match[3].includes('`'))) {
          const parsedInfo = parseFenceInfo(match[3], defaultLineNumbers);
          if (parsedInfo.hasAnnotation) {
            flushP();
            blockHasAnnotatedFence = true;
          }
          inFence = true;
          fenceIndent = match[1].length;
          fenceChar = match[2][0];
          fenceLength = match[2].length;
          fenceInfo = parsedInfo;
          fenceOpenLine = line;
          fenceCloseLine = '';
          codeLines = [];
          plainBuffer = [];
          if (!parsedInfo.hasAnnotation && currentP.length === 0 && i === 0) {
            blockStartedPlainFence = true;
          }
        } else {
          currentP.push(line);
        }
      }
    }

    if (inFence) {
      if (blockStartedPlainFence && !fenceInfo?.hasAnnotation) {
        // Defer emitting the plain fence until it closes so magic comments in later blocks can still claim it
        plainBuffer.push(block);
      } else if (!fenceInfo?.hasAnnotation && currentP.length > 0) {
        // Keep any preceding paragraph lines alongside the open fence
        plainBuffer.push(['p', currentP.join('\n') + '\n' + [fenceOpenLine, ...codeLines].join('\n')]);
        currentP = [];
      }
    } else if (!blockHasAnnotatedFence && currentP.length === lines.length) {
      result.push(block);
      currentP = [];
    } else {
      flushP();
    }
  }

  if (inFence) flushFence(false);
  return result;
}

/**
 * VitePress-style fenced code block annotations plugin module (opt-in).
 * Enhances fenced code blocks (` ``` ` or `~~~`) with line highlighting, line numbers,
 * bracketed titles, and magic comments (`highlight`, `focus`, `focus:N`, `++`, `--`,
 * `warning`, `error`).
 *
 * Runs at block priority `19` (and `27.5` inside blockquotes), claiming only blocks
 * with annotations, titles, line numbers, or magic comments (or all fenced blocks when
 * `lineNumbers: true`). Plain fenced blocks pass through untouched to `codeBlocks` (`20`).
 *
 * **Supported syntax:**
 * - Line highlighting in info string: `` ```js{4} ``, `` ```js{1,4,6-8} ``, `` ```ts {1,3-5} ``, `` ```{2} `` (1-indexed inclusive, DoS-safe clamped)
 * - Line numbers: `:line-numbers`, `:line-numbers=N`, `:no-line-numbers` (overriding `options.lineNumbers`)
 * - Bracketed titles: `` ```js [config.js] `` → `<div class="vp-code-title">config.js</div>` (HTML-escaped)
 * - Magic comments (`//`, `#`, `/* ... *\/`, `<!-- ... -->`), stripped from rendered code:
 *   - `[!code highlight]` → `.line.highlighted`
 *   - `[!code focus]` / `[!code focus:N]` → `.line.focused` and `.has-focused-lines` on wrapper
 *   - `[!code ++]` / `[!code --]` → `.line.diff.add` / `.line.diff.remove` and `.has-diff` on wrapper
 *   - `[!code warning]` / `[!code error]` → `.line.highlighted.warning` / `.line.highlighted.error`
 * - Annotated fenced blocks nested inside `blockquotes`, blank lines inside fences, and unclosed fences at EOF
 *
 * **Not supported:**
 * - Plain unannotated fenced code blocks when `lineNumbers` is `false` → handled by `codeBlocks`
 * - 4-space or tab-indented code blocks → use `indentedCodeBlocks`
 * - Inline backtick code spans (`` `code` ``) → use `inlineCode`
 * - Syntax highlighting tokenization (emits `class="language-..."` for external highlighters)
 * - Tabbed code groups (`::: code-group`) → handled separately
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, codeAnnotations, codeBlocks } from 'tinymkdown';
 * const md = tinyMarkdown(codeAnnotations(), codeBlocks);
 * md('```js{1} [demo.js]\nconst x = 1;\nconst y = 2;\n```').html();
 * ```
 */
export function codeAnnotations(options: CodeAnnotationsOptions = {}): Plugin {
  const defaultLineNumbers = Boolean(options.lineNumbers);
  return [
    {
      id: 'codeAnnotations',
      phase: 'block',
      priority: 19,
      transform: (blocks, context) => parseCodeAnnotations(blocks, defaultLineNumbers, context),
    },
    {
      id: 'codeAnnotations',
      phase: 'block',
      priority: 27.5,
      // Omit `context` on the post-blockquote pass: stripped blockquote text no longer aligns
      // with `context.raw`, so blank `>` gaps cleanly fall back to a single empty line.
      transform: (blocks) =>
        blocks.some(([tag]) => tag === 'blockquote')
          ? parseCodeAnnotations(blocks, defaultLineNumbers)
          : blocks,
    },
  ];
}

import type { IRTuple, Plugin } from '../types';
import { escapeHtml, isEscaped } from '../utils';

/**
 * Configuration options for the opt-in `math` plugin.
 */
export type MathOptions = {
  /**
   * Optional custom TeX-to-HTML renderer callback (e.g. `katex.renderToString` or MathJax).
   * Receives the raw TeX source string and `displayMode` (`true` for `$$...$$` display blocks,
   * `false` for `$...$` inline math).
   *
   * @security **TRUSTED OUTPUT REQUIRED.** When a custom `render` callback is supplied,
   * TinyMarkdown inserts its returned HTML verbatim (bypassing default `escapeHtml()`).
   * Callers are responsible for ensuring `render()` returns trusted, sanitized HTML
   * (for example, `katex.renderToString(tex, { displayMode, trust: false })`).
   * In default mode (when `render` is omitted), TinyMarkdown always HTML-escapes the
   * TeX content via `escapeHtml()`, making XSS impossible.
   */
  render?: (tex: string, displayMode: boolean) => string;

  /**
   * When `true` and no custom `render` callback is provided, wraps the HTML-escaped TeX
   * in `\(...\)` for inline math and `\[...\]` for display math for drop-in compatibility
   * with client-side MathJax or KaTeX auto-render scripts.
   * (default: `false`)
   */
  delimiters?: boolean;

  /**
   * CSS class prefix applied to emitted math wrapper elements:
   * `<span class="{prefix} {prefix}-inline">` and `<div class="{prefix} {prefix}-display">`.
   * Must match `/^[a-zA-Z0-9_-]+$/` to prevent HTML attribute injection; invalid values throw a `TypeError`.
   * (default: `'math'`)
   */
  classPrefix?: string;
};

/**
 * Validates `classPrefix` to prevent attribute breakout or whitespace injection.
 *
 * Subpattern breakdown:
 * - ^ ... $: Anchors the entire string so no disallowed characters can appear at either end.
 * - [a-zA-Z0-9_-]+: One or more safe ASCII CSS identifier characters.
 */
const VALID_CLASS_PREFIX = /^[a-zA-Z0-9_-]+$/;

/**
 * Matches a standalone `$$` display-math fence line (0–3 leading ASCII spaces so
 * 4-space indented code blocks remain untouched for `indentedCodeBlocks`).
 *
 * Subpattern breakdown:
 * - ^ {0,3}: Optional 0 to 3 leading ASCII spaces.
 * - \$\$: Literal double-dollar fence delimiter.
 * - [ \t]*$: Optional trailing spaces or tabs through end of line.
 */
const DISPLAY_FENCE_LINE = /^ {0,3}\$\$[ \t]*$/;

/**
 * Extracts the TeX body from a single-line `$$...$$` display block (0–3 leading ASCII spaces,
 * non-empty trimmed body, and no unescaped interior `$$` so `$$a$$ and $$b$$` stays literal).
 */
function extractSingleLineDisplay(line: string): string | null {
  // Step 1: Allow 0–3 leading ASCII spaces (4+ spaces belong to `indentedCodeBlocks`)
  let lead = 0;
  while (lead < 4 && line[lead] === ' ') lead++;
  if (lead > 3 || !line.startsWith('$$', lead)) return null;

  // Step 2: Trim trailing horizontal whitespace and verify closing `$$`
  let end = line.length;
  while (end > lead && (line[end - 1] === ' ' || line[end - 1] === '\t')) end--;
  if (end - lead <= 4 || !line.endsWith('$$', end)) return null;

  const body = line.slice(lead + 2, end - 2);
  if (!body.trim()) return null;

  // Step 3: Reject unescaped interior `$$` (e.g. `$$a$$ and $$b$$` on one line)
  let pos = body.indexOf('$$');
  while (pos !== -1) {
    if (!isEscaped(body, pos)) return null;
    pos = body.indexOf('$$', pos + 2);
  }

  return body;
}

/**
 * Opt-in TeX math plugin module (`$...$` inline and `$$...$$` display blocks).
 *
 * Zero-dependency by default: emits HTML-escaped TeX inside `<span class="math math-inline">`
 * and `<div class="math math-display">` elements ready for client-side KaTeX/MathJax
 * auto-rendering, or invokes an optional `render(tex, displayMode)` callback for direct
 * server-side / synchronous rendering.
 *
 * Protects math internals from Markdown inline parsers (`_`, `*`, `**`, `~`, `\`, `<`, `>`,
 * typography) via Phase-3 `context.stash()` at inline priority `12` (after `inlineCode` at `10`,
 * before `htmlWhitelist`/`htmlUnrestricted` at `15` and `BACKSLASH_ESCAPE_HOOK` at `20`), and
 * parses display math blocks at block priority `28.5` (after `codeBlocks` at `20`/`28` and
 * `blockquotes` at `25`, before `headings` at `30`).
 *
 * **Supported syntax:**
 * - Multi-line display math blocks: `$$\n...\n$$` (0–3 leading spaces, within a paragraph or blockquote) → `<div class="math math-display">...</div>`
 * - Single-line display math blocks on their own line: `$$E = mc^2$$` → `<div class="math math-display">E = mc^2</div>`
 * - Inline math with currency-safe Pandoc/GitHub rules: `$E = mc^2$`, `$a^2 + b^2 = c^2$`, `$\$5 + \$10$` → `<span class="math math-inline">...</span>`
 * - Currency non-interference: `$5 and $10`, `$5 to $10`, `$100`, `$ 5 + 5$`, `$5 + 5 $`, `$x$1`, and backslash-escaped `\$` remain literal text
 * - Full protection from code blocks/spans (`` `$E = mc^2$` ``, fenced & 4-space indented code blocks) and Markdown inline syntax (`x_1 + x_2`, `a * b * c`)
 * - Optional `delimiters: true` (`\(...\)` / `\[...\]`), validated `classPrefix`, and custom `render(tex, displayMode)` callback
 *
 * **Not supported:**
 * - Display math `$$...$$` spanning blank lines across multiple paragraphs (unclosed `$$` stays literal so it never swallows the rest of the document)
 * - Mid-sentence inline `$$...$$` delimiters (use single `$...$` inline or place `$$...$$` on its own line)
 * - LaTeX `\(...\)` or `\[...\]` input delimiters (use `$...$` and `$$...$$`)
 * - Built-in TeX typesetting engine (supply `render: (tex, displayMode) => katex.renderToString(tex, { displayMode, trust: false })` or render client-side)
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, math } from 'tinymkdown';
 * const md = tinyMarkdown(math({ delimiters: true }));
 * md('Euler: $e^{i\\pi} + 1 = 0$').html();
 * // '<p>Euler: <span class="math math-inline">\\(e^{i\\pi} + 1 = 0\\)</span></p>'
 * ```
 *
 * @param options - Optional math configuration (`render`, `delimiters`, `classPrefix`)
 * @returns Configured TinyMarkdown plugin
 */
export function math(options: MathOptions = {}): Plugin {
  const { render, delimiters = false, classPrefix = 'math' } = options;

  if (!VALID_CLASS_PREFIX.test(classPrefix)) {
    throw new TypeError('Invalid math classPrefix: must match /^[a-zA-Z0-9_-]+$/');
  }

  const inlineClass = `${classPrefix} ${classPrefix}-inline`;
  const displayAttrs = { class: `${classPrefix} ${classPrefix}-display` };

  const formatBody = (tex: string, displayMode: boolean): string => {
    if (render) return render(tex, displayMode);
    const escaped = escapeHtml(tex);
    if (!delimiters) return escaped;
    return displayMode ? `\\[${escaped}\\]` : `\\(${escaped}\\)`;
  };

  return [
    {
      id: 'math',
      phase: 'block',
      priority: 28.5, // After codeBlocks (20/28) & blockquotes (25); before referenceLinks (29) & headings (30)
      transform: (blocks: IRTuple[]): IRTuple[] => {
        const result: IRTuple[] = [];

        for (const block of blocks) {
          const [tag, content] = block;
          if (tag !== 'p' || typeof content !== 'string' || !content.includes('$$')) {
            result.push(block);
            continue;
          }

          const lines = content.split('\n');
          const currentP: string[] = [];
          let emittedDisplay = false;
          let noClosingFence = false;

          const flushP = () => {
            if (currentP.length > 0) {
              result.push(['p', currentP.join('\n')]);
              currentP.length = 0;
            }
          };

          for (let i = 0; i < lines.length; i++) {
            const line = lines[i];

            // Step 1: Single-line `$$...$$` display block on its own line
            const singleBody = extractSingleLineDisplay(line);
            if (singleBody !== null) {
              flushP();
              result.push(['div', formatBody(singleBody, true), displayAttrs, true]);
              emittedDisplay = true;
              continue;
            }

            // Step 2: Multi-line `$$\n...\n$$` display block within this paragraph
            if (!noClosingFence && DISPLAY_FENCE_LINE.test(line)) {
              let closeIdx = -1;
              for (let j = i + 1; j < lines.length; j++) {
                if (DISPLAY_FENCE_LINE.test(lines[j])) {
                  closeIdx = j;
                  break;
                }
              }

              if (closeIdx === -1) {
                // Unclosed `$$` never swallows the rest of the paragraph or document
                noClosingFence = true;
                currentP.push(line);
              } else {
                const body = lines.slice(i + 1, closeIdx).join('\n');
                if (body.trim()) {
                  flushP();
                  result.push(['div', formatBody(body, true), displayAttrs, true]);
                  emittedDisplay = true;
                } else {
                  for (let k = i; k <= closeIdx; k++) currentP.push(lines[k]);
                }
                i = closeIdx;
              }
              continue;
            }

            currentP.push(line);
          }

          if (!emittedDisplay) {
            result.push(block);
          } else {
            flushP();
          }
        }

        return result;
      },
    },
    {
      id: 'math',
      phase: 'inline',
      priority: 12, // Phase 3: after inlineCode (10), before htmlWhitelist (15) & BACKSLASH_ESCAPE_HOOK (20)
      transform: (text, context) => {
        if (!text.includes('$')) return text;

        let out = '';
        let i = 0;

        while (i < text.length) {
          const start = text.indexOf('$', i);
          if (start === -1) {
            out += text.slice(i);
            break;
          }
          out += text.slice(i, start);

          // Step 1: Respect backslash-escaped `\$` (handled downstream by BACKSLASH_ESCAPE_HOOK)
          if (isEscaped(text, start)) {
            out += '$';
            i = start + 1;
            continue;
          }

          // Step 2: Skip runs of 2+ `$` so `$$` never accidentally opens single-`$` inline math
          if (text[start + 1] === '$') {
            let runEnd = start + 2;
            while (runEnd < text.length && text[runEnd] === '$') runEnd++;
            out += text.slice(start, runEnd);
            i = runEnd;
            continue;
          }

          // Step 3: Pandoc/GitHub opening rule — `$` must not be followed by whitespace
          if (start + 1 >= text.length || /\s/.test(text[start + 1])) {
            out += '$';
            i = start + 1;
            continue;
          }

          // Step 4: Find the next unescaped `$` (escaped `\$` stays inside TeX)
          let close = -1;
          let search = start + 1;
          while (search < text.length) {
            const next = text.indexOf('$', search);
            if (next === -1) break;
            if (!isEscaped(text, next)) {
              close = next;
              break;
            }
            search = next + 1;
          }

          // No further unescaped `$` anywhere in `text` — emit remainder in O(1)
          if (close === -1) {
            out += text.slice(start);
            break;
          }

          const rawTex = text.slice(start + 1, close);
          const nextChar = text[close + 1];

          // Step 5: Pandoc/GitHub closing rules + sentinel isolation (Invariant #2):
          // - Not followed by `$` or an ASCII digit (`$5 and $10`, `$x$1` stay literal)
          // - Not preceded by whitespace (`$5 + 5 $` stays literal)
          // - Must not span an existing Phase-3 sentinel (e.g. `inlineCode`)
          if (
            nextChar === '$' ||
            (nextChar >= '0' && nextChar <= '9') ||
            /\s/.test(text[close - 1]) ||
            rawTex.includes('\u001A')
          ) {
            out += '$';
            i = start + 1;
            continue;
          }

          out += context.stash(`<span class="${inlineClass}">${formatBody(rawTex, false)}</span>`);
          i = close + 1;
        }

        return out;
      },
    },
  ];
}

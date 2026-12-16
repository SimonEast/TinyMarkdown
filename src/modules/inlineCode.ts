import type { Plugin } from '../types';
import { escapeHtml, isEscaped } from '../utils';

/**
 * Inline code plugin module.
 *
 * Shields backticked code spans from subsequent inline transformations
 * (bold, italics, links) by escaping HTML characters and stashing the
 * resulting `<code>...</code>` element via request-scoped sentinels.
 *
 * Respects backslash-escaped opening backticks (`\`this`` stays literal) while
 * advancing by one character so subsequent unescaped backticks can still open a
 * code span (`\`a`b`` -> `` `a<code>b</code> ``). Backslashes *inside* code
 * spans remain literal per CommonMark §6.1.
 *
 * **Supported syntax:**
 * - Single-backtick spans: `` `const x = 1;` `` → `<code>const x = 1;</code>`
 * - Multi-backtick spans matching exact delimiter length: ``` ``code with `tick` `` ``` → `<code>code with `tick`</code>`
 * - CommonMark §6.1 whitespace normalization: internal line breaks become spaces, and one leading/trailing space is stripped when padded on both sides and non-empty
 *
 * **Not supported:**
 * - Fenced code blocks (`` ``` `` / `~~~`) → use `codeBlocks`
 * - 4-space or tab-indented code blocks → use `indentedCodeBlocks`
 * - Code spans crossing blank-line paragraph boundaries
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, inlineCode } from 'tinymarkdown';
 * const md = tinyMarkdown(inlineCode);
 * md('Use `const x = 1;`').html(); // '<p>Use <code>const x = 1;</code></p>'
 * ```
 */
export const inlineCode: Plugin = [
  {
    phase: 'inline',
    priority: 10, // Runs early (Phase 3) before Phase 4 base escaping
    transform: (text, context) => {
      let out = '';
      let i = 0;

      while (i < text.length) {
        // Step 1: Locate the next backtick
        const start = text.indexOf('`', i);
        if (start === -1) {
          out += text.slice(i);
          break;
        }
        out += text.slice(i, start);

        // Step 2: Skip backslash-escaped opening backticks by advancing 1 char
        // so later unescaped backticks (e.g. \`a`b` or \``a`) can still open spans.
        // Priority-20 BACKSLASH_ESCAPE_HOOK will unescape `\` + `` ` `` into `` ` ``.
        if (isEscaped(text, start)) {
          out += '`';
          i = start + 1;
          continue;
        }

        // Step 3: Measure the exact opening backtick run length
        let tickEnd = start;
        while (tickEnd < text.length && text[tickEnd] === '`') tickEnd++;
        const tickLen = tickEnd - start;

        // Step 4: Find the first closing backtick run of exact length `tickLen`
        // (backslashes inside code spans are literal per CommonMark §6.1)
        let search = tickEnd;
        let closeStart = -1;
        while (search < text.length) {
          const next = text.indexOf('`', search);
          if (next === -1) break;
          let nextEnd = next;
          while (nextEnd < text.length && text[nextEnd] === '`') nextEnd++;
          if (nextEnd - next === tickLen) {
            closeStart = next;
            break;
          }
          search = nextEnd;
        }

        if (closeStart === -1) {
          // No matching closing run; emit the opening run literally
          out += text.slice(start, tickEnd);
          i = tickEnd;
          continue;
        }

        // Guard against matching/re-stashing across an existing sentinel token (RT-04 / Invariant #2)
        const rawSpan = text.slice(tickEnd, closeStart);
        if (rawSpan.includes('\u001A')) {
          out += text.slice(start, tickEnd);
          i = tickEnd;
          continue;
        }

        // Step 5: Normalize internal line breaks to spaces per CommonMark §6.1
        let content = rawSpan.replace(/\r?\n/g, ' ');

        // Step 6: Strip one leading and trailing space if padded and not whitespace-only
        if (
          content.length > 2 &&
          content.startsWith(' ') &&
          content.endsWith(' ') &&
          content.trim() !== ''
        ) {
          content = content.slice(1, -1);
        }

        // Step 7: Escape HTML characters and stash as a sentinel
        out += context.stash(`<code>${escapeHtml(content)}</code>`);
        i = closeStart + tickLen;
      }

      return out;
    },
  },
];

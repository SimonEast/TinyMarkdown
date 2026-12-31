import type { Plugin } from '../types';
import { escapeHtml, isEscaped } from '../utils';

/** Advances `i` past a contiguous run of backticks. */
function runEnd(s: string, i: number): number {
  while (i < s.length && s[i] === '`') i++;
  return i;
}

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
 * import { tinyMarkdown, inlineCode } from 'tinymkdown';
 * const md = tinyMarkdown(inlineCode);
 * md('Use `const x = 1;`').html(); // '<p>Use <code>const x = 1;</code></p>'
 * ```
 */
export const inlineCode: Plugin = [
  {
    id: 'inlineCode',
    phase: 'inline',
    priority: 10, // Runs early (Phase 3) before Phase 4 base escaping
    transform: (text, context) => {
      let out = '';
      let i = 0;

      while (i < text.length) {
        const start = text.indexOf('`', i);
        if (start === -1) {
          out += text.slice(i);
          break;
        }
        out += text.slice(i, start);

        if (isEscaped(text, start)) {
          out += '`';
          i = start + 1;
          continue;
        }

        const tickEnd = runEnd(text, start);
        const tickLen = tickEnd - start;

        let search = tickEnd;
        let closeStart = -1;
        while (search < text.length) {
          const next = text.indexOf('`', search);
          if (next === -1) break;
          const nextEnd = runEnd(text, next);
          if (nextEnd - next === tickLen) {
            closeStart = next;
            break;
          }
          search = nextEnd;
        }

        const rawSpan = closeStart !== -1 ? text.slice(tickEnd, closeStart) : '';
        // Guard against unclosed runs or matching across an existing sentinel token (RT-04 / Invariant #2)
        if (closeStart === -1 || rawSpan.includes('\u001A')) {
          out += text.slice(start, tickEnd);
          i = tickEnd;
          continue;
        }

        // Normalize internal line breaks to spaces and strip single-space padding per CommonMark §6.1
        let content = rawSpan.replace(/\r?\n/g, ' ');
        if (content.startsWith(' ') && content.endsWith(' ') && content.trim()) {
          content = content.slice(1, -1);
        }

        out += context.stash(`<code>${escapeHtml(content)}</code>`);
        i = closeStart + tickLen;
      }

      return out;
    },
  },
];

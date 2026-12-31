import type { IRTuple, Plugin } from '../types';
import { escapeAttr, escapeHtml } from '../utils';
import {
  allocateUniqueId,
  defaultSlugify,
  escapeSafeAttr,
  extractHeadingText,
  HEADING_IDS_KEY,
  transformHeadings,
  type HeadingEntry,
} from '../internal/headingSlug';

/**
 * Options configuration for the `toc` (Table of Contents) plugin.
 */
export interface TocOptions {
  /** Minimum heading level to include in the TOC, `1`–`6` (default: `2`) */
  minLevel?: number;
  /** Maximum heading level to include in the TOC, `1`–`6` (default: `3`) */
  maxLevel?: number;
  /** List element tag used for the TOC hierarchy (default: `'ul'`) */
  listType?: 'ul' | 'ol';
  /** CSS class applied to the outer `<nav>` wrapper (default: `'table-of-contents'`) */
  className?: string;
}

/**
 * Matches a standalone TOC marker line (`[[toc]]` or `[TOC]`, case-insensitive)
 * with 0–3 leading ASCII spaces and optional trailing spaces/tabs.
 */
const TOC_MARKER_REGEX = /^ {0,3}(?:\[\[toc\]\]|\[toc\])[ \t]*$/i;

/** Matches serialized internal `<x-toc></x-toc>` placeholder blocks in Phase 6b. */
const RENDERED_TOC_REGEX = /<x-toc><\/x-toc>/g;

/** Per-render flag indicating at least one valid TOC marker was parsed in Phase 2. */
const TOC_ACTIVE_KEY = Symbol();

/** Clamps a heading level option to an integer in `[1, 6]`. */
function clampLevel(value: number | undefined, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(1, Math.min(6, Math.trunc(value)));
}

/**
 * Builds valid nested HTML5 `<nav><ul|ol>...</ul|ol></nav>` markup from filtered heading entries
 * in strict O(H) linear time using an explicit level stack.
 */
function buildTocHtml(entries: HeadingEntry[], listTag: 'ul' | 'ol', navClassAttr: string): string {
  if (entries.length === 0) return '';

  const out: string[] = [`<nav${navClassAttr}>`, `<${listTag}>`];
  const stack: number[] = [entries[0].level];

  for (let i = 0; i < entries.length; i++) {
    const { level, id, text } = entries[i];
    const safeId = escapeAttr(id.replace(/</g, '&lt;').replace(/>/g, '&gt;'));
    const link = `<a href="#${safeId}">${escapeHtml(text)}</a>`;

    if (i === 0) {
      out.push(`<li>${link}`);
      continue;
    }

    const currentLevel = stack[stack.length - 1];
    if (level > currentLevel) {
      // Descend into a nested sublist inside the currently open <li>
      stack.push(level);
      out.push(`<${listTag}>`);
      out.push(`<li>${link}`);
    } else if (level === currentLevel) {
      // Sibling item at the same nesting level
      out[out.length - 1] += '</li>';
      out.push(`<li>${link}`);
    } else {
      // Ascend out of deeper nested sublists while keeping the root list open
      out[out.length - 1] += '</li>';
      while (stack.length > 1 && stack[stack.length - 1] > level) {
        stack.pop();
        out.push(`</${listTag}>`);
        out.push('</li>');
      }
      if (level > stack[stack.length - 1]) {
        // Skipped intermediate level (e.g. h2 -> h4 -> h3): reopen nested list under h2's <li>
        out.pop(); // remove premature parent </li> so nested list stays inside it
        stack.push(level);
        out.push(`<${listTag}>`);
      } else if (level < stack[stack.length - 1]) {
        // Document started at a deeper heading (e.g. h3 then h2): normalize root level
        stack[stack.length - 1] = level;
      }
      out.push(`<li>${link}`);
    }
  }

  // Close the final <li> and unwind all open nested lists
  out[out.length - 1] += '</li>';
  while (stack.length > 1) {
    stack.pop();
    out.push(`</${listTag}>`);
    out.push('</li>');
  }
  out.push(`</${listTag}>`);
  out.push('</nav>');

  return out.join('\n');
}

/**
 * Table of Contents plugin module (strictly opt-in).
 * Replaces standalone `[[toc]]` (VitePress / markdown-it) or `[TOC]` (MultiMarkdown / Python-Markdown)
 * markers with a nested `<nav class="table-of-contents"><ul>...</ul></nav>` built from document headings.
 *
 * Composes seamlessly with `headingIds()` by reusing its generated heading IDs and clean text.
 * When used standalone without `headingIds()`, automatically assigns matching GitHub-style `id`
 * attributes to matched headings so every TOC link resolves.
 *
 * **Supported syntax:**
 * - Standalone `[[toc]]` or `[TOC]` marker on its own paragraph or line (case-insensitive, 0–3 leading spaces)
 * - Multiple TOC markers in the same document
 * - Nested list hierarchy (`<ul>` or `<ol>`) across configurable heading levels (default `h2`–`h3`)
 * - Seamless composition with `headingIds()` (preserving custom `prefix`, `slugify`, and excluding anchor symbols from TOC labels)
 * - Standalone auto-ID assignment on matched headings when `headingIds()` is not registered
 *
 * **Not supported:**
 * - Inline TOC markers embedded inside sentences (`See [[toc]] for details`) or inside fenced/indented code blocks (intentionally left as literal text)
 * - Permalink anchor links (`#`) on headings → use `headingIds({ anchor: true })`
 * - Heading parsing itself → must be paired with `headings`
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, headings, toc } from 'tinymkdown';
 * const md = tinyMarkdown(headings, toc());
 * md('[[toc]]\n\n## Intro\n\n### Details').html();
 * ```
 *
 * @param options - Optional TOC level range, list type, and CSS class configuration
 * @returns Configured TinyMarkdown plugin
 */
export function toc(options: TocOptions = {}): Plugin {
  const minLevel = clampLevel(options.minLevel, 2);
  const maxLevel = clampLevel(options.maxLevel, 3);
  const listTag: 'ul' | 'ol' = options.listType === 'ol' ? 'ol' : 'ul';
  const rawClass = options.className ?? 'table-of-contents';
  const navClassAttr = rawClass ? ` class="${escapeSafeAttr(rawClass)}"` : '';

  return [
    {
      id: 'toc',
      phase: 'block',
      priority: 56, // Runs after `codeBlocks` (20/28), `headings` (30), `lists` (50), and `indentedCodeBlocks` (55)
      transform: (blocks, context) => {
        const result: IRTuple[] = [];
        let foundMarker = false;

        for (const block of blocks) {
          const [tag, content] = block;
          if (tag !== 'p' || typeof content !== 'string') {
            result.push(block);
            continue;
          }

          // Fast path: skip blocks that cannot contain `[toc]` / `[[toc]]`
          if (!content.includes('[') || !content.includes(']')) {
            result.push(block);
            continue;
          }

          const lines = content.split('\n');
          if (!lines.some((line) => TOC_MARKER_REGEX.test(line))) {
            result.push(block);
            continue;
          }

          let currentP: string[] = [];
          const flushP = () => {
            if (currentP.length > 0) {
              result.push(['p', currentP.join('\n')]);
              currentP = [];
            }
          };

          for (const line of lines) {
            if (TOC_MARKER_REGEX.test(line)) {
              flushP();
              foundMarker = true;
              // Raw tuple bypasses Phase 3-5 inline processing (prevents `[TOC]` link interference)
              result.push(['x-toc', '', undefined, true]);
            } else {
              currentP.push(line);
            }
          }
          flushP();
        }

        if (foundMarker) {
          context.data.set(TOC_ACTIVE_KEY, true);
        }
        return result;
      },
    },
    {
      id: 'toc',
      phase: 'render',
      priority: 70, // Runs after `headingIds` (30), `lists` (50), and `footnotes` (60), before `htmlUnrestricted` (90)
      transform: (html, context) => {
        if (!context.data.get(TOC_ACTIVE_KEY)) return html;

        let workingHtml = html;
        let allEntries = context.data.get(HEADING_IDS_KEY) as HeadingEntry[] | undefined;

        if (!allEntries) {
          // Standalone mode: collect headings and auto-assign IDs to matched headings lacking one
          const collected: HeadingEntry[] = [];
          const usedIds = new Set<string>();
          const baseCounts = new Map<string, number>();

          workingHtml = transformHeadings(workingHtml, ({ level, attrs, inner, existingId }) => {
            const plainText = extractHeadingText(inner);
            if (existingId !== undefined) {
              usedIds.add(existingId);
              collected.push({ level, id: existingId, text: plainText });
              return null;
            }
            if (level < minLevel || level > maxLevel) {
              return null;
            }
            const id = allocateUniqueId(defaultSlugify(plainText), '', usedIds, baseCounts);
            collected.push({ level, id, text: plainText });
            return { attrs: ` id="${escapeAttr(id)}"${attrs}`, inner };
          });

          allEntries = collected;
        }

        const matched =
          minLevel <= maxLevel
            ? allEntries.filter((h) => h.level >= minLevel && h.level <= maxLevel)
            : [];

        const tocHtml = buildTocHtml(matched, listTag, navClassAttr);
        if (!tocHtml) {
          return workingHtml.replace(/<x-toc><\/x-toc>\n?|\n?<x-toc><\/x-toc>/g, '').trim();
        }
        return workingHtml.replace(RENDERED_TOC_REGEX, () => tocHtml);
      },
    },
  ];
}

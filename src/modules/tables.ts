import type { IRTuple, ParseContext, Plugin } from '../types';

/**
 * Shared Symbol identifying that the tables plugin is registered and active.
 * Checked by extended table modules (e.g. headerlessTables).
 */
export const TABLES_ACTIVE = Symbol.for('tinymarkdown.tables.active');

/**
 * Matches a line indented by at least 4 columns (4 spaces or 0–3 spaces + tab),
 * which begins an indented code block rather than a GFM pipe table (CommonMark §4.4).
 */
export const INDENTED_CODE_LINE_REGEX = /^(?: {4}| {0,3}\t)/;

/**
 * Splits a table row string into individual trimmed cell strings,
 * respecting escaped pipes (`\|`) and escaped backslashes (`\\|`).
 */
export function splitCells(row: string): string[] {
  let trimmed = row.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);

  const cells: string[] = [];
  let current = '';

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === '\\' && (trimmed[i + 1] === '|' || trimmed[i + 1] === '\\')) {
      current += trimmed[i + 1] === '|' ? '|' : '\\\\';
      i++;
    } else if (ch === '|') {
      if (i === trimmed.length - 1) break;
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

/**
 * Matches a valid delimiter cell consisting of one or more hyphens with optional alignment colons.
 */
export const DELIMITER_CELL_REGEX = /^\s*:?-+:?\s*$/;

/**
 * Tables plugin module for TinyMarkdown.
 * Transforms GitHub-Flavored Markdown (GFM) pipe tables into flat IR tuples.
 *
 * **Supported syntax:**
 * - Pipe tables with header + delimiter + optional body rows: `| A | B |\n| --- | --- |\n| 1 | 2 |` (outer pipes optional: `A | B\n--- | ---`)
 * - Column alignment via delimiter colons: `:---` (`left`), `:---:` (`center`), `---:` (`right`)
 * - Escaped pipes (`\|`) and escaped backslashes (`\\|`) inside cells; missing trailing cells padded as empty `<td>`
 *
 * **Not supported:**
 * - Headerless tables (delimiter on first line or empty header row) → use `headerlessTables` (alongside `tables`)
 * - Pipe-less single-column tables (`Foo\n---`, which are Setext headings or literal paragraphs) or 4-space indented code blocks → use `headings` / `indentedCodeBlocks`
 * - MultiMarkdown table captions (`[Caption]`), colspan/rowspan merging, or multi-line cells
 * - Tables with mismatched header/delimiter column counts or without a blank line after a preceding paragraph
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, tables } from 'tinymarkdown';
 * const md = tinyMarkdown(tables);
 * md('| A | B |\n| --- | --- |\n| 1 | 2 |').html();
 * ```
 */
export const tables: Plugin = [
  {
    phase: 'block',
    priority: 40,
    transform: (blocks: IRTuple[], context?: ParseContext): IRTuple[] => {
      const result = blocks.flatMap((block): IRTuple[] => {
        const [tag, content] = block;
        if (tag !== 'p' || typeof content !== 'string') {
          return [block];
        }

        // Reject 4-space/tab-indented code blocks (#85) before trimming line indentation
        const rawLines = content.split('\n');
        if (INDENTED_CODE_LINE_REGEX.test(rawLines[0])) {
          return [block];
        }

        const lines = rawLines.map((l) => l.trim()).filter(Boolean);
        if (lines.length < 2 || (!lines[0].includes('|') && !lines[1].includes('|'))) {
          return [block];
        }

        const headerCells = splitCells(lines[0]);
        const delimiterCells = splitCells(lines[1]);

        if (
          headerCells.length === 0 ||
          headerCells.length !== delimiterCells.length ||
          headerCells.every((c) => c === '') ||
          !delimiterCells.every((c) => DELIMITER_CELL_REGEX.test(c))
        ) {
          return [block];
        }

        const alignments = delimiterCells.map((col) => {
          const left = col.startsWith(':');
          const right = col.endsWith(':');
          return left && right ? 'center' : right ? 'right' : left ? 'left' : undefined;
        });

        const tuples: IRTuple[] = [
          ['table'],
          ['thead'],
          ['tr'],
          ...headerCells.map((header, idx): IRTuple => {
            const align = alignments[idx];
            return ['th', header, align ? { align } : undefined];
          }),
          ['/tr'],
          ['/thead'],
        ];

        const bodyLines = lines.slice(2);
        if (bodyLines.length > 0) {
          tuples.push(['tbody']);
          for (const line of bodyLines) {
            const cells = splitCells(line);
            tuples.push(['tr']);
            alignments.forEach((align, idx) => {
              tuples.push(['td', cells[idx] ?? '', align ? { align } : undefined]);
            });
            tuples.push(['/tr']);
          }
          tuples.push(['/tbody']);
        }

        tuples.push(['/table']);
        return tuples;
      });

      // Mark context (and returned array for direct hook testing) so dependent plugins know tables is active
      context?.data.set(TABLES_ACTIVE, true);
      (result as unknown as Record<symbol, boolean>)[TABLES_ACTIVE] = true;
      return result;
    },
  },
];

import type { IRTuple, ParseContext, Plugin } from '../types';
import { DELIMITER_CELL_REGEX, splitCells, TABLES_ACTIVE } from './tables';

/**
 * Headerless Tables plugin module for TinyMarkdown.
 * Implements MultiMarkdown (MultiMD) syntax for tables without a header row.
 * Requires the `tables` plugin to be enabled in the parser instance (safely no-ops if `tables` is absent).
 *
 * **Supported syntax:**
 * - Delimiter row as first line: `| :--- | ---: |\n| Status | Active |` (omits `<thead>`, renders `<tbody>`)
 * - Empty header row followed by delimiter: `| | |\n| --- | --- |\n| Key | Value |`
 * - Column alignment (`:---`, `:---:`, `---:`), optional outer pipes, and escaped pipes (`\|`)
 *
 * **Not supported:**
 * - Standard GFM tables with a non-empty header row (`<thead>`) → use `tables` (also required alongside `headerlessTables`)
 * - Standalone usage without `tables` registered
 * - MultiMarkdown table captions (`[Caption]`), colspan/rowspan merging, or multi-line cells
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, tables, headerlessTables } from 'tinymarkdown';
 * const md = tinyMarkdown(tables, headerlessTables);
 * md('| --- | --- |\n| Key | Value |').html();
 * ```
 */
export const headerlessTables: Plugin = [
  {
    phase: 'block',
    priority: 45,
    transform: (blocks: IRTuple[], context?: ParseContext): IRTuple[] => {
      // Require the core tables plugin to be active
      if (!context?.data?.get(TABLES_ACTIVE) && !(blocks as unknown as Record<symbol, boolean>)[TABLES_ACTIVE]) {
        return blocks;
      }

      return blocks.flatMap(([tag, content, attrs]): IRTuple[] => {
        if (tag !== 'p' || typeof content !== 'string') {
          return [[tag, content, attrs]];
        }

        const lines = content.trim().split('\n').map((l) => l.trim()).filter(Boolean);
        if (lines.length === 0) {
          return [[tag, content, attrs]];
        }

        let delimiterRowIndex = -1;
        let bodyStartIndex = -1;

        const firstRowCells = splitCells(lines[0]);

        // Pattern 1: Delimiter row is the first line
        if (
          firstRowCells.length > 0 &&
          firstRowCells.every((c) => DELIMITER_CELL_REGEX.test(c))
        ) {
          delimiterRowIndex = 0;
          bodyStartIndex = 1;
        }
        // Pattern 2: Empty header cells row on line 0, delimiter on line 1
        else if (
          lines.length >= 2 &&
          firstRowCells.length > 0 &&
          firstRowCells.every((c) => c === '')
        ) {
          const secondRowCells = splitCells(lines[1]);
          if (
            secondRowCells.length === firstRowCells.length &&
            secondRowCells.every((c) => DELIMITER_CELL_REGEX.test(c))
          ) {
            delimiterRowIndex = 1;
            bodyStartIndex = 2;
          }
        }

        if (delimiterRowIndex === -1) {
          return [[tag, content, attrs]];
        }

        const delimiterCells = splitCells(lines[delimiterRowIndex]);
        const bodyLines = lines.slice(bodyStartIndex);

        // Extract column alignments from delimiter row
        const alignments = delimiterCells.map((col) => {
          const left = col.startsWith(':');
          const right = col.endsWith(':');
          if (left && right) return 'center';
          if (right) return 'right';
          if (left) return 'left';
          return undefined;
        });

        const tuples: IRTuple[] = [['table'], ['tbody']];

        for (const line of bodyLines) {
          const cells = splitCells(line);
          tuples.push(['tr']);
          alignments.forEach((align, idx) => {
            const cellText = cells[idx] ?? '';
            tuples.push(['td', cellText, align ? { align } : undefined]);
          });
          tuples.push(['/tr']);
        }

        tuples.push(['/tbody']);
        tuples.push(['/table']);
        return tuples;
      });
    },
  },
];

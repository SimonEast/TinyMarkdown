import type { IRTuple, ParseContext, Plugin } from '../types';
import {
  DELIMITER_CELL_REGEX,
  INDENTED_CODE_LINE_REGEX,
  splitCells,
  TABLES_ACTIVE,
} from './tables';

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

      return blocks.flatMap((block): IRTuple[] => {
        const [tag, content] = block;
        if (tag !== 'p' || typeof content !== 'string') {
          return [block];
        }

        const rawLines = content.split('\n');
        if (INDENTED_CODE_LINE_REGEX.test(rawLines[0])) {
          return [block];
        }

        const lines = rawLines.map((l) => l.trim()).filter(Boolean);
        if (lines.length === 0 || (!lines[0].includes('|') && (lines.length < 2 || !lines[1].includes('|')))) {
          return [block];
        }

        const firstRowCells = splitCells(lines[0]);
        let delimiterCells: string[] | undefined;
        let bodyStartIndex = 1;

        if (firstRowCells.length > 0 && firstRowCells.every((c) => DELIMITER_CELL_REGEX.test(c))) {
          // Pattern 1: Delimiter row is the first line
          delimiterCells = firstRowCells;
        } else if (
          lines.length >= 2 &&
          firstRowCells.length > 0 &&
          firstRowCells.every((c) => c === '')
        ) {
          // Pattern 2: Empty header cells row on line 0, delimiter on line 1
          const secondRowCells = splitCells(lines[1]);
          if (
            secondRowCells.length === firstRowCells.length &&
            secondRowCells.every((c) => DELIMITER_CELL_REGEX.test(c))
          ) {
            delimiterCells = secondRowCells;
            bodyStartIndex = 2;
          }
        }

        if (!delimiterCells) {
          return [block];
        }

        const alignments = delimiterCells.map((col) => {
          const left = col.startsWith(':');
          const right = col.endsWith(':');
          return left && right ? 'center' : right ? 'right' : left ? 'left' : undefined;
        });

        const tuples: IRTuple[] = [['table'], ['tbody']];

        for (const line of lines.slice(bodyStartIndex)) {
          const cells = splitCells(line);
          tuples.push(['tr']);
          alignments.forEach((align, idx) => {
            tuples.push(['td', cells[idx] ?? '', align ? { align } : undefined]);
          });
          tuples.push(['/tr']);
        }

        tuples.push(['/tbody'], ['/table']);
        return tuples;
      });
    },
  },
];

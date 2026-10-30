import { describe, expect, test } from 'vitest';
import { createInspectorParser } from '../inspector';
import { headings } from '../../src/modules/headings';
import { bold } from '../../src/modules/bold';
import { lists } from '../../src/modules/lists';
import { tables } from '../../src/modules/tables';
import { headerlessTables } from '../../src/modules/headerlessTables';
import { footnotes } from '../../src/modules/footnotes';

describe('Demo Phase Inspector', () => {
  test('captures IR snapshots across phases without modifying output', () => {
    const inspector = createInspectorParser([
      { name: 'headings', plugin: headings },
      { name: 'lists', plugin: lists },
      { name: 'bold', plugin: bold },
    ]);

    const input = '# Heading 1\n\n- Item 1\n  - Subitem **bold**';
    const result = inspector.parse(input);

    expect(result.html).toContain('<h1>Heading 1</h1>');
    expect(result.html).toContain('<ul>');
    expect(result.html).toContain('<strong>bold</strong>');

    // Verify snapshot progression and exact chronological order
    const snapshotIds = result.snapshots.map((s) => s.id);
    expect(snapshotIds).toEqual([
      'phase-1',
      'block-headings',
      'block-lists',
      'phase-2-complete',
      'phase-5-final-ir',
      'phase-6-html',
      'render-lists',
    ]);

    // Phase 1 has initial paragraph tuples
    const phase1 = result.snapshots.find((s) => s.id === 'phase-1');
    expect(phase1?.ir?.[0][0]).toBe('p');

    // After headings, first block is h1
    const afterHeadings = result.snapshots.find((s) => s.id === 'block-headings');
    expect(afterHeadings?.ir?.[0][0]).toBe('h1');

    // After lists, list block contains ul / li
    const afterLists = result.snapshots.find((s) => s.id === 'block-lists');
    expect(afterLists?.ir?.some((t) => t[0] === 'ul')).toBe(true);

    // Final IR contains formatted bold
    const finalIr = result.snapshots.find((s) => s.id === 'phase-5-final-ir');
    expect(JSON.stringify(finalIr?.ir)).toContain('<strong>bold</strong>');
  });

  test('correctly passes context through wrapped block and render hooks (tables, headerlessTables, footnotes)', () => {
    const inspector = createInspectorParser([
      { name: 'tables', plugin: tables },
      { name: 'headerlessTables', plugin: headerlessTables },
      { name: 'footnotes', plugin: footnotes },
    ]);

    const input = [
      '| --- | --- |',
      '| Key | Value[^1] |',
      '',
      '[^1]: Footnote for value',
    ].join('\n');

    const result = inspector.parse(input);

    expect(result.html).toContain('<table>');
    expect(result.html).toContain('<td>Key</td>');
    expect(result.html).toContain('<section class="footnotes">');
    expect(result.html).toContain('Footnote for value');
  });
});

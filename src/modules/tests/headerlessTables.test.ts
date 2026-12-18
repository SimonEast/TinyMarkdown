import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { tables } from '../tables';
import { headerlessTables } from '../headerlessTables';
import { bold } from '../bold';
import { italics } from '../italics';
import { inlineCode } from '../inlineCode';
import { links } from '../links';

describe('headerlessTables plugin', () => {
  const md = tinyMarkdown(tables, headerlessTables);

  test('parses headerless table starting directly with delimiter row (Pattern 1)', () => {
    const input = [
      '| :--- | ---: |',
      '| Status | Active |',
      '| Version | 1.0.0 |',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<table>\n' +
      '<tbody>\n' +
      '<tr>\n' +
      '<td align="left">Status</td>\n' +
      '<td align="right">Active</td>\n' +
      '</tr>\n' +
      '<tr>\n' +
      '<td align="left">Version</td>\n' +
      '<td align="right">1.0.0</td>\n' +
      '</tr>\n' +
      '</tbody>\n' +
      '</table>'
    );
  });

  test('parses headerless table with empty header cells row (Pattern 2)', () => {
    const input = [
      '| | |',
      '| --- | --- |',
      '| Key | Value |',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<table>\n' +
      '<tbody>\n' +
      '<tr>\n' +
      '<td>Key</td>\n' +
      '<td>Value</td>\n' +
      '</tr>\n' +
      '</tbody>\n' +
      '</table>'
    );
  });

  test('applies column alignments to body cells without thead', () => {
    const input = [
      '| :--- | :---: | ---: |',
      '| Left | Center | Right |',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<table>\n' +
      '<tbody>\n' +
      '<tr>\n' +
      '<td align="left">Left</td>\n' +
      '<td align="center">Center</td>\n' +
      '<td align="right">Right</td>\n' +
      '</tr>\n' +
      '</tbody>\n' +
      '</table>'
    );
  });

  test('parses compact headerless table without outer pipes', () => {
    const input = [
      '--- | ---',
      'Host | localhost',
      'Port | 8080',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<table>\n' +
      '<tbody>\n' +
      '<tr>\n' +
      '<td>Host</td>\n' +
      '<td>localhost</td>\n' +
      '</tr>\n' +
      '<tr>\n' +
      '<td>Port</td>\n' +
      '<td>8080</td>\n' +
      '</tr>\n' +
      '</tbody>\n' +
      '</table>'
    );
  });

  test('handles escaped pipes inside cells', () => {
    const input = [
      '| --- | --- |',
      '| Expression | A \\| B |',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<table>\n' +
      '<tbody>\n' +
      '<tr>\n' +
      '<td>Expression</td>\n' +
      '<td>A | B</td>\n' +
      '</tr>\n' +
      '</tbody>\n' +
      '</table>'
    );
  });

  test('leaves input as paragraph when tables plugin is NOT enabled', () => {
    // Only headerlessTables without tables plugin
    const mdWithoutTables = tinyMarkdown(headerlessTables);

    const input = [
      '| :--- | ---: |',
      '| Status | Active |',
    ].join('\n');

    expect(mdWithoutTables(input).html()).toBe(
      '<p>| :--- | ---: |\n| Status | Active |</p>'
    );
  });
});

describe('headerlessTables integration with inline formatting', () => {
  const md = tinyMarkdown(tables, headerlessTables, bold, italics, inlineCode, links);

  test('formats rich inline styles inside headerless table cells', () => {
    const input = [
      '| :--- | ---: |',
      '| **Bold** key | `code` value |',
      '| *Italic* note | [Docs](https://example.com) |',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<table>\n' +
      '<tbody>\n' +
      '<tr>\n' +
      '<td align="left"><strong>Bold</strong> key</td>\n' +
      '<td align="right"><code>code</code> value</td>\n' +
      '</tr>\n' +
      '<tr>\n' +
      '<td align="left"><em>Italic</em> note</td>\n' +
      '<td align="right"><a href="https://example.com">Docs</a></td>\n' +
      '</tr>\n' +
      '</tbody>\n' +
      '</table>'
    );
  });
});

describe('headerlessTables XSS / HTML escaping', () => {
  const md = tinyMarkdown(tables, headerlessTables, links);

  test.each([
    [
      'Pattern 1 delimiter-first cells escape script and event handler payloads',
      '| :--- | ---: |\n| <script>alert(1)</script> | <img src=x onerror="alert(1)"> |',
      '<table>\n<tbody>\n<tr>\n<td align="left">&lt;script&gt;alert(1)&lt;/script&gt;</td>\n<td align="right">&lt;img src=x onerror="alert(1)"&gt;</td>\n</tr>\n</tbody>\n</table>',
    ],
    [
      'Pattern 2 empty-header cells escape closing td/table breakout attempt',
      '| | |\n| --- | --- |\n| </td></table><script>alert(1)</script> | Safe |',
      '<table>\n<tbody>\n<tr>\n<td>&lt;/td&gt;&lt;/table&gt;&lt;script&gt;alert(1)&lt;/script&gt;</td>\n<td>Safe</td>\n</tr>\n</tbody>\n</table>',
    ],
    [
      'Compact headerless table without outer pipes escapes raw HTML',
      '--- | ---\n<svg onload=alert(1)> | <b>raw</b>',
      '<table>\n<tbody>\n<tr>\n<td>&lt;svg onload=alert(1)&gt;</td>\n<td>&lt;b&gt;raw&lt;/b&gt;</td>\n</tr>\n</tbody>\n</table>',
    ],
    [
      'Headerless table neutralizes javascript: links inside cells',
      '| --- | --- |\n| Click | [XSS](javascript:alert(1)) |',
      '<table>\n<tbody>\n<tr>\n<td>Click</td>\n<td>XSS</td>\n</tr>\n</tbody>\n</table>',
    ],
  ])('%s', (_, input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  test.each([
    [
      'leaves Pattern 2 with mismatched column count as paragraph',
      '| | |\n| --- |\n| A |',
      '<p>| | |\n| --- |\n| A |</p>',
    ],
    [
      'leaves Pattern 2 with non-delimiter second row as paragraph',
      '| | |\n| not | delim |',
      '<p>| | |\n| not | delim |</p>',
    ],
    [
      'pads ragged body rows with empty cells',
      '| --- | --- |\n| OnlyOne |',
      '<table>\n<tbody>\n<tr>\n<td>OnlyOne</td>\n<td></td>\n</tr>\n</tbody>\n</table>',
    ],
    [
      'leaves 4-space indented delimiter row untouched for indentedCodeBlocks',
      '    | --- | --- |\n    | A | B |',
      '<p>    | --- | --- |\n    | A | B |</p>',
    ],
    [
      'leaves ordinary pipe-containing paragraph as paragraph',
      'foo | bar\nbaz | qux',
      '<p>foo | bar\nbaz | qux</p>',
    ],
  ])('%s', (_, input, expected) => {
    expect(md(input).html()).toBe(expected);
  });
});

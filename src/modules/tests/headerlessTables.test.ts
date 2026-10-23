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

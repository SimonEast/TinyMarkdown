import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { tables } from '../tables';
import { bold } from '../bold';
import { italics } from '../italics';
import { inlineCode } from '../inlineCode';
import { links } from '../links';

describe('tables module', () => {
  const md = tinyMarkdown(tables);

  test('parses a basic 2x2 table with header and body', () => {
    const input = `| Header 1 | Header 2 |
| --- | --- |
| Cell 1 | Cell 2 |`;

    const result = md(input).html();
    expect(result).toBe(
      '<table>\n' +
      '<thead>\n' +
      '<tr>\n' +
      '<th>Header 1</th>\n' +
      '<th>Header 2</th>\n' +
      '</tr>\n' +
      '</thead>\n' +
      '<tbody>\n' +
      '<tr>\n' +
      '<td>Cell 1</td>\n' +
      '<td>Cell 2</td>\n' +
      '</tr>\n' +
      '</tbody>\n' +
      '</table>'
    );
  });

  test('parses column alignments: left, center, right, and default', () => {
    const input = `| Left | Center | Right | Default |
| :--- | :---: | ---: | --- |
| L | C | R | D |`;

    const result = md(input).html();
    expect(result).toContain('<th align="left">Left</th>');
    expect(result).toContain('<th align="center">Center</th>');
    expect(result).toContain('<th align="right">Right</th>');
    expect(result).toContain('<th>Default</th>');

    expect(result).toContain('<td align="left">L</td>');
    expect(result).toContain('<td align="center">C</td>');
    expect(result).toContain('<td align="right">R</td>');
    expect(result).toContain('<td>D</td>');
  });

  test('parses compact tables without outer boundary pipes', () => {
    const input = `Heading A | Heading B
--- | ---
Value 1 | Value 2`;

    const result = md(input).html();
    expect(result).toContain('<table>');
    expect(result).toContain('<th>Heading A</th>');
    expect(result).toContain('<th>Heading B</th>');
    expect(result).toContain('<td>Value 1</td>');
    expect(result).toContain('<td>Value 2</td>');
  });

  test('handles escaped pipes inside cells without splitting columns', () => {
    const input = `| Operation | Syntax | Description |
| --- | --- | --- |
| Bitwise OR | a \\| b | Bitwise logic |
| Logical OR | a \\|\\| b | Short-circuit boolean |`;

    const result = md(input).html();
    expect(result).toContain('<td>a | b</td>');
    expect(result).toContain('<td>a || b</td>');
    expect(result).not.toContain('\\|');
  });

  test('handles ragged rows (fewer or extra cells)', () => {
    const input = `| H1 | H2 | H3 |
| --- | --- | --- |
| C1 | C2 |
| C1 | C2 | C3 | C4 |`;

    const result = md(input).html();
    // 3 columns defined by header
    expect(result).toContain('<td>C1</td>\n<td>C2</td>\n<td></td>');
    expect(result).toContain('<td>C1</td>\n<td>C2</td>\n<td>C3</td>');
  });

  test('handles table with header only (no body rows)', () => {
    const input = `| Title | Description |
| --- | --- |`;

    const result = md(input).html();
    expect(result).toBe(
      '<table>\n' +
      '<thead>\n' +
      '<tr>\n' +
      '<th>Title</th>\n' +
      '<th>Description</th>\n' +
      '</tr>\n' +
      '</thead>\n' +
      '</table>'
    );
  });

  test('leaves non-table text containing pipe characters as regular paragraph', () => {
    const input = `This is a paragraph with a pipe | in it.
Another line with a pipe | character.`;

    const result = md(input).html();
    expect(result).toBe('<p>This is a paragraph with a pipe | in it.\nAnother line with a pipe | character.</p>');
    expect(result).not.toContain('<table>');
  });

  test('leaves text with invalid delimiter characters as regular paragraph', () => {
    const input = `| Header 1 | Header 2 |
| === | === |
| Cell 1 | Cell 2 |`;

    const result = md(input).html();
    expect(result).not.toContain('<table>');
    expect(result).toContain('<p>');
  });

  test.each([
    { name: 'pipe-less heading + dash underline', input: 'Foo\n---' },
    { name: 'pipe-less heading + 4-space indented dashes', input: 'Foo\n    ---' },
    { name: '4-space indented code block with dashes', input: '    Foo\n    ---' },
    { name: '4-space indented pipe table', input: '    | A | B |\n    | --- | --- |\n    | 1 | 2 |' },
  ])('does not hijack $name as a table', ({ input }) => {
    const result = md(input).html();
    expect(result).not.toContain('<table>');
  });

  test('integrates with inline formatting plugins inside table cells', () => {
    const mdFull = tinyMarkdown(tables, inlineCode, bold, italics, links);
    const input = `| Feature | Status | Link |
| :--- | :---: | ---: |
| **Bold Feature** | *In Progress* | [Home](https://example.com) |
| \`inline code\` | **Done** | [Docs](https://docs.com) |`;

    const result = mdFull(input).html();
    expect(result).toContain('<td align="left"><strong>Bold Feature</strong></td>');
    expect(result).toContain('<td align="center"><em>In Progress</em></td>');
    expect(result).toContain('<td align="right"><a href="https://example.com">Home</a></td>');
    expect(result).toContain('<td align="left"><code>inline code</code></td>');
    expect(result).toContain('<td align="center"><strong>Done</strong></td>');
    expect(result).toContain('<td align="right"><a href="https://docs.com">Docs</a></td>');
  });

  test('properly escapes raw HTML in cells by default', () => {
    const input = `| Raw |
| --- |
| <script>alert("xss")</script> |`;

    const result = md(input).html();
    expect(result).toContain('&lt;script&gt;alert("xss")&lt;/script&gt;');
    expect(result).not.toContain('<script>');
  });

  test('works with default whitelisted HTML tags inside table cells', async () => {
    const { htmlWhitelist } = await import('../htmlWhitelist');
    const mdWithHtml = tinyMarkdown(tables, htmlWhitelist());
    const input = `| Column | Whitelisted Content |
| --- | --- |
| Info | <mark class="highlight">Alert Text</mark> |`;

    const result = mdWithHtml(input).html();
    expect(result).toContain('<td><mark class="highlight">Alert Text</mark></td>');
  });

  test('works with configured HTML tags and attributes inside table cells', async () => {
    const { htmlWhitelist } = await import('../htmlWhitelist');
    const customHtml = htmlWhitelist({ tags: ['span'], attributes: ['class', 'title'] });
    const mdWithHtml = tinyMarkdown(tables, customHtml);
    const input = `| Column | Styled Content |
| --- | --- |
| Info | <span class="badge" title="Tooltip">Alert Text</span> |`;

    const result = mdWithHtml(input).html();
    expect(result).toContain('<td><span class="badge" title="Tooltip">Alert Text</span></td>');
  });

  test('supports inline code spans containing pipes inside table cells', () => {
    const mdWithCode = tinyMarkdown(tables, inlineCode);
    const input = `| Type | Expression |
| --- | --- |
| Condition | \`a \\|\\| b\` |`;

    const result = mdWithCode(input).html();
    expect(result).toContain('<td><code>a || b</code></td>');
  });

  test('correctly preserves preceding and following markdown blocks around a table', () => {
    const mdFull = tinyMarkdown(tables, bold);
    const input = `# Title

Paragraph before table.

| A | B |
| --- | --- |
| 1 | 2 |

Paragraph after table with **bold**.`;

    const result = mdFull(input).html();
    expect(result).toContain('<p>Paragraph before table.</p>');
    expect(result).toContain('<table>');
    expect(result).toContain('<td>1</td>');
    expect(result).toContain('<td>2</td>');
    expect(result).toContain('<p>Paragraph after table with <strong>bold</strong>.</p>');
  });
});

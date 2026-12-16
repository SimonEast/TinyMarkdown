import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../engine';
import { isEscaped } from '../utils';
import { autolink } from '../modules/autolink';
import { blockquotes } from '../modules/blockquotes';
import { bold } from '../modules/bold';
import { brs } from '../modules/brs';
import { codeBlocks } from '../modules/codeBlocks';
import { footnotes } from '../modules/footnotes';
import { headerlessTables } from '../modules/headerlessTables';
import { headings } from '../modules/headings';
import { hr } from '../modules/hr';
import { htmlUnrestricted } from '../modules/htmlUnrestricted';
import { htmlWhitelist } from '../modules/htmlWhitelist';
import { images } from '../modules/images';
import { indentedCodeBlocks } from '../modules/indentedCodeBlocks';
import { inlineCode } from '../modules/inlineCode';
import { italics } from '../modules/italics';
import { links } from '../modules/links';
import { lists } from '../modules/lists';
import { strikethrough } from '../modules/strikethrough';
import { tables } from '../modules/tables';
import { taskLists } from '../modules/taskLists';
import { typography } from '../modules/typography';

describe('isEscaped() helper', () => {
  test.each([
    ['index 0 has no preceding backslash', '`code`', 0, false],
    ['unescaped delimiter after text', 'a`code`', 1, false],
    ['single backslash escapes delimiter', '\\`code`', 1, true],
    ['double backslash leaves delimiter unescaped', '\\\\`code`', 2, false],
    ['triple backslash escapes delimiter', '\\\\\\`code`', 3, true],
    ['quadruple backslash leaves delimiter unescaped', '\\\\\\\\`code`', 4, false],
    ['backslashes earlier in string do not affect later index', '\\a`code`', 2, false],
  ])('%s: isEscaped(%j, %i) === %s', (_label, text, index, expected) => {
    expect(isEscaped(text, index)).toBe(expected);
  });
});

describe('Backslash escapes — Phase-3 inline modules', () => {
  describe('inlineCode', () => {
    const md = tinyMarkdown(inlineCode);

    test.each([
      ['escaped opening backtick', '\\`this`', '<p>`this`</p>'],
      ['escaped backtick mid-word', 'a\\`b`', '<p>a`b`</p>'],
      ['double backslash before code span', '\\\\`code`', '<p>\\<code>code</code></p>'],
      ['triple backslash escapes backtick', '\\\\\\`code`', '<p>\\`code`</p>'],
      ['escaped backtick advances so later span opens', '\\`a`b`', '<p>`a<code>b</code></p>'],
      ['escaped first backtick of pair allows second to open', '\\``a`', '<p>`<code>a</code></p>'],
      ['backslash inside code span stays literal (CommonMark §6.1)', '`a\\`b`', '<p><code>a\\</code>b`</p>'],
      ['escaped punctuation inside code span stays literal', '`\\*foo\\*`', '<p><code>\\*foo\\*</code></p>'],
    ])('%s: md(%j) -> %j', (_label, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('htmlWhitelist', () => {
    const md = tinyMarkdown(htmlWhitelist());

    test.each([
      ['escaped allowed bold tag', '\\<b>bold\\</b>', '<p>&lt;b&gt;bold&lt;/b&gt;</p>'],
      ['escaped allowed anchor tag', '\\<a href="https://a.com">x\\</a>', '<p>&lt;a href="https://a.com"&gt;x&lt;/a&gt;</p>'],
      ['double backslash allows live tag', '\\\\<b>bold</b>', '<p>\\<b>bold</b></p>'],
      ['triple backslash escapes tag', '\\\\\\<b>bold\\</b>', '<p>\\&lt;b&gt;bold&lt;/b&gt;</p>'],
      ['escaped self-closing tag', '\\<br />', '<p>&lt;br /&gt;</p>'],
    ])('%s: md(%j) -> %j', (_label, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('htmlUnrestricted', () => {
    const md = tinyMarkdown(htmlUnrestricted);

    test.each([
      ['escaped script tag', '\\<script>alert(1)\\</script>', '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>'],
      ['escaped bold tag', '\\<b>bold\\</b>', '<p>&lt;b&gt;bold&lt;/b&gt;</p>'],
      ['escaped HTML comment', '\\<!-- hidden -->', '<p>&lt;!-- hidden --&gt;</p>'],
      ['double backslash allows live tag', '\\\\<b>bold</b>', '<p>\\<b>bold</b></p>'],
      ['triple backslash escapes tag', '\\\\\\<b>bold\\</b>', '<p>\\&lt;b&gt;bold&lt;/b&gt;</p>'],
    ])('%s: md(%j) -> %j', (_label, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('autolink (Phase-3 angle brackets & Phase-5 bare URLs)', () => {
    const mdDefault = tinyMarkdown(autolink());
    const mdEmails = tinyMarkdown(autolink({ emails: true }));

    test.each([
      [
        'CommonMark #20: backslash inside angle-bracket autolink',
        '<https://example.com?find=\\*>',
        '<p><a href="https://example.com?find=%5C*">https://example.com?find=\\*</a></p>',
      ],
      [
        'escaped opening angle bracket stays literal text',
        '\\<https://a.com>',
        '<p>&lt;https://a.com&gt;</p>',
      ],
      [
        'double backslash before angle-bracket autolink',
        '\\\\<https://a.com>',
        '<p>\\<a href="https://a.com">https://a.com</a></p>',
      ],
      [
        'triple backslash before angle-bracket autolink',
        '\\\\\\<https://a.com>',
        '<p>\\&lt;https://a.com&gt;</p>',
      ],
      [
        'escaped colon suppresses bare URL autolink',
        'https\\://a.com',
        '<p>https://a.com</p>',
      ],
      [
        'escaped angle-bracket followed by bare URL still links bare URL',
        '\\<https://a.com> and https://b.com',
        '<p>&lt;https://a.com&gt; and <a href="https://b.com">https://b.com</a></p>',
      ],
    ])('%s: md(%j) -> %j', (_label, input, expected) => {
      expect(mdDefault(input).html()).toBe(expected);
    });

    test.each([
      ['escaped mailto angle-bracket autolink', '\\<mailto:a@b.com>', '<p>&lt;mailto:a@b.com&gt;</p>'],
      ['escaped email angle-bracket autolink', '\\<a@b.com>', '<p>&lt;a@b.com&gt;</p>'],
      ['double backslash before email angle-bracket autolink', '\\\\<a@b.com>', '<p>\\<a href="mailto:a@b.com">a@b.com</a></p>'],
    ])('%s (emails: true): md(%j) -> %j', (_label, input, expected) => {
      expect(mdEmails(input).html()).toBe(expected);
    });

    test('does not hijack angle-bracket link/image destinations when combined with links & images', () => {
      const mdCombined = tinyMarkdown(links, images, autolink());
      expect(mdCombined('[click](<https://example.com>)').html()).toBe(
        '<p><a href="https://example.com">click</a></p>'
      );
      expect(mdCombined('![pic](<https://example.com/a.png>)').html()).toBe(
        '<p><img src="https://example.com/a.png" alt="pic" /></p>'
      );
      expect(mdCombined('(<https://example.com>)').html()).toBe(
        '<p>(<a href="https://example.com">https://example.com</a>)</p>'
      );
    });
  });
});

describe('Backslash escapes — Block-phase modules', () => {
  test.each([
    ['headings: escaped #', tinyMarkdown(headings), '\\# Not a heading', '<p># Not a heading</p>'],
    ['headings: double backslash before #', tinyMarkdown(headings), '\\\\# Literal backslash', '<p>\\# Literal backslash</p>'],
    ['hr: escaped ---', tinyMarkdown(hr), '\\---', '<p>---</p>'],
    ['hr: escaped ***', tinyMarkdown(hr), '\\***', '<p>***</p>'],
    ['blockquotes: escaped >', tinyMarkdown(blockquotes), '\\> Not a quote', '<p>&gt; Not a quote</p>'],
    ['lists: escaped -', tinyMarkdown(lists), '\\- Not a list item', '<p>- Not a list item</p>'],
    ['lists: escaped 1.', tinyMarkdown(lists), '1\\. Not an ordered list', '<p>1. Not an ordered list</p>'],
    ['taskLists: escaped checkbox bracket', tinyMarkdown(lists, taskLists), '- \\[x] Not a task', '<ul>\n<li>[x] Not a task</li>\n</ul>'],
    ['codeBlocks: escaped fence', tinyMarkdown(codeBlocks), '\\```\nnot code\n\\```', '<p>```\nnot code\n```</p>'],
    ['codeBlocks: backslashes inside fence stay literal', tinyMarkdown(codeBlocks), '```\n\\*literal\\*\n```', '<pre><code>\\*literal\\*\n</code></pre>'],
    ['indentedCodeBlocks: backslashes inside indented code stay literal', tinyMarkdown(indentedCodeBlocks), '    \\*literal\\*', '<pre><code>\\*literal\\*\n</code></pre>'],
    ['footnotes: escaped footnote ref', tinyMarkdown(footnotes), 'Text\\[^1]\n\n[^1]: Note', '<p>Text[^1]</p>'],
  ])('%s', (_label, md, input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  describe('tables & headerlessTables', () => {
    const mdTables = tinyMarkdown(tables);
    const mdHeaderless = tinyMarkdown(tables, headerlessTables);

    test.each([
      [
        'escaped pipe inside cell',
        '| A | B |\n| --- | --- |\n| x \\| y | z |',
        '<td>x | y</td>\n<td>z</td>',
      ],
      [
        'double backslash before pipe splits cell (\\\\|)',
        '| A | B |\n| --- | --- |\n| x \\\\| y |',
        '<td>x \\</td>\n<td>y</td>',
      ],
      [
        'triple backslash before pipe keeps literal \\ and | (\\\\\\|)',
        '| A | B |\n| --- | --- |\n| x \\\\\\| y | z |',
        '<td>x \\| y</td>\n<td>z</td>',
      ],
      [
        'trailing escaped pipe without outer pipes (x | y \\|)',
        'A | B\n--- | ---\nx | y \\|',
        '<td>x</td>\n<td>y |</td>',
      ],
      [
        'trailing double backslash + outer pipe (x | y \\\\|)',
        'A | B\n--- | ---\nx | y \\\\|',
        '<td>x</td>\n<td>y \\</td>',
      ],
    ])('tables — %s', (_label, input, expectedSnippet) => {
      expect(mdTables(input).html()).toContain(expectedSnippet);
    });

    test.each([
      [
        'headerless double backslash before pipe (\\\\|)',
        '| --- | --- |\n| x \\\\| y |',
        '<td>x \\</td>\n<td>y</td>',
      ],
      [
        'headerless trailing escaped pipe (x | y \\|)',
        '--- | ---\nx | y \\|',
        '<td>x</td>\n<td>y |</td>',
      ],
    ])('headerlessTables — %s', (_label, input, expectedSnippet) => {
      expect(mdHeaderless(input).html()).toContain(expectedSnippet);
    });
  });
});

describe('Backslash escapes — Phase-5 inline modules', () => {
  test.each([
    ['bold: escaped **', tinyMarkdown(bold), '\\**not bold\\**', '<p>**not bold**</p>'],
    ['bold: double backslash before **', tinyMarkdown(bold), '\\\\**bold**', '<p>\\<strong>bold</strong></p>'],
    ['bold: triple backslash escapes **', tinyMarkdown(bold), '\\\\\\**not bold**', '<p>\\**not bold**</p>'],
    ['italics: escaped *', tinyMarkdown(italics), '\\*not italic\\*', '<p>*not italic*</p>'],
    ['italics: double backslash before *', tinyMarkdown(italics), '\\\\*italic*', '<p>\\<em>italic</em></p>'],
    ['strikethrough: escaped ~~', tinyMarkdown(strikethrough), '\\~~not struck\\~~', '<p>~~not struck~~</p>'],
    ['strikethrough: double backslash before ~~', tinyMarkdown(strikethrough), '\\\\~~struck~~', '<p>\\<del>struck</del></p>'],
    ['links: escaped [', tinyMarkdown(links), '\\[not a link](https://a.com)', '<p>[not a link](https://a.com)</p>'],
    ['links: double backslash before [', tinyMarkdown(links), '\\\\[link](https://a.com)', '<p>\\<a href="https://a.com">link</a></p>'],
    ['images: escaped !', tinyMarkdown(images), '\\![not img](https://a.com/x.png)', '<p>![not img](https://a.com/x.png)</p>'],
    ['images: double backslash before !', tinyMarkdown(images), '\\\\![img](https://a.com/x.png)', '<p>\\<img src="https://a.com/x.png" alt="img" /></p>'],
    ['brs: backslash newline hard break', tinyMarkdown(brs), 'line1\\\nline2', '<p>line1<br>\nline2</p>'],
    ['brs: double backslash before newline is literal \\', tinyMarkdown(brs), 'line1\\\\\nline2', '<p>line1\\\nline2</p>'],
  ])('%s', (_label, md, input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  describe('typography', () => {
    const md = tinyMarkdown(typography);

    test.each([
      ['escaped triple dash stays literal ---', '\\---', '<p>---</p>'],
      ['escaped double dash stays literal --', '\\--', '<p>--</p>'],
      ['unescaped triple dash becomes em-dash', '---', '<p>\u2014</p>'],
      ['unescaped double dash becomes en-dash', '--', '<p>\u2013</p>'],
      ['double backslash before --- becomes \\—', '\\\\---', '<p>\\\u2014</p>'],
      ['double backslash before -- becomes \\–', '\\\\--', '<p>\\\u2013</p>'],
      ['triple backslash before --- becomes \\---', '\\\\\\---', '<p>\\---</p>'],
      ['escaped --- followed by unescaped ---', '\\--- and ---', '<p>--- and \u2014</p>'],
      ['escaped ellipsis stays literal ...', '\\...', '<p>...</p>'],
      ['escaped quotes stay straight', '\\"hi\\" and \\\'yo\\\'', '<p>&quot;hi&quot; and \'yo\'</p>'],
    ])('%s: md(%j) -> %j', (_label, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });
});

import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { referenceLinks } from '../referenceLinks';
import { links } from '../links';
import { images } from '../images';
import { bold } from '../bold';
import { italics } from '../italics';
import { inlineCode } from '../inlineCode';
import { codeBlocks } from '../codeBlocks';
import { indentedCodeBlocks } from '../indentedCodeBlocks';
import { blockquotes } from '../blockquotes';
import { headings } from '../headings';
import { footnotes } from '../footnotes';
import { htmlWhitelist } from '../htmlWhitelist';
import { autolink } from '../autolink';
import { standardPreset } from '../../presets';
import { typography } from '../typography';

describe('referenceLinks plugin', () => {
  const md = tinyMarkdown(
    codeBlocks,
    blockquotes,
    headings,
    referenceLinks,
    images,
    links,
    bold,
    italics,
    inlineCode
  );

  describe('link reference definitions & link forms', () => {
    test.each([
      // Full, collapsed, and shortcut links
      [
        'full reference link with title',
        '[foo][bar]\n\n[bar]: /url "title"',
        '<p><a href="/url" title="title">foo</a></p>',
      ],
      [
        'collapsed reference link',
        '[foo][]\n\n[foo]: /url "title"',
        '<p><a href="/url" title="title">foo</a></p>',
      ],
      [
        'shortcut reference link',
        '[foo]\n\n[foo]: /url "title"',
        '<p><a href="/url" title="title">foo</a></p>',
      ],
      [
        'definition before usage',
        '[foo]: /url "title"\n\n[foo]',
        '<p><a href="/url" title="title">foo</a></p>',
      ],
      // Title quote styles & multiline definitions
      [
        'single-quoted title',
        "[foo]: /url 'single title'\n\n[foo]",
        '<p><a href="/url" title="single title">foo</a></p>',
      ],
      [
        'parenthesized title',
        '[foo]: /url (paren title)\n\n[foo]',
        '<p><a href="/url" title="paren title">foo</a></p>',
      ],
      [
        'next-line destination and next-line title with indentation',
        "   [foo]: \n      /url  \n           'the title'  \n\n[foo]",
        '<p><a href="/url" title="the title">foo</a></p>',
      ],
      [
        'angle-bracket destination with spaces',
        "[Foo bar]:\n<my url>\n'title'\n\n[Foo bar]",
        '<p><a href="my%20url" title="title">Foo bar</a></p>',
      ],
      [
        'empty angle-bracket destination',
        '[foo]: <>\n\n[foo]',
        '<p><a href="">foo</a></p>',
      ],
      [
        'balanced parentheses in bare destination',
        "[Foo*bar\\]]:my_(url) 'title (with parens)'\n\n[Foo*bar\\]]",
        '<p><a href="my_(url)" title="title (with parens)">Foo*bar]</a></p>',
      ],
      [
        'multi-line title',
        "[foo]: /url '\ntitle\nline1\nline2\n'\n\n[foo]",
        '<p><a href="/url" title="\ntitle\nline1\nline2\n">foo</a></p>',
      ],
      [
        'multi-line label',
        '[\nfoo\n]: /url\nbar',
        '<p>bar</p>',
      ],
      // Case-insensitivity & whitespace normalization
      [
        'case-insensitive label matching',
        '[FOO]: /url\n\n[Foo]',
        '<p><a href="/url">Foo</a></p>',
      ],
      [
        'collapsed whitespace in label matching',
        '[foo   bar]: /url\n\n[Foo\n  BAR]',
        '<p><a href="/url">Foo\n  BAR</a></p>',
      ],
      // Duplicate definitions: first wins (CommonMark §4.7)
      [
        'first definition wins on duplicate labels',
        '[foo]\n\n[foo]: /first\n[foo]: /second',
        '<p><a href="/first">foo</a></p>',
      ],
      // Consecutive definitions
      [
        'consecutive definitions in one block',
        '[foo]: /foo-url "foo"\n[bar]: /bar-url\n  "bar"\n[baz]: /baz-url\n\n[foo], [bar], [baz]',
        '<p><a href="/foo-url" title="foo">foo</a>, <a href="/bar-url" title="bar">bar</a>, <a href="/baz-url">baz</a></p>',
      ],
      // Unused definition stripped completely
      [
        'unused definition produces empty output',
        '[foo]: /url',
        '',
      ],
      // Trailing text rules (CommonMark #209, #210)
      [
        'trailing text on same line rejects definition',
        '[foo]: /url "title" ok',
        '<p>[foo]: /url "title" ok</p>',
      ],
      [
        'trailing text on next-line title keeps definition without title',
        '[foo]: /url\n"title" ok\n\n[foo]',
        '<p>"title" ok</p>\n<p><a href="/url">foo</a></p>',
      ],
      // Paragraph & block interactions
      [
        'definition cannot interrupt a paragraph',
        'Foo\n[bar]: /baz\n\n[bar]',
        '<p>Foo\n[bar]: /baz</p>\n<p>[bar]</p>',
      ],
      [
        'definition inside blockquote is collected',
        '[foo]\n\n> [foo]: /url',
        '<p><a href="/url">foo</a></p>\n<blockquote>\n</blockquote>',
      ],
      [
        'definition after ATX heading is collected',
        '# [Foo]\n[foo]: /url',
        '<h1><a href="/url">Foo</a></h1>',
      ],
      [
        'definition before setext heading does not become part of heading',
        '[foo]: /url\nbar\n===\n[foo]',
        '<h1>bar</h1>\n<p><a href="/url">foo</a></p>',
      ],
      // Rich inner formatting & nesting
      [
        'nested brackets in link text',
        '[link [foo [bar]]][ref]\n\n[ref]: /uri',
        '<p><a href="/uri">link [foo [bar]]</a></p>',
      ],
      [
        'inline formatting and code inside reference link text',
        '[link *foo **bar** `#`*][ref]\n\n[ref]: /uri',
        '<p><a href="/uri">link <em>foo <strong>bar</strong> <code>#</code></em></a></p>',
      ],
      [
        'inline image nested inside reference link',
        '[![moon](moon.jpg)][ref]\n\n[ref]: /uri',
        '<p><a href="/uri"><img src="moon.jpg" alt="moon" /></a></p>',
      ],
      [
        'reference image nested inside reference link',
        '[![moon][img]][ref]\n\n[img]: moon.jpg\n[ref]: /uri',
        '<p><a href="/uri"><img src="moon.jpg" alt="moon" /></a></p>',
      ],
      // Escapes & non-matches
      [
        'escaped opening bracket prevents reference link',
        '\\[foo]\n\n[foo]: /url',
        '<p>[foo]</p>',
      ],
      [
        'escaped definition line is not consumed',
        '\\[foo]: /url\n\n[foo]',
        '<p>[foo]: /url</p>\n<p>[foo]</p>',
      ],
      [
        'inline link takes precedence over shortcut reference',
        '[foo](/inline)\n\n[foo]: /ref',
        '<p><a href="/inline">foo</a></p>',
      ],
      [
        'undefined full reference does not fall back to shortcut on first label',
        '[foo][missing]\n\n[foo]: /url',
        '<p>[foo][missing]</p>',
      ],
      [
        'reference inside inline code span is ignored',
        '`[foo]`\n\n[foo]: /url',
        '<p><code>[foo]</code></p>',
      ],
      [
        'definition inside fenced code block is ignored',
        '```\n[foo]: /url\n```\n\n[foo]',
        '<pre><code>[foo]: /url\n</code></pre>\n<p>[foo]</p>',
      ],
      [
        'query string ampersand in definition destination is escaped',
        '[Search][s]\n\n[s]: https://example.com?a=1&b=2',
        '<p><a href="https://example.com?a=1&amp;b=2">Search</a></p>',
      ],
      [
        'special HTML chars in label match after Phase 4 escaping',
        '[a & b]\n\n[a & b]: /url',
        '<p><a href="/url">a &amp; b</a></p>',
      ],
    ])('%s', (_desc, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('reference-style images & plain-text alt', () => {
    test.each([
      [
        'full reference image',
        '![foo][bar]\n\n[bar]: /img.png "title"',
        '<p><img src="/img.png" alt="foo" title="title" /></p>',
      ],
      [
        'full reference image case-insensitive',
        '![foo][bar]\n\n[BAR]: /img.png',
        '<p><img src="/img.png" alt="foo" /></p>',
      ],
      [
        'collapsed reference image',
        '![foo][]\n\n[foo]: /img.png "title"',
        '<p><img src="/img.png" alt="foo" title="title" /></p>',
      ],
      [
        'shortcut reference image',
        '![foo]\n\n[foo]: /img.png "title"',
        '<p><img src="/img.png" alt="foo" title="title" /></p>',
      ],
      [
        'shortcut reference image strips inner emphasis in alt',
        '![foo *bar*]\n\n[foo *bar*]: train.jpg "train & tracks"',
        '<p><img src="train.jpg" alt="foo bar" title="train &amp; tracks" /></p>',
      ],
      [
        'collapsed reference image strips inner emphasis in alt',
        '![*foo* bar][]\n\n[*foo* bar]: /url "title"',
        '<p><img src="/url" alt="foo bar" title="title" /></p>',
      ],
      [
        'full reference image strips bold and inline code in alt',
        '![foo **bar** `baz`][pic]\n\n[pic]: /pic.png',
        '<p><img src="/pic.png" alt="foo bar baz" /></p>',
      ],
      [
        'escaped bracket after bang prevents reference image',
        '!\\[foo]\n\n[foo]: /url "title"',
        '<p>![foo]</p>',
      ],
      [
        'escaped bang turns reference image into literal bang + link',
        '\\![foo]\n\n[foo]: /url "title"',
        '<p>!<a href="/url" title="title">foo</a></p>',
      ],
    ])('%s', (_desc, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('interoperability with other plugins', () => {
    test('ignores 4-space indented definitions so indentedCodeBlocks handles them', () => {
      const mdIndented = tinyMarkdown(referenceLinks, indentedCodeBlocks);
      expect(mdIndented('    [foo]: /url "title"\n\n[foo]').html()).toBe(
        '<pre><code>[foo]: /url "title"\n</code></pre>\n<p>[foo]</p>'
      );
    });

    test('does not collide with footnotes plugin', () => {
      const mdFn = tinyMarkdown(referenceLinks, footnotes);
      const input = 'See [docs][1] and note[^1].\n\n[1]: https://example.com\n\n[^1]: Footnote body.';
      const html = mdFn(input).html();
      expect(html).toContain('<a href="https://example.com">docs</a>');
      expect(html).toContain('<sup id="fnref-1"><a href="#fn-1" class="footnote-ref">1</a></sup>');
      expect(html).toContain('<li id="fn-1">Footnote body.');
    });

    test('does not corrupt reference links when combined with autolink', () => {
      const mdAuto = tinyMarkdown(referenceLinks, autolink());
      const input = '[Site][s]\n\n[s]: https://example.com';
      expect(mdAuto(input).html()).toBe('<p><a href="https://example.com">Site</a></p>');
    });

    test('does not resolve references inside whitelisted HTML tag attributes', () => {
      const mdHtml = tinyMarkdown(referenceLinks, htmlWhitelist());
      const input = '<span title="[foo]">text</span>\n\n[foo]: /url';
      expect(mdHtml(input).html()).toBe('<p><span title="[foo]">text</span></p>');
    });

    test('included in standardPreset', () => {
      const mdStd = tinyMarkdown(...standardPreset);
      expect(mdStd('[Tiny][t]\n\n[t]: https://example.com').html()).toBe(
        '<p><a href="https://example.com">Tiny</a></p>'
      );
    });
  });

  describe('per-parse isolation', () => {
    test('definitions from one parse call never leak into subsequent calls', () => {
      const doc1 = '[secret]\n\n[secret]: https://secret.example.com';
      const doc2 = '[secret]';

      expect(md(doc1).html()).toBe('<p><a href="https://secret.example.com">secret</a></p>');
      expect(md(doc2).html()).toBe('<p>[secret]</p>');
    });
  });

  describe('security (XSS, attribute breakout, sentinel smuggling, prototype keys, ReDoS)', () => {
    const mdSec = tinyMarkdown(referenceLinks, images, links, inlineCode, htmlWhitelist());

    test.each([
      ['javascript: link', '[Click][x]\n\n[x]: javascript:alert(1)', '<p>Click</p>'],
      ['mixed-case JAVASCRIPT: link', '[Click][x]\n\n[x]: JaVaScRiPt:alert(1)', '<p>Click</p>'],
      ['angle-bracket javascript: link', '[Click][x]\n\n[x]: <javascript:alert(1)>', '<p>Click</p>'],
      ['escaped-colon javascript\\: link', '[Click][x]\n\n[x]: javascript\\:alert(1)', '<p>Click</p>'],
      ['vbscript: link', '[Click][x]\n\n[x]: vbscript:msgbox(1)', '<p>Click</p>'],
      ['data: link', '[Click][x]\n\n[x]: data:text/html,<script>alert(1)</script>', '<p>Click</p>'],
      ['file: link', '[Click][x]\n\n[x]: file:///etc/passwd', '<p>Click</p>'],
      ['javascript: image', '![Alt][x]\n\n[x]: javascript:alert(1)', '<p>Alt</p>'],
      ['data: SVG image', '![SVG][x]\n\n[x]: data:image/svg+xml,<svg/onload=alert(1)>', '<p>SVG</p>'],
    ])('neutralizes dangerous protocol (%s)', (_desc, input, expected) => {
      expect(mdSec(input).html()).toBe(expected);
    });

    test.each([
      [
        'double quote breakout in URL',
        '[Click][x]\n\n[x]: https://example.com"onclick="alert(1)',
        '<p><a href="https://example.com%22onclick=%22alert(1)">Click</a></p>',
      ],
      [
        'double quote breakout in title',
        '[Click][x]\n\n[x]: https://example.com \'t" onmouseover="alert(1)\'',
        '<p><a href="https://example.com" title="t&quot; onmouseover=&quot;alert(1)">Click</a></p>',
      ],
      [
        'SEC-10 inlineCode sentinel in reference image alt',
        '![`"onerror="alert(1)`][x]\n\n[x]: https://example.com/a.png',
        '<p><img src="https://example.com/a.png" alt="&quot;onerror=&quot;alert(1)" /></p>',
      ],
      [
        'SEC-10 htmlWhitelist sentinel in reference image alt',
        '![<b title="x">hi</b>][x]\n\n[x]: https://example.com/a.png',
        '<p><img src="https://example.com/a.png" alt="hi" /></p>',
      ],
      [
        'HTML-escaped literal script in inlineCode alt stays escaped',
        '![`<script>alert(1)</script>`][x]\n\n[x]: https://example.com/a.png',
        '<p><img src="https://example.com/a.png" alt="&lt;script&gt;alert(1)&lt;/script&gt;" /></p>',
      ],
      [
        'entity-obfuscated javascript: in definition is HTML-escaped inert',
        '[Click][x]\n\n[x]: &#106;avascript:alert(1)',
        '<p><a href="&amp;#106;avascript:alert(1)">Click</a></p>',
      ],
      [
        'sentinel smuggling \\u001A in definition title',
        '<b title="x">z</b> [Click][x]\n\n[x]: https://example.com "a\u001A0\u001A"',
        '<p><b title="x">z</b> <a href="https://example.com" title="a0">Click</a></p>',
      ],
    ])('prevents attribute breakout / injection (%s)', (_desc, input, expected) => {
      const html = mdSec(input).html();
      expect(html).toBe(expected);
      expect(html).not.toMatch(/"\s+on(?:error|click|load|mouseover)=/i);
      expect(html).not.toContain('\u001A');
    });


    describe('SEC-12: multi-line alt/title with brs + typography cannot break out of attributes', () => {
      const mdStdTypo = tinyMarkdown(...standardPreset, typography);

      test.each([
        [
          'reference image multi-line alt with trailing double space + following link payload',
          '![a  \nb][x] [c](onerror=alert(1)//)\n\n[x]: https://example.com/a.png',
          '<p><img src="https://example.com/a.png" alt="a  \nb" /> <a href="onerror=alert(1)//">c</a></p>',
        ],
        [
          'reference image multi-line alt with backslash hard break',
          '![a\\\nb][x] [c](onerror=alert(1)//)\n\n[x]: https://example.com/a.png',
          '<p><img src="https://example.com/a.png" alt="a\\\nb" /> <a href="onerror=alert(1)//">c</a></p>',
        ],
        [
          'reference link multi-line title with trailing double space + typography',
          '[link][x] [c](onmouseover=alert(1)//)\n\n[x]: https://example.com "line1  \nline2"',
          '<p><a href="https://example.com" title="line1  \nline2">link</a> <a href="onmouseover=alert(1)//">c</a></p>',
        ],
        [
          'reference image multi-line title with trailing double space + typography',
          '![pic][x] [c](onerror=alert(1)//)\n\n[x]: https://example.com/a.png "t1  \nt2"',
          '<p><img src="https://example.com/a.png" alt="pic" title="t1  \nt2" /> <a href="onerror=alert(1)//">c</a></p>',
        ],
      ])('%s', (_desc, input, expected) => {
        const html = mdStdTypo(input).html();
        expect(html).toBe(expected);
        expect(html).not.toContain('<br>');
        expect(html).not.toMatch(/<img[^>]*\sonerror=/i);
        expect(html).not.toMatch(/<a[^>]*\sonmouseover=/i);
        expect(html).not.toContain('\u001A');
      });
    });

    test.each(['__proto__', 'constructor', 'toString', 'hasOwnProperty'])(
      'handles prototype property name "%s" safely as label',
      (key) => {
        expect(mdSec(`[${key}]`).html()).toBe(`<p>[${key}]</p>`);
        expect(mdSec(`[${key}]\n\n[${key}]: https://example.com`).html()).toBe(
          `<p><a href="https://example.com">${key}</a></p>`
        );
      }
    );

    test.each([
      ['2000 opening brackets', '['.repeat(2000) + '\n\n[a]: /url'],
      ['500 unclosed ref labels', '[a]['.repeat(500) + '\n\n[a]: /url'],
      ['2000 nested parens in definition', '[a]: ' + '('.repeat(2000) + '\n\n[a]'],
      ['1000 backslashes in definition label', '[' + '\\'.repeat(1000) + ']: /url'],
      ['1000 repeated shortcut refs', '[a] '.repeat(1000) + '\n\n[a]: /url'],
    ])('ReDoS safety (< 50ms): %s', (_desc, payload) => {
      const start = performance.now();
      mdSec(payload).html();
      expect(performance.now() - start).toBeLessThan(500);
    });
  });

  describe('parser & resolver edge cases', () => {
    const mdEdge = tinyMarkdown(referenceLinks, links, codeBlocks);

    test.each([
      [
        'ignores footnote definition syntax [^1]: ...',
        '[^1]: Not a ref link',
        '<p>[^1]: Not a ref link</p>',
      ],
      [
        'rejects definition label containing unescaped [',
        '[foo[bar]: https://example.com',
        '<p>[foo[bar]: https://example.com</p>',
      ],
      [
        'supports backslash-escaped > inside angle-bracket destination',
        '[go][a]\n\n[a]: <https://example.com/\\>x>',
        '<p><a href="https://example.com/%3Ex">go</a></p>',
      ],
      [
        'rejects unclosed or nested < in angle-bracket destination',
        '[a]: <https://example.com/<bad>\n[b]: <https://example.com/unclosed',
        '<p>[a]: &lt;https://example.com/&lt;bad&gt;\n[b]: &lt;https://example.com/unclosed</p>',
      ],
      [
        'supports backslash-escaped parens in bare destination',
        '[go][a]\n\n[a]: https://example.com/\\(x\\)',
        '<p><a href="https://example.com/(x)">go</a></p>',
      ],
      [
        'rejects unmatched closing paren or > 32 nested parens in bare destination',
        '[a]: https://example.com/foo)bar\n[b]: https://example.com/' + '('.repeat(33) + ')'.repeat(33),
        '<p>[a]: https://example.com/foo)bar\n[b]: https://example.com/' + '('.repeat(33) + ')'.repeat(33) + '</p>',
      ],
      [
        'supports backslash-escaped quotes in definition title',
        '[go][a]\n\n[a]: https://example.com "say \\\"hi\\\""',
        '<p><a href="https://example.com" title="say &quot;hi&quot;">go</a></p>',
      ],
      [
        'rejects unescaped ( inside parenthesized title on same line',
        '[a]: https://example.com (foo (bar))',
        '<p>[a]: https://example.com (foo (bar))</p>',
      ],
      [
        'falls back to title-less definition when next-line title has trailing text',
        '[go][a]\n\n[a]: https://example.com\n"title" trailing',
        '<p><a href="https://example.com">go</a></p>\n<p>"title" trailing</p>',
      ],
      [
        'prevents nested <a> when reference label already contains an inline link',
        '[outer [inner](https://inner.example)][a]\n\n[a]: https://outer.example',
        '<p>[outer <a href="https://inner.example">inner</a>]<a href="https://outer.example">a</a></p>',
      ],
      [
        'falls back to shortcut reference when second bracket is unclosed or contains [',
        '[a][unclosed and [a][b[c]\n\n[a]: https://example.com',
        '<p><a href="https://example.com">a</a>[unclosed and <a href="https://example.com">a</a>[b[c]</p>',
      ],
      [
        'leaves fenced code block untouched alongside reference definitions',
        '```\n[a]: https://ignored.example\n```\n\n[a]\n\n[a]: https://used.example',
        '<pre><code>[a]: https://ignored.example\n</code></pre>\n<p><a href="https://used.example">a</a></p>',
      ],
      [
        'rejects whitespace-only reference definition label',
        '[   ]: https://example.com',
        '<p>[   ]: https://example.com</p>',
      ],
      [
        'rejects reference definition with missing destination',
        '[foo]:\n\nbar',
        '<p>[foo]:</p>\n<p>bar</p>',
      ],
      [
        'rejects unclosed angle-bracket destination at EOF',
        '[foo]: <https://example.com',
        '<p>[foo]: &lt;https://example.com</p>',
      ],
      [
        'rejects bare destination with unbalanced opening parenthesis',
        '[foo]: https://example.com/(a',
        '<p>[foo]: https://example.com/(a</p>',
      ],
      [
        'handles trailing whitespace-only line after destination at EOF',
        '[foo]\n\n[foo]: https://example.com\n   ',
        '<p><a href="https://example.com">foo</a></p>',
      ],
      [
        'leaves whitespace-only reference link literal when definitions exist',
        '[   ]\n\n[a]: https://example.com',
        '<p>[   ]</p>',
      ],
      [
        'percent-encodes backslash in reference definition destination (CommonMark #202)',
        '[foo]: /url\\bar\\*baz "foo\\"bar\\baz"\n\n[foo]',
        '<p><a href="/url%5Cbar*baz" title="foo&quot;bar\\baz">foo</a></p>',
      ],
      [
        'percent-encodes non-ASCII UTF-8 characters in reference destination (CommonMark #206)',
        '[ΑΓΩ]: /φου\n\n[αγω]',
        '<p><a href="/%CF%86%CE%BF%CF%85">αγω</a></p>',
      ],
      [
        'does not match backslash-escaped reference label against unescaped definition (CommonMark #545)',
        '[bar][foo\\!]\n\n[foo!]: /url',
        '<p>[bar][foo!]</p>',
      ],
      [
        'matches backslash-escaped reference label against matching backslash-escaped definition',
        '[bar][foo\\!]\n\n[foo\\!]: /url',
        '<p><a href="/url">bar</a></p>',
      ],
      [
        'does not match unescaped reference label against backslash-escaped definition',
        '[bar][foo!]\n\n[foo\\!]: /url',
        '<p>[bar][foo!]</p>',
      ],
      [
        'resolves innermost reference link when reference links are nested (CommonMark #533)',
        '[foo *bar [baz][ref]*][ref]\n\n[ref]: /uri',
        '<p>[foo *bar <a href="/uri">baz</a>*]<a href="/uri">ref</a></p>',
      ],
    ])('%s', (_, input, expected) => {
      expect(mdEdge(input).html()).toBe(expected);
    });
  });
});

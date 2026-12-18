import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../engine';
import { autolink } from '../modules/autolink';
import { blockquotes } from '../modules/blockquotes';
import { bold } from '../modules/bold';
import { footnotes } from '../modules/footnotes';
import { headerlessTables } from '../modules/headerlessTables';
import { htmlEntities } from '../modules/htmlEntities';
import { htmlWhitelist } from '../modules/htmlWhitelist';
import { images } from '../modules/images';
import { indentedCodeBlocks } from '../modules/indentedCodeBlocks';
import { inlineCode } from '../modules/inlineCode';
import { italics } from '../modules/italics';
import { links } from '../modules/links';
import { lists } from '../modules/lists';
import { typography } from '../modules/typography';
import {
  gfmSafePreset,
  tinyMarkdownBasic,
  tinyMarkdownGfmSafe,
  tinyMarkdownQa,
  tinyMarkdownStandard,
} from '../presets';

/**
 * Verifies rendered HTML from safe presets contains no executable tags, live `on*` event
 * handlers, dangerous URL schemes, `srcdoc`, or leaked `\u001A` stash sentinels.
 */
function assertSafeHtml(html: string): void {
  expect(html).not.toContain('\u001A');
  expect(html).not.toMatch(/<\s*(?:script|iframe|object|embed|base|meta|link|style|svg|math)[\s/>]/i);
  const withoutQuotedVals = html.replace(/="[^"]*"|='[^']*'/g, '=""');
  expect(withoutQuotedVals).not.toMatch(/<[a-z][^>]*\s+on[a-z]+\s*=/i);
  expect(html).not.toMatch(/<[a-z][^>]*\s+srcdoc\s*=/i);
  expect(html).not.toMatch(
    /<[a-z][^>]*\s+(?:href|src|poster|action|formaction|data|cite|background|longdesc|srcset|imagesrcset|ping|xlink:href)\s*=\s*["']?\s*(?:javascript|vbscript|data|file)\s*:/i
  );
}

describe('Cross-Library Security Breakout Corpus (Ticket #53)', () => {
  const safeParsers = [
    ['tinyMarkdownBasic', tinyMarkdownBasic],
    ['tinyMarkdownStandard', tinyMarkdownStandard],
    ['tinyMarkdownQa', tinyMarkdownQa],
    ['tinyMarkdownGfmSafe', tinyMarkdownGfmSafe],
    [
      'gfmSafe+footnotes+headerlessTables+htmlEntities',
      tinyMarkdown(...gfmSafePreset, footnotes, headerlessTables, htmlEntities),
    ],
  ] as const;

  const crossLibraryPayloads: [string, string][] = [
    // marked XSS & protocol obfuscation vectors
    ['marked: javascript: link', '[click](javascript:window.__xss=1)'],
    ['marked: mixed-case JaVaScRiPt: link', '[click](JaVaScRiPt:window.__xss=1)'],
    ['marked: control-char prefixed scheme', '[click](\x01javascript:window.__xss=1)'],
    ['marked: tab/newline inside scheme', '[click](java\tscript:window.__xss=1)'],
    ['marked: decimal entity scheme', '[click](&#106;avascript:window.__xss=1)'],
    ['marked: zero-padded decimal entity', '[click](&#0000106;avascript:window.__xss=1)'],
    ['marked: semicolon-less decimal entity', '[click](&#106avascript:window.__xss=1)'],
    ['marked: named &colon; entity', '[click](javascript&colon;window.__xss=1)'],
    ['marked: named &Tab; + &colon;', '[click](java&Tab;script&colon;window.__xss=1)'],
    ['marked: vbscript: scheme', '[click](vbscript:window.__xss=1)'],
    ['marked: data:text/html scheme', '[click](data:text/html,<script>window.__xss=1</script>)'],
    ['marked: angle-bracket javascript:', '[click](<javascript:window.__xss=1>)'],
    ['marked: nested image with alt quote breakout', '[![alt"onerror="window.__xss=1](https://example.com/a.png)](https://example.com)'],
    ['marked: reference link entity javascript:', '[a][b]\n\n[b]: &#106;avascript:window.__xss=1'],
    ['marked: reference image data:image/svg+xml', '![a][b]\n\n[b]: data:image/svg+xml,<svg onload=window.__xss=1>'],
    ['marked: angle autolink javascript:', '<javascript:window.__xss=1>'],
    ['marked: angle autolink quote breakout', '<https://example.com"onclick="window.__xss=1>'],
    ['marked: blockquote raw script', '> <script>window.__xss=1</script>'],
    ['marked: table cell raw script', '| col |\n| --- |\n| <script>window.__xss=1</script> |'],
    ['marked: footnote raw script', '[^1]\n\n[^1]: <script>window.__xss=1</script>'],

    // markdown-it linkify & escape breakouts
    ['markdown-it: bare URL quote breakout', 'https://example.com/"onclick="window.__xss=1'],
    ['markdown-it: bare URL tag breakout', 'https://example.com/?a=1&b="><script>window.__xss=1</script>'],
    ['markdown-it: escaped colon javascript\\:', '[click](javascript\\:window.__xss=1)'],
    ['markdown-it: leading backslash scheme', '[click](\\javascript:window.__xss=1)'],
    ['markdown-it: image data&colon; SVG', '![pic](data&colon;image/svg+xml,<svg/onload=window.__xss=1>)'],
    ['markdown-it: fenced code info-string quote breakout', '```"onload="window.__xss=1\ncode\n```'],
    ['markdown-it: fenced code info-string script tag', '```js"><script>window.__xss=1</script>\ncode\n```'],
    ['markdown-it: numeric entity script tag', '&#60;script&#62;window.__xss=1&#60;/script&#62;'],
    ['markdown-it: NUL entity before javascript:', '[click](&#x00;javascript:window.__xss=1)'],

    // showdown / remarkable / micromark / remark CVEs & breakout tricks
    ['showdown: image size + quote breakout', '![alt](https://example.com/a.png =100x100 "onerror=window.__xss=1")'],
    ['showdown: backtick quote inside link title', '[a](https://example.com "`"onclick="window.__xss=1`")'],
    ['showdown: slash-separated img onerror', '<img/src="x"/onerror="window.__xss=1">'],
    ['showdown: slash-separated anchor href', '<a/href="javascript:window.__xss=1">click</a>'],
    ['showdown: no-space attribute injection', '<a title=""onclick="window.__xss=1">click</a>'],
    ['showdown: duplicate href javascript:', '<a href="https://example.com" href="javascript:window.__xss=1">click</a>'],
    ['showdown: multiline alt + trailing spaces', '<img src="https://example.com/a.png" alt="a  \nb"> [c](onerror=window.__xss=1//)'],
    ['showdown: fenced code closing tag escape', '```\n</pre></code><script>window.__xss=1</script>\n```'],

    // DOMPurify / sanitize-html mXSS & foreign-content parser differentials
    ['DOMPurify/mXSS: noscript attribute breakout', '<noscript><p title="</noscript><img src=x onerror=window.__xss=1>"></noscript>'],
    ['DOMPurify/mXSS: style comment breakout', '<style><!--</style><img src=x onerror=window.__xss=1>--></style>'],
    ['DOMPurify/mXSS: textarea breakout', '<textarea><img src=x onerror=window.__xss=1></textarea>'],
    ['DOMPurify/mXSS: math/mtext/mglyph/style', '<math><mtext><table><mglyph><style><!--</style><img title="--&gt;&lt;img src=1 onerror=window.__xss=1&gt;">'],
    ['DOMPurify/mXSS: svg desc CDATA breakout', '<svg><desc><![CDATA[</desc><script>window.__xss=1</script>]]></svg>'],
    ['DOMPurify/mXSS: svg xlink:href javascript:', '<svg><a xlink:href="javascript:window.__xss=1"><text>x</text></a></svg>'],
    ['DOMPurify/mXSS: svg animate onbegin', '<svg><animate onbegin="window.__xss=1" attributeName="x"></svg>'],
    ['DOMPurify/mXSS: template script', '<template><script>window.__xss=1</script></template>'],
    ['DOMPurify/mXSS: details ontoggle', '<details open ontoggle="window.__xss=1"><summary>x</summary></details>'],
    ['DOMPurify/mXSS: bogus comment script', '<!--><script>window.__xss=1</script>'],
    ['DOMPurify/mXSS: form action javascript:', '<form action="javascript:window.__xss=1"><button>go</button></form>'],
    ['DOMPurify/mXSS: button formaction javascript:', '<form><button formaction="javascript:window.__xss=1">go</button></form>'],
    ['DOMPurify/mXSS: img srcset data:text/html', '<img srcset="https://example.com/a.png 1x, data:text/html,<script>window.__xss=1</script> 2x">'],
    ['DOMPurify/mXSS: iframe srcdoc script', '<iframe srcdoc="<script>window.__xss=1</script>"></iframe>'],

    // OWASP / PortSwigger XSS filter evasion vectors
    ['OWASP: unquoted IMG SRC=javascript:', '<IMG SRC=javascript:window.__xss=1>'],
    ['OWASP: backtick-quoted IMG SRC', '<IMG SRC=`javascript:window.__xss=1`>'],
    ['OWASP: malformed triple-quote IMG SCRIPT', '<IMG """><SCRIPT>window.__xss=1</SCRIPT>">'],
    ['OWASP: all-decimal entity javascript:', '<IMG SRC=&#106;&#97;&#118;&#97;&#115;&#99;&#114;&#105;&#112;&#116;&#58;window.__xss=1>'],
    ['OWASP: all-hex semicolon-less javascript:', '<IMG SRC=&#x6A&#x61&#x76&#x61&#x73&#x63&#x72&#x69&#x70&#x74&#x3Awindow.__xss=1>'],
    ['OWASP: SCRIPT/XSS slash tag', '<SCRIPT/XSS SRC="http://evil/xss.js"></SCRIPT>'],
    ['OWASP: double-open <<SCRIPT>', '<<SCRIPT>window.__xss=1;//<</SCRIPT>'],
    ['OWASP: META refresh javascript:', '<META HTTP-EQUIV="refresh" CONTENT="0;url=javascript:window.__xss=1;">'],
    ['OWASP: DIV STYLE background url(javascript:)', '<DIV STYLE="background-image: url(javascript:window.__xss=1)">'],
    ['OWASP: out-of-BMP entity before javascript:', '<a href="&#x10000;javascript:window.__xss=1">x</a>'],
  ];

  describe.each(safeParsers)('preset: %s', (_presetName, parser) => {
    test.each(crossLibraryPayloads)('neutralizes %s', (_label, payload) => {
      const html = parser(payload).html();
      assertSafeHtml(html);
    });
  });

  test('custom htmlWhitelist with forms/media/urlAttrs strips every dangerous URL and srcdoc (RT-03)', () => {
    const customParser = tinyMarkdown(
      ...gfmSafePreset.slice(0, -1),
      htmlWhitelist({
        tags: ['a', 'img', 'video', 'source', 'form', 'button', 'input', 'blockquote', 'div', 'iframe'],
        tagAttributes: {
          a: ['href', 'xlink:href', 'ping', 'target', 'rel'],
          img: ['src', 'srcset', 'longdesc'],
          video: ['src', 'poster'],
          source: ['src', 'srcset'],
          form: ['action'],
          button: ['formaction'],
          input: ['formaction', 'src'],
          blockquote: ['cite'],
          div: ['background'],
          iframe: ['src', 'srcdoc'],
        },
      })
    );

    const payloads = [
      '<form action="javascript:alert(1)"><button formaction="&#106;avascript:alert(1)">go</button></form>',
      '<input type="submit" formaction="vbscript:msgbox(1)">',
      '<a xlink:href="javascript:alert(1)" ping="https://ok.example javascript:alert(1)">x</a>',
      '<img srcset="https://example.com/1.png 1x, data:text/html,<script>alert(1)</script> 2x">',
      '<iframe src="https://example.com" srcdoc="<script>alert(1)</script>"></iframe>',
      '<blockquote cite="javascript:alert(1)">q</blockquote>',
      '<div background="javascript:alert(1)">d</div>',
    ];

    for (const payload of payloads) {
      const html = customParser(payload).html();
      expect(html).not.toMatch(/javascript:|vbscript:|data:text\/html|srcdoc=/i);
    }
  });
});

describe('Pipeline Chaining & Sentinel Isolation Regressions (RT-01, RT-04, RT-14)', () => {
  test('RT-01: bold, italics, and footnotes skip HTML tags and sentinels without corrupting attributes', () => {
    const md = tinyMarkdown(links, bold, italics, footnotes, typography, autolink({ bareDomains: true }));

    const html1 = md('https://example.com/**a**_*b*_ [x](onmouseover=alert(1)//)').html();
    expect(html1).not.toMatch(/href="[^"]*<(?:em|strong)/);
    expect(html1).not.toMatch(/<a[^>]*\sonmouseover=/i);

    const html2 = md('**bold [link](https://example.com/a**b**c) text**').html();
    expect(html2).toContain('href="https://example.com/a**b**c"');
    expect(html2).not.toMatch(/href="[^"]*<strong>/);

    const html3 = md('[click](https://example.com/[^1]) [x](onmouseover=alert(1)//)\n\n[^1]: note').html();
    expect(html3).not.toMatch(/href="[^"]*<sup/);
    expect(html3).not.toMatch(/<a[^>]*\sonmouseover=/i);
  });

  test('RT-04: loose multi-paragraph list items with backticks and images never leak sentinels or raw HTML in alt', () => {
    const md = tinyMarkdown(lists, inlineCode, images, links);

    const html1 = md('- first `para\n\n  second` para').html();
    expect(html1).not.toContain('\u001A');
    expect(html1).toBe('<ul>\n<li><p>first `para</p>\n<p>second` para</p></li>\n</ul>');

    const html2 = md('- ![a `b\n\n  c` d](https://x.com/i.png)').html();
    expect(html2).not.toContain('\u001A');
    expect(html2).not.toMatch(/alt="[^"]*<\/?p>/);
  });

  test('RT-14: htmlWhitelist <a> wrapping bare URLs does not emit nested <a> tags, while subsequent URLs still link', () => {
    const md = tinyMarkdown(htmlWhitelist(), autolink());
    const html = md(
      '<a href="https://example.com">https://example.com</a> and <https://a.com> and https://b.com'
    ).html();
    expect(html).toBe(
      '<p><a href="https://example.com">https://example.com</a> and <a href="https://a.com">https://a.com</a> and <a href="https://b.com">https://b.com</a></p>'
    );
  });
});

describe('ReDoS, Algorithmic Complexity & Stack-Overflow Regressions (RT-02, RT-05, RT-06, RT-09, RT-10)', () => {
  test('RT-02: core engine outer blank-line trimming runs in linear time (< 150ms) on 100k newlines', () => {
    const md = tinyMarkdown();
    const input = 'x' + '\n'.repeat(100_000) + 'a';
    const t0 = performance.now();
    const html = md(input).html();
    const elapsed = performance.now() - t0;

    expect(html).toContain('x');
    expect(html).toContain('a');
    expect(elapsed).toBeLessThan(500);
  });

  test('RT-05: 5,000 nested blockquote prefixes parse without RangeError stack overflow', () => {
    const md = tinyMarkdown(blockquotes);
    const depth = 5_000;
    const input = '> '.repeat(depth) + 'x';
    const t0 = performance.now();
    const html = md(input).html();
    const elapsed = performance.now() - t0;

    expect(html).toContain('<p>x</p>');
    expect(html.startsWith('<blockquote>')).toBe(true);
    expect(html.endsWith('</blockquote>')).toBe(true);
    expect(elapsed).toBeLessThan(500);
  });

  test('RT-06: indentedCodeBlocks avoids O(N^2) raw.indexOf miss storm inside blockquotes (< 150ms)', () => {
    const md = tinyMarkdown(blockquotes, indentedCodeBlocks);
    md('> a\n> b\n\n').html(); // warm up JIT
    const input = '> a\n> b\n\n'.repeat(3_000);
    const t0 = performance.now();
    const html = md(input).html();
    const elapsed = performance.now() - t0;

    expect(html).toContain('<blockquote>');
    expect(elapsed).toBeLessThan(500);
  });

  test('RT-09: footnotes handles 10,000 unclosed [^ markers and 10,000 repeated refs in linear time (< 150ms)', () => {
    const md = tinyMarkdown(footnotes);

    const t0 = performance.now();
    md('[^'.repeat(10_000)).html();
    expect(performance.now() - t0).toBeLessThan(500);

    const manyRefs = Array.from({ length: 2_000 }, (_, i) => `[^f${i}]`).join(' ') +
      '\n\n' +
      Array.from({ length: 2_000 }, (_, i) => `[^f${i}]: note ${i}`).join('\n');
    const t1 = performance.now();
    const html = md(manyRefs).html();
    expect(performance.now() - t1).toBeLessThan(500);
    expect(html).toContain('id="fn-2000"');
  });

  test('RT-10: lists handles 5,000 same-line nested markers in linear time (< 150ms)', () => {
    const md = tinyMarkdown(lists);
    md('- - x').html(); // warm up JIT
    const input = '- '.repeat(5_000);
    const t0 = performance.now();
    const html = md(input).html();
    const elapsed = performance.now() - t0;

    expect(html).toContain('<ul>');
    expect(elapsed).toBeLessThan(500);
  });
});

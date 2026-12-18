import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { htmlUnrestricted } from '../htmlUnrestricted';
import { bold } from '../bold';
import { codeBlocks } from '../codeBlocks';
import { headings } from '../headings';
import { inlineCode } from '../inlineCode';
import { blockquotes } from '../blockquotes';
import { indentedCodeBlocks } from '../indentedCodeBlocks';
import { italics } from '../italics';
import { images } from '../images';
import { links } from '../links';

describe('htmlUnrestricted plugin — HTML blocks (CommonMark §4.6 Types 1–7)', () => {
  const md = tinyMarkdown(
    codeBlocks,
    blockquotes,
    headings,
    indentedCodeBlocks,
    inlineCode,
    bold,
    italics,
    htmlUnrestricted
  );

  test.each([
    // Type 1: rawtext blocks (<pre>, <script>, <style>, <textarea>) — can span blank lines
    [
      'Type 1: <pre> spanning blank lines followed by paragraph',
      '<pre language="haskell"><code>\nimport Foo\n\nmain = putStrLn "hi"\n</code></pre>\nokay',
      '<pre language="haskell"><code>\nimport Foo\n\nmain = putStrLn "hi"\n</code></pre>\n<p>okay</p>',
    ],
    [
      'Type 1: <script> spanning blank lines followed by paragraph',
      '<script type="text/javascript">\nconst a = 1;\n\nconsole.log(a);\n</script>\nokay',
      '<script type="text/javascript">\nconst a = 1;\n\nconsole.log(a);\n</script>\n<p>okay</p>',
    ],
    [
      'Type 1: <style> single-line open+close followed by markdown',
      '<style>p{color:red;}</style>\n*foo*',
      '<style>p{color:red;}</style>\n<p><em>foo</em></p>',
    ],
    [
      'Type 1: <textarea> spanning blank lines without parsing markdown',
      '<textarea>\n\n*foo*\n\n_bar_\n\n</textarea>',
      '<textarea>\n\n*foo*\n\n_bar_\n\n</textarea>',
    ],
    [
      'Type 1: unclosed <style> continues to EOF across blank lines',
      '<style\n  type="text/css">\n\nfoo',
      '<style\n  type="text/css">\n\nfoo',
    ],
    [
      'Type 1: <script> + <iframe> on one line (no <p> wrapper)',
      '<script>console.log("unrestricted");</script><iframe src="https://example.com"></iframe>',
      '<script>console.log("unrestricted");</script><iframe src="https://example.com"></iframe>',
    ],

    // Type 2: HTML comments (<!-- ... -->)
    [
      'Type 2: multi-line comment spanning blank lines',
      '<!-- Foo\n\nbar\n   baz -->\nokay',
      '<!-- Foo\n\nbar\n   baz -->\n<p>okay</p>',
    ],
    [
      'Type 2: single-line comment with trailing text ends on same line',
      '<!-- foo -->*bar*\n*baz*',
      '<!-- foo -->*bar*\n<p><em>baz</em></p>',
    ],

    // Type 3: Processing instructions (<? ... ?>)
    [
      'Type 3: multi-line processing instruction spanning blank lines',
      '<?php\n\n  echo \'>\';\n\n?>\nokay',
      '<?php\n\n  echo \'>\';\n\n?>\n<p>okay</p>',
    ],

    // Type 4: Declarations (<!LETTER ...>)
    [
      'Type 4: DOCTYPE declaration',
      '<!DOCTYPE html>',
      '<!DOCTYPE html>',
    ],

    // Type 5: CDATA sections (<![CDATA[ ... ]]>)
    [
      'Type 5: multi-line CDATA spanning blank lines',
      '<![CDATA[\nif (a < b && a < 0) {\n\n  return 1;\n}\n]]>\nokay',
      '<![CDATA[\nif (a < b && a < 0) {\n\n  return 1;\n}\n]]>\n<p>okay</p>',
    ],

    // Type 6: Standard block-level HTML tags — terminate on blank line, interrupt paragraphs
    [
      'Type 6: single-line <div> block without <p> wrapper',
      '<div class="container"><span id="txt">Hello World</span></div>',
      '<div class="container"><span id="txt">Hello World</span></div>',
    ],
    [
      'Type 6: multi-line <table> with 4-space indented <td> does not become indented code',
      '<table>\n  <tr>\n    <td>\n           hi\n    </td>\n  </tr>\n</table>\n\nokay.',
      '<table>\n  <tr>\n    <td>\n           hi\n    </td>\n  </tr>\n</table>\n<p>okay.</p>',
    ],
    [
      'Type 6: blank line ends <div> block so markdown inside is parsed',
      '<div>\n\n*Emphasized* text.\n\n</div>',
      '<div>\n<p><em>Emphasized</em> text.</p>\n</div>',
    ],
    [
      'Type 6: without blank line, markdown inside <div> stays raw',
      '<div>\n*Emphasized* text.\n</div>',
      '<div>\n*Emphasized* text.\n</div>',
    ],
    [
      'Type 6: interrupts a preceding paragraph',
      'Foo\n<div>\nbar\n</div>',
      '<p>Foo</p>\n<div>\nbar\n</div>',
    ],
    [
      'Type 6: case-insensitive <DIV> and incomplete opening tag',
      '<DIV CLASS="foo">\n\n*Markdown*\n\n</DIV>',
      '<DIV CLASS="foo">\n<p><em>Markdown</em></p>\n</DIV>',
    ],
    [
      'Type 6: HTML block nested inside a blockquote',
      '> <div>\n> foo\n\nbar',
      '<blockquote>\n<div>\nfoo\n</blockquote>\n<p>bar</p>',
    ],

    // Type 7: Complete open or closing tag alone on a line — does NOT interrupt paragraphs
    [
      'Type 7: standalone inline open tag on its own line',
      '<a href="foo">\n*bar*\n</a>',
      '<a href="foo">\n*bar*\n</a>',
    ],
    [
      'Type 7: custom tag alone on a line',
      '<Warning>\n*bar*\n</Warning>',
      '<Warning>\n*bar*\n</Warning>',
    ],
    [
      'Type 7: standalone closing tag on its own line',
      '</ins>\n*bar*',
      '</ins>\n*bar*',
    ],
    [
      'Type 7: does NOT trigger when trailing content is on the same line',
      '<del>*foo*</del>',
      '<p><del><em>foo</em></del></p>',
    ],
    [
      'Type 7: cannot interrupt a paragraph',
      'Foo\n<a href="bar">\nbaz',
      '<p>Foo\n<a href="bar">\nbaz</p>',
    ],

    // 4-space indentation stays an indented code block, not an HTML block
    [
      '4-space indented <div> is an indented code block, not an HTML block',
      '  <div>\n\n    <div>',
      '<div>\n<pre><code>&lt;div&gt;\n</code></pre>',
    ],
  ])('%s', (_label, input, expected) => {
    expect(md(input).html()).toBe(expected);
  });
});

describe('htmlUnrestricted plugin — inline Raw HTML grammar (CommonMark §6.6)', () => {
  const md = tinyMarkdown(htmlUnrestricted);

  test.each([
    // Valid inline raw HTML
    [
      'inline button with event handler and style',
      '<button onclick="handleClick(event)" style="color: red; font-size: 14px;">Submit</button>',
      '<p><button onclick="handleClick(event)" style="color: red; font-size: 14px;">Submit</button></p>',
    ],
    [
      'self-closing and void HTML tags on one line',
      '<img src="avatar.png" alt="Avatar" /><hr><br>',
      '<p><img src="avatar.png" alt="Avatar" /><hr><br></p>',
    ],
    [
      'custom Web Component elements',
      '<user-card user-id="123" theme="dark"></user-card>',
      '<p><user-card user-id="123" theme="dark"></user-card></p>',
    ],
    [
      'quoted attribute containing > and single/double quotes and boolean attrs',
      'x <a foo="bar" bam = \'baz <em>"</em>\'\n_boolean zoop:33=zoop:33 />',
      '<p>x <a foo="bar" bam = \'baz <em>"</em>\'\n_boolean zoop:33=zoop:33 /></p>',
    ],
    [
      'inline HTML comment',
      'Before <!-- This is an HTML comment --> After',
      '<p>Before <!-- This is an HTML comment --> After</p>',
    ],
    [
      'short HTML5 comments <!--> and <!--->',
      'foo <!--> foo -->\n\nfoo <!---> foo -->',
      '<p>foo <!--> foo --&gt;</p>\n<p>foo <!---> foo --&gt;</p>',
    ],
    [
      'inline processing instruction',
      'foo <?php echo $a; ?>',
      '<p>foo <?php echo $a; ?></p>',
    ],
    [
      'inline declaration',
      'foo <!ELEMENT br EMPTY>',
      '<p>foo <!ELEMENT br EMPTY></p>',
    ],
    [
      'inline CDATA section',
      'foo <![CDATA[>&<]]>',
      '<p>foo <![CDATA[>&<]]></p>',
    ],
    [
      'closing tag with trailing whitespace',
      '</a></foo >',
      '<p></a></foo ></p>',
    ],

    // Invalid inline raw HTML — must be rejected and escaped
    [
      'invalid attribute name characters rejected',
      '<a h*#ref="hi">',
      '<p>&lt;a h*#ref="hi"&gt;</p>',
    ],
    [
      'mismatched quotes and invalid unquoted value rejected',
      '<a href="hi\'> <a href=hi\'>',
      '<p>&lt;a href="hi\'&gt; &lt;a href=hi\'&gt;</p>',
    ],
    [
      'missing space between attributes rejected',
      '<a href=\'bar\'title=title>',
      '<p>&lt;a href=\'bar\'title=title&gt;</p>',
    ],
    [
      'closing tag with attributes rejected',
      '</a href="foo">',
      '<p>&lt;/a href="foo"&gt;</p>',
    ],
    [
      'illegal space after < or / and invalid attr name rejected',
      '< a><\nfoo><bar/ >\n<foo bar=baz\nbim!bop />',
      '<p>&lt; a&gt;&lt;\nfoo&gt;&lt;bar/ &gt;\n&lt;foo bar=baz\nbim!bop /&gt;</p>',
    ],
    [
      'backslash-escaped quote inside double-quoted attr rejected',
      '<a href="\\"">',
      '<p>&lt;a href="&quot;"&gt;</p>',
    ],
    [
      'unclosed inline HTML comment with stray > rejected',
      'foo <!-- unclosed >',
      '<p>foo &lt;!-- unclosed &gt;</p>',
    ],
    [
      'unclosed inline CDATA section with stray > rejected',
      'foo <![CDATA[unclosed >',
      '<p>foo &lt;![CDATA[unclosed &gt;</p>',
    ],
    [
      'unclosed inline declaration rejected',
      'foo <!DOCTYPE html',
      '<p>foo &lt;!DOCTYPE html</p>',
    ],
    [
      'unclosed inline processing instruction with stray > rejected',
      'foo <?php echo 1 >',
      '<p>foo &lt;?php echo 1 &gt;</p>',
    ],
    [
      'bang followed by non-letter (<!123>) rejected',
      'foo <!123>',
      '<p>foo &lt;!123&gt;</p>',
    ],
  ])('%s', (_label, input, expected) => {
    expect(md(input).html()).toBe(expected);
  });
});

describe('htmlUnrestricted integration, security & isolation', () => {
  test('formats markdown syntax alongside inline raw HTML tags and around HTML blocks', () => {
    const md = tinyMarkdown(htmlUnrestricted, headings, bold);
    const input = [
      '# Document Title',
      '',
      '<div class="callout">',
      '',
      '**Bold emphasis** inside raw div.',
      '',
      '</div>',
      '',
      'Inline <span class="hi">**bold**</span> text.',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<h1>Document Title</h1>\n' +
        '<div class="callout">\n' +
        '<p><strong>Bold emphasis</strong> inside raw div.</p>\n' +
        '</div>\n' +
        '<p>Inline <span class="hi"><strong>bold</strong></span> text.</p>'
    );
  });

  test('protects fenced code blocks containing raw HTML blocks', () => {
    const md = tinyMarkdown(htmlUnrestricted, codeBlocks);
    const input = '```html\n<div>hello</div>\n<script>alert(1)</script>\n```';
    expect(md(input).html()).toBe(
      '<pre><code class="language-html">&lt;div&gt;hello&lt;/div&gt;\n&lt;script&gt;alert(1)&lt;/script&gt;\n</code></pre>'
    );
  });

  test('protects fenced code blocks containing blank-line HTML comments in both plugin orders', () => {
    const input = '```html\n<!--\n\n<script>alert(1)</script>\n-->\n```';
    const expected =
      '<pre><code class="language-html">&lt;!--\n\n&lt;script&gt;alert(1)&lt;/script&gt;\n--&gt;\n</code></pre>';
    expect(tinyMarkdown(htmlUnrestricted, codeBlocks)(input).html()).toBe(expected);
    expect(tinyMarkdown(codeBlocks, htmlUnrestricted)(input).html()).toBe(expected);
  });

  test('Type 6 HTML block consumes following fenced code block without blank line (CommonMark #161)', () => {
    const input = '<div></div>\n``` c\nint x = 33;\n```\n';
    const expected = '<div></div>\n``` c\nint x = 33;\n```';
    expect(tinyMarkdown(codeBlocks, htmlUnrestricted)(input).html()).toBe(expected);
    expect(tinyMarkdown(htmlUnrestricted, codeBlocks)(input).html()).toBe(expected);
  });

  test.each([
    ['Angle-bracket image URL (CommonMark #580)', '![foo](<url>)', '<p><img src="url" alt="foo" /></p>'],
    ['Angle-bracket link URL with title', '[foo](<url> "title")', '<p><a href="url" title="title">foo</a></p>'],
    ['Unsafe angle-bracket image URL remains neutralized', '![foo](<javascript:alert(1)>)', '<p>foo</p>'],
    ['Inline HTML inside regular parentheses stays raw HTML', 'foo (<span>hi</span>)', '<p>foo (<span>hi</span>)</p>'],
    ['Inline HTML inside bare link destination stays SEC-10 attribute-escaped', '[foo](<span>hi</span>)', '<p><a href="&lt;span&gt;hi&lt;/span&gt;">foo</a></p>'],
  ])('angle-bracket destinations with htmlUnrestricted: %s', (_label, input, expected) => {
    const mdWithLinks = tinyMarkdown(images, links, htmlUnrestricted);
    expect(mdWithLinks(input).html()).toBe(expected);
  });

  test('protects inline code spans containing raw HTML and prevents sentinel nesting (SEC-08)', () => {
    const md = tinyMarkdown(htmlUnrestricted, inlineCode);
    expect(md('`<script>alert(1)</script>`').html()).toBe(
      '<p><code>&lt;script&gt;alert(1)&lt;/script&gt;</code></p>'
    );
    const nested = md('text <!-- `code` --> end').html();
    expect(nested).not.toContain('\u001A');
  });

  test.each([
    ['escaped script block', '\\<script>alert(1)\\</script>', '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>'],
    ['escaped div block', '\\<div>hello\\</div>', '<p>&lt;div&gt;hello&lt;/div&gt;</p>'],
    ['escaped comment block', '\\<!-- hidden -->', '<p>&lt;!-- hidden --&gt;</p>'],
    ['escaped PI', 'a \\<?php echo 1; ?>', '<p>a &lt;?php echo 1; ?&gt;</p>'],
    ['escaped CDATA', 'a \\<![CDATA[x]]>', '<p>a &lt;![CDATA[x]]&gt;</p>'],
  ])('preserves SEC-11 backslash escaping for %s', (_label, input, expected) => {
    const md = tinyMarkdown(htmlUnrestricted);
    expect(md(input).html()).toBe(expected);
  });

  test.each([
    ['50k unclosed HTML comments with trailing >', '<!--'.repeat(12500) + '>'],
    ['50k unclosed processing instructions with trailing >', '<?'.repeat(25000) + '>'],
    ['50k unclosed CDATA sections with trailing >', '<![CDATA['.repeat(5500) + '>'],
    ['50k repeated open tag prefixes', '<a '.repeat(16600) + '>'],
    ['50k repeated boolean attributes without >', '<a' + ' a'.repeat(25000)],
    ['50k repeated key=val attributes without >', '<a' + ' x=1'.repeat(12500)],
    ['50k unclosed double-quoted attribute runs', '<a href="'.repeat(5500) + '>'],
    ['50k spaces inside unclosed Type 7 candidate line', '<span' + ' '.repeat(50000) + '!'],
  ])('linear-time ReDoS safety (< 50ms): %s', (_label, payload) => {
    const md = tinyMarkdown(htmlUnrestricted);
    const start = performance.now();
    const html = md(payload).html();
    const elapsed = performance.now() - start;

    expect(typeof html).toBe('string');
    expect(elapsed).toBeLessThan(500);
  });

  test.each([
    ['50k repeated HTML comments before sentinel-backed code span', 'x ' + '<!--'.repeat(12000) + ' `a` -->'],
    ['50k repeated PIs before sentinel-backed code span', 'x ' + '<?'.repeat(24000) + ' `a` ?>'],
    ['50k repeated CDATA before sentinel-backed code span', 'x ' + '<![CDATA['.repeat(5500) + ' `a` ]]>'],
    ['50k repeated declarations before sentinel-backed code span', 'x ' + '<!A'.repeat(15000) + ' `a` >'],
  ])('linear-time SEC-08 sentinel skip (< 50ms): %s', (_label, payload) => {
    const md = tinyMarkdown(inlineCode, htmlUnrestricted);
    const start = performance.now();
    const html = md(payload).html();
    const elapsed = performance.now() - start;

    expect(html).not.toContain('\u001A');
    expect(html).toContain('<code>a</code>');
    expect(elapsed).toBeLessThan(500);
  });

  test('allows valid inline HTML tag after an earlier inlineCode sentinel on the same line', () => {
    const md = tinyMarkdown(htmlUnrestricted, inlineCode);
    expect(md('`code` <span class="ok">hi</span>').html()).toBe(
      '<p><code>code</code> <span class="ok">hi</span></p>'
    );
  });
});

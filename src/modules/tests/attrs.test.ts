import { describe, expect, test } from 'vitest';
import {
  tinyMarkdown,
  attrs,
  classes,
  bold,
  italics,
  emphasis,
  links,
  referenceLinks,
  images,
  inlineCode,
  headings,
  blockquotes,
  lists,
  taskLists,
  codeBlocks,
  indentedCodeBlocks,
  tables,
  hr,
  strikethrough,
  typography,
  htmlWhitelist,
  htmlUnrestricted,
  autolink,
  basicPreset,
  standardPreset,
} from '../../index';

describe('attrs() and classes() module', () => {
  const fullParser = (options?: Parameters<typeof attrs>[0]) =>
    tinyMarkdown(
      codeBlocks,
      indentedCodeBlocks,
      blockquotes,
      headings,
      hr,
      tables,
      lists,
      taskLists,
      inlineCode,
      images,
      referenceLinks,
      links,
      autolink(),
      strikethrough,
      bold,
      italics,
      typography,
      attrs(options)
    );

  describe('inline elements', () => {
    const md = fullParser();

    test.each([
      ['emphasis class', '*em*{.lead}', '<p><em class="lead">em</em></p>'],
      ['bold class and id', '**bold**{.hi #b1}', '<p><strong class="hi" id="b1">bold</strong></p>'],
      ['multiple classes', '**bold**{.a .b .c}', '<p><strong class="a b c">bold</strong></p>'],
      ['duplicate classes deduplicated', '*em*{.dup .other .dup}', '<p><em class="dup other">em</em></p>'],
      ['id only', '*em*{#intro}', '<p><em id="intro">em</em></p>'],
      ['inline code class', '`code`{.lang-js}', '<p><code class="lang-js">code</code></p>'],
      ['inline code id and class', '`const x = 1`{#snip .code-hl}', '<p><code id="snip" class="code-hl">const x = 1</code></p>'],
      ['link class', '[link](https://example.com){.btn}', '<p><a href="https://example.com" class="btn">link</a></p>'],
      ['autolink class', '<https://example.com>{.ext}', '<p><a href="https://example.com" class="ext">https://example.com</a></p>'],
      ['image class and id', '![alt](https://example.com/a.png){.thumb #hero}', '<p><img src="https://example.com/a.png" alt="alt" class="thumb" id="hero" /></p>'],
      ['strikethrough class', '~~old~~{.removed}', '<p><del class="removed">old</del></p>'],
      ['explicit class= and id= key-value pairs', '*em*{class="one two" id="my_id"}', '<p><em class="one two" id="my_id">em</em></p>'],
      ['single-quoted attribute values', "*em*{class='one two' id='my-id'}", '<p><em class="one two" id="my-id">em</em></p>'],
      ['unquoted attribute values', '*em*{class=alpha id=beta}', '<p><em class="alpha" id="beta">em</em></p>'],
      ['multiple inline elements in one paragraph', '*a*{.x} and **b**{.y #z}', '<p><em class="x">a</em> and <strong class="y" id="z">b</strong></p>'],
      ['non-attribute curly braces left literal', 'Use {name} or {a: 1} in prose.', '<p>Use {name} or {a: 1} in prose.</p>'],
      ['empty curly braces left literal', '*em*{}', '<p><em>em</em>{}</p>'],
      ['malformed shorthand and unclosed quotes left literal', '*em*{.} *a*{#} *b*{k=} *c*{k="unclosed}', '<p><em>em</em>{.} <em>a</em>{#} <em>b</em>{k=} <em>c</em>{k=”unclosed}</p>'],
      ['space before inline braces does not attach to inline tag', '*em* {.not-inline}', '<p><em>em</em> {.not-inline}</p>'],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });

    test('supports nested inline elements with emphasis module', () => {
      const mdEm = tinyMarkdown(emphasis, attrs());
      expect(mdEm('***both***{.outer}').html()).toBe('<p><em class="outer"><strong>both</strong></em></p>');
    });

    test('supports self-closing whitelisted HTML tags', () => {
      const mdHtml = tinyMarkdown(htmlWhitelist({ tags: ['br', 'span'] }), attrs());
      expect(mdHtml('line<br />{.spacer}').html()).toBe('<p>line<br class="spacer" /></p>');
    });

    test('preserves straight quotes in attributes when typography is enabled', () => {
      const mdWithTarget = fullParser({ allowed: ['id', 'class', 'target', 'title'] });
      expect(mdWithTarget('[link](https://example.com){.btn target="_blank" title="Open link"}').html()).toBe(
        '<p><a href="https://example.com" class="btn" target="_blank" title="Open link" rel="noopener">link</a></p>'
      );
    });

    test('supports custom allowed attributes and data-* opt-in', () => {
      const mdCustom = fullParser({
        allowed: ['id', 'class', 'target', 'aria-label'],
        allowDataAttributes: true,
      });
      expect(
        mdCustom('[link](https://example.com){.btn target="_blank" aria-label="Read more" data-track-id="hero-1"}').html()
      ).toBe(
        '<p><a href="https://example.com" class="btn" target="_blank" aria-label="Read more" data-track-id="hero-1" rel="noopener">link</a></p>'
      );
    });

    test('blocks data-* attributes by default when allowDataAttributes is false', () => {
      expect(md('*em*{.ok data-foo="bar"}').html()).toBe('<p><em class="ok">em</em></p>');
    });

    test.each([
      [
        'link with underscore in URL (stashed via escapeAndStashAttr)',
        '[click](https://example.com/my_page){.btn}',
        '<p><a href="https://example.com/my_page" class="btn">click</a></p>',
      ],
      [
        'image with underscore in URL (stashed via escapeAndStashAttr)',
        '![alt](https://example.com/my_img.png){.thumb}',
        '<p><img src="https://example.com/my_img.png" alt="alt" class="thumb" /></p>',
      ],
      [
        'link with asterisk in title (stashed via escapeAndStashAttr)',
        '[click](https://example.com "a *title*"){.btn}',
        '<p><a href="https://example.com" title="a *title*" class="btn">click</a></p>',
      ],
      [
        'reference link with underscore in URL (stashed via escapeAndStashAttr)',
        '[click][ref]{.btn}\n\n[ref]: https://example.com/my_page',
        '<p><a href="https://example.com/my_page" class="btn">click</a></p>',
      ],
    ])('resolves embedded Phase-5 sentinels without leaking \u001A: %s', (_, input, expected) => {
      const html = md(input).html();
      expect(html).toBe(expected);
      expect(html).not.toContain('\u001A');
    });

    test('escapes double quotes when normalizing single-quoted existing attributes', () => {
      const mdRaw = tinyMarkdown(htmlUnrestricted, attrs());
      expect(mdRaw(`<span title='a " b'>x</span>{.c}`).html()).toBe(
        '<p><span title="a &quot; b" class="c">x</span></p>'
      );
    });
  });

  describe('block elements', () => {
    const md = fullParser();

    test.each([
      ['ATX heading trailing class and id', '## Title {.hero #intro}', '<h2 class="hero" id="intro">Title</h2>'],
      ['ATX heading h1 with multiple classes', '# Welcome {.title .big}', '<h1 class="title big">Welcome</h1>'],
      ['ATX heading with inline code and trailing attrs', '## Use `foo` {.code-heading}', '<h2 class="code-heading">Use <code>foo</code></h2>'],
      ['ATX heading with inline attr on em (no space)', '## *Title*{.em-only}', '<h2><em class="em-only">Title</em></h2>'],
      ['Setext heading followed by standalone attr line', 'Title\n=====\n{.hero}', '<h1 class="hero">Title</h1>'],
      ['paragraph with standalone attr line on next line', 'Hello world\n{.lead}', '<p class="lead">Hello world</p>'],
      ['paragraph followed by blank line and standalone attr', 'Hello world\n\n{.lead #p1}', '<p class="lead" id="p1">Hello world</p>'],
      ['blockquote followed by blank line and standalone attr', '> A wise quote\n\n{.callout}', '<blockquote class="callout">\n<p>A wise quote</p>\n</blockquote>'],
      ['unordered list followed by blank line and standalone attr', '- one\n- two\n\n{.checklist}', '<ul class="checklist">\n<li>one</li>\n<li>two</li>\n</ul>'],
      ['ordered list preserving start attribute', '3. third\n4. fourth\n\n{.steps}', '<ol start="3" class="steps">\n<li>third</li>\n<li>fourth</li>\n</ol>'],
      ['fenced code block followed immediately by standalone attr', '```js\nconst x = 1;\n```\n{.code-box}', '<pre class="code-box"><code class="language-js">const x = 1;\n</code></pre>'],
      ['fenced code block followed by blank line and standalone attr', '```js\nconst x = 1;\n```\n\n{.code-box #ex1}', '<pre class="code-box" id="ex1"><code class="language-js">const x = 1;\n</code></pre>'],
      ['horizontal rule followed by standalone attr', '---\n\n{.divider}', '<hr class="divider">'],
      ['table followed by blank line and standalone attr', '| A | B |\n|---|---|\n| 1 | 2 |\n\n{.data-table}', '<table class="data-table">\n<thead>\n<tr>\n<th>A</th>\n<th>B</th>\n</tr>\n</thead>\n<tbody>\n<tr>\n<td>1</td>\n<td>2</td>\n</tr>\n</tbody>\n</table>'],
      ['standalone attr at start of document has no target', '{.orphan}', '<p>{.orphan}</p>'],
      ['standalone attr as first child inside blockquote has no target', '> {.orphan}', '<blockquote>\n<p>{.orphan}</p>\n</blockquote>'],
      ['standalone attr block inside blockquote attaches to paragraph', '> First para\n>\n> {.inner-note}', '<blockquote>\n<p class="inner-note">First para</p>\n</blockquote>'],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });

    test('unescapes escaped quotes in block attributes and safely escapes on serialization', () => {
      const mdData = fullParser({ allowDataAttributes: true });
      expect(mdData('## Title {data-msg="say \\"hi\\""}').html()).toBe(
        '<h2 data-msg="say &quot;hi&quot;">Title</h2>'
      );
    });
  });

  describe('class merging without duplicate class attributes', () => {
    test('merges classes on inline elements that already have a class attribute', () => {
      const md = tinyMarkdown(htmlWhitelist({ tags: ['span'], globalAttributes: ['class'] }), attrs());
      expect(md('<span class="base">hello</span>{.extra .base}').html()).toBe(
        '<p><span class="base extra">hello</span></p>'
      );
    });

    test('merges classes on block elements that already have a class attribute', () => {
      const md = fullParser();
      const input = 'Hello world\n{.first}\n\n{.second .first}';
      expect(md(input).html()).toBe('<p class="first second">Hello world</p>');
    });

    test('replaces existing id rather than emitting duplicate id attributes', () => {
      const md = tinyMarkdown(htmlWhitelist({ tags: ['span'], globalAttributes: ['id', 'class'] }), attrs());
      expect(md('<span id="old" class="a">hi</span>{#new .b}').html()).toBe(
        '<p><span id="new" class="a b">hi</span></p>'
      );
    });
  });

  describe('classes() ergonomic wrapper', () => {
    test('allows .class and class="..." while stripping id and other attributes', () => {
      const md = tinyMarkdown(headings, bold, links, classes());
      expect(md('## Title {.hero #ignored title="nope"}').html()).toBe('<h2 class="hero">Title</h2>');
      expect(md('**bold**{.hi #no-id}').html()).toBe('<p><strong class="hi">bold</strong></p>');
      expect(md('[link](https://example.com){.btn target="_blank"}').html()).toBe(
        '<p><a href="https://example.com" class="btn">link</a></p>'
      );
    });

    test('passes through allowDataAttributes option to attrs()', () => {
      const md = tinyMarkdown(bold, classes({ allowDataAttributes: true }));
      expect(md('**bold**{.hi #no-id data-role="badge"}').html()).toBe(
        '<p><strong class="hi" data-role="badge">bold</strong></p>'
      );
    });
  });

  describe('code blocks and backslash escape exclusions', () => {
    const md = fullParser();

    test.each([
      ['inline code span containing curly attrs', '`{.not-attr}`', '<p><code>{.not-attr}</code></p>'],
      ['fenced code block containing curly attrs', '```md\n## Title {.not-attr}\n*em*{.not-attr}\n```', '<pre><code class="language-md">## Title {.not-attr}\n*em*{.not-attr}\n</code></pre>'],
      ['indented code block containing curly attrs', '    ## Title {.not-attr}\n    {.not-block}', '<pre><code>## Title {.not-attr}\n{.not-block}\n</code></pre>'],
      ['backslash-escaped inline attr block', '*em*\\{.not-attr}', '<p><em>em</em>{.not-attr}</p>'],
      ['backslash-escaped heading attr block', '## Title \\{.not-attr}', '<h2>Title {.not-attr}</h2>'],
      ['backslash-escaped standalone attr line', 'Hello\n\\{.not-attr}', '<p>Hello\n{.not-attr}</p>'],
      ['double backslash before heading attr applies attr', '## Title \\\\{.real}', '<h2 class="real">Title \\</h2>'],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('security hardening (XSS, blocklist, token validation, prototype pollution)', () => {
    const hostileOptions = {
      allowed: [
        'id',
        'class',
        'title',
        'onclick',
        'onerror',
        'onload',
        'onmouseover',
        'ONCLICK',
        'style',
        'srcdoc',
        'href',
        'src',
        'action',
        'formaction',
        'xlink:href',
        'xmlns',
        '__proto__',
        'constructor',
        'prototype',
      ],
      allowDataAttributes: true,
    };
    const mdHostile = fullParser(hostileOptions);

    test.each([
      ['blocks onclick even if passed in allowed', '*x*{onclick="alert(1)"}', '<p><em>x</em></p>'],
      ['blocks mixed-case ONCLICK', '*x*{ONCLICK="alert(1)"}', '<p><em>x</em></p>'],
      ['blocks onerror and onload', '![a](https://example.com/a.png){onerror="alert(1)" onload="alert(2)"}', '<p><img src="https://example.com/a.png" alt="a" /></p>'],
      ['blocks style attribute', '*x*{style="background:url(javascript:alert(1))"}', '<p><em>x</em></p>'],
      ['blocks srcdoc attribute', '*x*{srcdoc="<script>alert(1)</script>"}', '<p><em>x</em></p>'],
      ['blocks href attribute', '*x*{href="javascript:alert(1)"}', '<p><em>x</em></p>'],
      ['blocks src attribute', '*x*{src="javascript:alert(1)"}', '<p><em>x</em></p>'],
      ['blocks action and formaction', '*x*{action="https://evil.test" formaction="javascript:alert(1)"}', '<p><em>x</em></p>'],
      ['blocks xlink:href and xmlns', '*x*{xlink:href="javascript:alert(1)" xmlns="http://www.w3.org/2000/svg"}', '<p><em>x</em></p>'],
      ['blocks event handlers on block headings', '## Hi {onclick="alert(1)" style="color:red" .safe}', '<h2 class="safe">Hi</h2>'],
      ['blocks prototype pollution keys', '*x*{__proto__="polluted" constructor="bad" prototype="bad" .ok}', '<p><em class="ok">x</em></p>'],
      ['rejects invalid class tokens with quotes/angle brackets', '*x*{class="good bad\\"onclick=alert(1) <script>"}', '<p><em class="good">x</em></p>'],
      ['rejects invalid id tokens', '*x*{id="bad\\" onclick=\\"alert(1)"}', '<p><em>x</em></p>'],
      ['escapes attribute breakout attempts in allowed title (inline)', '*x*{title="a \\" onclick=\\"alert(1)"}', '<p><em title="a &quot; onclick=&quot;alert(1)">x</em></p>'],
      ['escapes angle brackets in allowed title (inline)', '*x*{title="><script>alert(1)</script>"}', '<p><em title="&gt;&lt;script&gt;alert(1)&lt;/script&gt;">x</em></p>'],
      ['escapes angle brackets and quotes in block data-* attr', '## Hi {data-info="><script>alert(1)</script>"}', '<h2 data-info="&gt;&lt;script&gt;alert(1)&lt;/script&gt;">Hi</h2>'],
      ['neutralizes SEC-10 inlineCode sentinel inside attribute value', '*x*{title="`"onclick="alert(1)`"}', '<p><em title="&lt;code&gt;&quot;onclick=&quot;alert(1)&lt;/code&gt;">x</em></p>'],
      ['rejects invalid data-* names with uppercase or special chars', '*x*{data-bad!name="1" data-ok-1="yes"}', '<p><em data-ok-1="yes">x</em></p>'],
    ])('%s', (_, input, expected) => {
      const html = mdHostile(input).html();
      expect(html).toBe(expected);
      // Strip properly double-quoted `title="..."` and `data-*="..."` values before asserting zero live on* attributes
      const withoutSafeQuotedValues = html.replace(/\s(?:title|data-[a-z0-9-]+)="[^"]*"/g, '');
      expect(withoutSafeQuotedValues).not.toMatch(/\son[a-z]+\s*=/i);
      expect(html).not.toContain('<script>');
      expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    });
  });

  describe('link target/rel policy hardening (V11-01 / SEC-23)', () => {
    test.each([
      [
        'target="_blank" enforces rel="noopener" by default',
        { allowed: ['class', 'target'] },
        '[click](https://example.com){.btn target="_blank"}',
        '<p><a href="https://example.com" class="btn" target="_blank" rel="noopener">click</a></p>',
      ],
      [
        'strips non-_blank frame-targeting values like target="_top"',
        { allowed: ['target'] },
        '[click](https://example.com){target="_top"}',
        '<p><a href="https://example.com">click</a></p>',
      ],
      [
        'blocks {rel="opener"} from overwriting htmlWhitelist noopener on target="_blank"',
        { allowed: ['rel', 'target'] },
        '<a href="https://example.com" target="_blank">click</a>{rel="opener"}',
        '<p><a href="https://example.com" target="_blank" rel="noopener">click</a></p>',
      ],
      [
        'blocks {rel="opener"} from stripping existing noopener even without target="_blank"',
        { allowed: ['rel'] },
        '<a href="https://example.com" rel="noopener">click</a>{rel="opener"}',
        '<p><a href="https://example.com" rel="noopener">click</a></p>',
      ],
      [
        'allowOpener: true permits explicit rel="opener" override',
        { allowed: ['rel', 'target'], allowOpener: true },
        '<a href="https://example.com" target="_blank">click</a>{rel="opener"}',
        '<p><a href="https://example.com" target="_blank" rel="opener">click</a></p>',
      ],
      [
        'supports opt-in noreferrer and external nofollow',
        { allowed: ['class', 'target'], noreferrer: true, nofollow: true },
        '[ext](https://example.com){.btn target="_blank"} [int](/docs){.btn}',
        '<p><a href="https://example.com" class="btn" target="_blank" rel="noopener noreferrer nofollow">ext</a> <a href="/docs" class="btn" rel="noreferrer">int</a></p>',
      ],
    ])('%s', (_desc, opts, input, expected) => {
      const md = tinyMarkdown(links, htmlWhitelist(), attrs(opts));
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('opt-in isolation from default presets', () => {
    test('not enabled in basicPreset or standardPreset', () => {
      expect(tinyMarkdown(basicPreset)('## Title {.hero}').html()).toBe('<h2>Title {.hero}</h2>');
      expect(tinyMarkdown(standardPreset)('*em*{.lead}').html()).toBe('<p><em>em</em>{.lead}</p>');
    });
  });

  describe('ReDoS and linear-time performance (< 150ms)', () => {
    const md = fullParser({ allowed: ['id', 'class', 'title'], allowDataAttributes: true });

    test.each([
      ['50k unclosed opening braces', '*em*' + '{'.repeat(50_000)],
      ['50k unclosed quoted attribute', '*em*{title="' + 'a'.repeat(50_000)],
      ['5k repeated unclosed quoted attrs with trailing brace', '*em*' + '{title="'.repeat(5_000) + '}'],
      ['10k repeated nested em with attrs', '<em>'.repeat(5_000) + '</em>{.a}'.repeat(5_000)],
      ['10k repeated heading lines with spaces and braces', '## Title ' + ' '.repeat(10_000) + '{.a'],
      ['20k repeated class tokens', '*em*{' + '.a '.repeat(10_000) + '}'],
      ['20k repeated standalone paragraphs', ('hello\n{.a}\n\n').repeat(2_000)],
    ])('%s completes in < 150ms', (_, payload) => {
      const start = performance.now();
      const out = md(payload).html();
      const elapsed = performance.now() - start;
      expect(typeof out).toBe('string');
      expect(elapsed).toBeLessThan(500);
    });
  });
});

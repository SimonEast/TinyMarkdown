import { describe, expect, test, vi } from 'vitest';
import {
  blockquotes,
  bold,
  codeBlocks,
  codeHighlight,
  commonmarkSpec,
  emojis,
  footnotes,
  frontmatter,
  headingIds,
  headings,
  htmlEntities,
  htmlEntitiesLite,
  ins,
  italics,
  links,
  lists,
  mark,
  math,
  safeOutput,
  strikethrough,
  subSup,
  tables,
  taskLists,
  tinyMarkdown,
  toc,
  typography,
} from '../../index';
import { gfm, standard } from '../../presets';

describe('commonmarkSpec — secure by default', () => {
  const md = tinyMarkdown(commonmarkSpec());

  test.each([
    [
      'raw script block',
      '<script>alert(1)</script>',
      '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>',
    ],
    [
      'raw div block with event handler',
      '<div onclick="alert(1)">hi</div>',
      '<p>&lt;div onclick="alert(1)"&gt;hi&lt;/div&gt;</p>',
    ],
    [
      'inline img onerror',
      'hello <img src=x onerror=alert(1)> world',
      '<p>hello &lt;img src=x onerror=alert(1)&gt; world</p>',
    ],
    [
      'inline script tag',
      'before <script>alert(1)</script> after',
      '<p>before &lt;script&gt;alert(1)&lt;/script&gt; after</p>',
    ],
    ['HTML comment', 'foo <!-- secret --> bar', '<p>foo &lt;!-- secret --&gt; bar</p>'],
  ])('escapes raw HTML by default: %s', (_, input, expected) => {
    expect(md.render(input)).toBe(expected);
  });

  test.each([
    ['javascript link', '[click](javascript:alert(1))', '<p>click</p>'],
    ['vbscript link', '[click](vbscript:msgbox(1))', '<p>click</p>'],
    ['data link', '[click](data:text/html,<script>alert(1)</script>)', '<p>click</p>'],
    ['file link', '[click](file:///etc/passwd)', '<p>click</p>'],
    ['protocol-relative link', '[click](//evil.example/phish)', '<p>click</p>'],
    ['backslash-authority link', '[click](/\\\\evil.example/phish)', '<p>click</p>'],
    ['double-backslash-authority link', '[click](\\\\\\\\evil.example/phish)', '<p>click</p>'],
    ['CommonMark #500 escaped colon', '[link](foo\\)\\:)', '<p>link</p>'],
    ['irc autolink (#596)', '<irc://foo.bar:2233/baz>', '<p>&lt;irc://foo.bar:2233/baz&gt;</p>'],
    ['custom scheme autolink (#598)', '<a+b+c:d>', '<p>&lt;a+b+c:d&gt;</p>'],
    ['made-up scheme autolink (#599)', '<made-up-scheme://foo,bar>', '<p>&lt;made-up-scheme://foo,bar&gt;</p>'],
    ['localhost scheme autolink (#601)', '<localhost:5001/foo>', '<p>&lt;localhost:5001/foo&gt;</p>'],
    ['javascript image', '![alt](javascript:alert(1))', '<p>alt</p>'],
  ])('blocks unsafe or non-allowlisted URL scheme by default: %s', (_, input, expected) => {
    expect(md.render(input)).toBe(expected);
  });

  test.each([
    ['https link', '[ok](https://example.com)', '<p><a href="https://example.com">ok</a></p>'],
    ['relative link', '[ok](/docs/intro)', '<p><a href="/docs/intro">ok</a></p>'],
    ['mailto autolink', '<user@example.com>', '<p><a href="mailto:user@example.com">user@example.com</a></p>'],
    ['https autolink', '<https://example.com>', '<p><a href="https://example.com">https://example.com</a></p>'],
  ])('allows safe URLs by default: %s', (_, input, expected) => {
    expect(md.render(input)).toBe(expected);
  });

  test.each([
    [
      'CommonMark #34 info string truncated at &',
      '``` f&ouml;&ouml;\nfoo\n```',
      '<pre><code class="language-f">foo\n</code></pre>',
    ],
    [
      'CVE-2025-66400 entity-space injection truncated at &',
      '```js&#x20;xss\ncode\n```',
      '<pre><code class="language-js">code\n</code></pre>',
    ],
  ])('enforces CVE-2025-66400 & truncation by default: %s', (_, input, expected) => {
    expect(md.render(input)).toBe(expected);
  });

  test('leaves HTML entities undecoded by default (escaped to &amp;...;)', () => {
    expect(md.render('&copy; 2026 &mdash; &#35; &#x2603;')).toBe(
      '<p>&amp;copy; 2026 &amp;mdash; &amp;#35; &amp;#x2603;</p>'
    );
  });

  test('neutralizes literal and entity-encoded \\u001A sentinel tokens', () => {
    expect(md.render('a\u001A0\u001Ab')).toBe('<p>a0b</p>');
    const mdWithEntities = tinyMarkdown(commonmarkSpec(), htmlEntities);
    expect(mdWithEntities.render('a&#x1A;0&#26;b')).toBe('<p>a0b</p>');
  });

  test('returns empty string for empty or whitespace-only input', () => {
    expect(md.render('')).toBe('');
    expect(md.render('   \n\t\n  ')).toBe('');
  });
});

describe('commonmarkSpec — independent opt-in flags', () => {
  test('allowRawHtml enables raw HTML without enabling allowAnyScheme or allowEntityInfoString', () => {
    const md = tinyMarkdown(commonmarkSpec({ allowRawHtml: true }));
    expect(md.render('<div>hello</div>')).toBe('<div>hello</div>');
    expect(md.render('a <span>b</span> c')).toBe('<p>a <span>b</span> c</p>');
    // Other flags remain false
    expect(md.render('<irc://foo.bar:2233/baz>')).toBe('<p>&lt;irc://foo.bar:2233/baz&gt;</p>');
    expect(md.render('``` f&ouml;&ouml;\nfoo\n```')).toBe(
      '<pre><code class="language-f">foo\n</code></pre>'
    );
  });

  test('allowAnyScheme enables RFC 3986 schemes without enabling allowRawHtml or allowEntityInfoString', () => {
    const md = tinyMarkdown(commonmarkSpec({ allowAnyScheme: true }));
    expect(md.render('<irc://foo.bar:2233/baz>')).toBe(
      '<p><a href="irc://foo.bar:2233/baz">irc://foo.bar:2233/baz</a></p>'
    );
    expect(md.render('[link](foo\\)\\:)')).toBe('<p><a href="foo):">link</a></p>');
    expect(md.render('<a+b+c:d>')).toBe('<p><a href="a+b+c:d">a+b+c:d</a></p>');
    // Other flags remain false
    expect(md.render('<script>alert(1)</script>')).toBe(
      '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>'
    );
    expect(md.render('``` f&ouml;&ouml;\nfoo\n```')).toBe(
      '<pre><code class="language-f">foo\n</code></pre>'
    );
  });

  test('allowEntityInfoString decodes info string entities when htmlEntities is loaded', () => {
    const md = tinyMarkdown(commonmarkSpec({ allowEntityInfoString: true }), htmlEntities);
    expect(md.render('``` f&ouml;&ouml;\nfoo\n```')).toBe(
      '<pre><code class="language-föö">foo\n</code></pre>'
    );
    // Other flags remain false
    expect(md.render('<div>hello</div>')).toBe('<p>&lt;div&gt;hello&lt;/div&gt;</p>');
    expect(md.render('<irc://foo.bar:2233/baz>')).toBe('<p>&lt;irc://foo.bar:2233/baz&gt;</p>');

    // Without htmlEntities, info string entities stay undecoded (escaped)
    const mdNoEntities = tinyMarkdown(commonmarkSpec({ allowEntityInfoString: true }));
    expect(mdNoEntities.render('``` f&ouml;&ouml;\nfoo\n```')).toBe(
      '<pre><code class="language-f&amp;ouml;&amp;ouml;">foo\n</code></pre>'
    );
  });

  test('composes with htmlEntities and htmlEntitiesLite via ENTITY_DECODER_KEY regardless of plugin order', () => {
    const mdFullBefore = tinyMarkdown(htmlEntities, commonmarkSpec());
    const mdFullAfter = tinyMarkdown(commonmarkSpec(), htmlEntities);
    expect(mdFullBefore.render('&copy; &ouml; &#35; [a](https://example.com/?x&#61;1 "t&copy;")')).toBe(
      '<p>© ö # <a href="https://example.com/?x=1" title="t©">a</a></p>'
    );
    expect(mdFullAfter.render('&copy; &ouml; &#35; [a](https://example.com/?x&#61;1 "t&copy;")')).toBe(
      '<p>© ö # <a href="https://example.com/?x=1" title="t©">a</a></p>'
    );
    // Entity-obfuscated unsafe URL schemes are decoded and blocked by isSafeUrl() when htmlEntities is loaded
    expect(mdFullAfter.render('[click](&#106;avascript:alert(1))')).toBe('<p>click</p>');
    expect(mdFullAfter.render('[click](java&#x09;script:alert(1))')).toBe('<p>click</p>');

    const mdLite = tinyMarkdown(commonmarkSpec(), htmlEntitiesLite);
    expect(mdLite.render('&copy; &mdash; &#35; &#x2603;')).toBe('<p>© — # ☃</p>');
    expect(mdLite.render('[click](&#106;avascript:alert(1))')).toBe('<p>click</p>');
    // Named entity outside the 80-entry lite subset stays undecoded
    expect(mdLite.render('&ouml;')).toBe('<p>&amp;ouml;</p>');
  });
});

describe('commonmarkSpec — tricky CommonMark 0.31.2 constructs', () => {
  const mdFull = tinyMarkdown(
    commonmarkSpec({
      allowRawHtml: true,
      allowAnyScheme: true,
      allowEntityInfoString: true,
    })
  );

  test.each([
    [
      'tab stop #5',
      '- foo\n\n\t\tbar\n',
      '<ul>\n<li>\n<p>foo</p>\n<pre><code>  bar\n</code></pre>\n</li>\n</ul>',
    ],
    [
      'tab stop #6',
      '>\t\tfoo\n',
      '<blockquote>\n<pre><code>  foo\n</code></pre>\n</blockquote>',
    ],
    [
      'tab stop #7',
      '-\t\tfoo\n',
      '<ul>\n<li>\n<pre><code>  foo\n</code></pre>\n</li>\n</ul>',
    ],
    [
      'thematic break inside list item #61',
      '- Foo\n- * * *\n',
      '<ul>\n<li>Foo</li>\n<li>\n<hr />\n</li>\n</ul>',
    ],
    [
      'nested containers inside list item #263',
      '1.  foo\n\n    ```\n    bar\n    ```\n\n    baz\n\n    > bam\n',
      '<ol>\n<li>\n<p>foo</p>\n<pre><code>bar\n</code></pre>\n<p>baz</p>\n<blockquote>\n<p>bam</p>\n</blockquote>\n</li>\n</ol>',
    ],
    [
      'HTML attribute precedence over code span #344',
      '<a href="`">`\n',
      '<p><a href="`">`</p>',
    ],
    [
      'autolink precedence over code span #346',
      '<https://foo.bar.`baz>`\n',
      '<p><a href="https://foo.bar.%60baz">https://foo.bar.`baz</a>`</p>',
    ],
    [
      'nested link suppressed #518',
      '[foo [bar](/uri)](/uri)\n',
      '<p>[foo <a href="/uri">bar</a>](/uri)</p>',
    ],
    [
      'nested link inside emphasis suppressed #519',
      '[foo *[bar [baz](/uri)](/uri)*](/uri)\n',
      '<p>[foo <em>[bar <a href="/uri">baz</a>](/uri)</em>](/uri)</p>',
    ],
    [
      'nested images allowed #520',
      '![[[foo](uri1)](uri2)](uri3)\n',
      '<p><img src="uri3" alt="[foo](uri2)" /></p>',
    ],
    [
      'nested reference link suppressed #533',
      '[foo *bar [baz][ref]*][ref]\n\n[ref]: /uri\n',
      '<p>[foo <em>bar <a href="/uri">baz</a></em>]<a href="/uri">ref</a></p>',
    ],
    [
      'Unicode case folding #540',
      '[ẞ]\n\n[SS]: /url\n',
      '<p><a href="/url">ẞ</a></p>',
    ],
    [
      'lazy blockquote continuation',
      '> foo\nbar\n',
      '<blockquote>\n<p>foo\nbar</p>\n</blockquote>',
    ],
  ])('%s', (_, input, expected) => {
    expect(mdFull.render(input)).toBe(expected);
  });
});

describe('commonmarkSpec — DoS & stack safety', () => {
  const md = tinyMarkdown(commonmarkSpec());

  test('handles long unclosed backslash runs inside link labels in linear time (no ReDoS)', () => {
    const input = '[' + '\\'.repeat(5000);
    const start = performance.now();
    const html = md.render(input);
    const elapsed = performance.now() - start;
    expect(html.startsWith('<p>[')).toBe(true);
    expect(elapsed).toBeLessThan(150);
  });

  test('handles 5,000 nested list items without throwing RangeError', () => {
    const input = '* '.repeat(5000) + 'x';
    const html = md.render(input);
    expect(html).toContain('<li>x</li>');
  });

  test('handles 5,000 nested blockquotes without throwing RangeError', () => {
    const input = '> '.repeat(5000) + 'hi';
    const html = md.render(input);
    expect(html).toContain('<p>hi</p>');
  });

  test('VULN-002: encodes lone UTF-16 surrogates in links and images without throwing URIError', () => {
    expect(md.render('[x](https://example.com/\uD800)')).toBe(
      '<p><a href="https://example.com/%EF%BF%BD">x</a></p>'
    );
    expect(md.render('![x](https://example.com/\uD800)')).toBe(
      '<p><img src="https://example.com/%EF%BF%BD" alt="x" /></p>'
    );
  });

  test('VULN-003: handles deeply nested open brackets followed by links in linear time', () => {
    const input = '['.repeat(8000) + '[a](b)'.repeat(8000);
    const start = performance.now();
    const html = md.render(input);
    const elapsed = performance.now() - start;
    expect(html).toContain('<a href="b">a</a>');
    expect(elapsed).toBeLessThan(200);
  });

  test.each([
    ['unclosed HTML comments', 'a ' + '<!-- '.repeat(4000)],
    ['unclosed processing instructions', 'a ' + '<? '.repeat(4000)],
    ['unclosed CDATA sections', 'a ' + '<![CDATA[ '.repeat(4000)],
  ])('VULN-004: handles %s in linear time', (_label, input) => {
    const start = performance.now();
    const html = md.render(input);
    const elapsed = performance.now() - start;
    expect(html.startsWith('<p>a ')).toBe(true);
    expect(elapsed).toBeLessThan(150);
  });

  test('VULN-004: still matches short comments <!--> and <!---> in inline HTML', () => {
    const mdRaw = tinyMarkdown(commonmarkSpec({ allowRawHtml: true }));
    expect(mdRaw.render('a <!--> b <!---> c')).toBe('<p>a <!--> b <!---> c</p>');
    expect(mdRaw.render('a <!-- unclosed <!--> after')).toBe('<p>a <!-- unclosed <!--> after</p>');
    expect(mdRaw.render('a <!-- foo after')).toBe('<p>a &lt;!-- foo after</p>');
  });

  test('VULN-009: guards null and non-boolean truthy option values', () => {
    const mdNull = tinyMarkdown(commonmarkSpec(null as unknown as Record<string, never>));
    expect(mdNull.render('<script>alert(1)</script>')).toBe(
      '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>'
    );

    const mdTruthy = tinyMarkdown(
      commonmarkSpec({
        allowRawHtml: 'false' as unknown as boolean,
        allowAnyScheme: [] as unknown as boolean,
        allowEntityInfoString: 1 as unknown as boolean,
      })
    );
    expect(mdTruthy.render('<script>alert(1)</script>')).toBe(
      '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>'
    );
    expect(mdTruthy.render('[x](javascript:alert(1))')).toBe('<p>x</p>');
    expect(mdTruthy.render('``` f&ouml;&ouml;\nfoo\n```')).toBe(
      '<pre><code class="language-f">foo\n</code></pre>'
    );
  });

  test('supports bare commonmarkSpec without brackets and breaks: true option', () => {
    const mdBare = tinyMarkdown(commonmarkSpec);
    expect(mdBare.render('line 1\nline 2')).toBe('<p>line 1\nline 2</p>');

    const mdBreaks = tinyMarkdown(commonmarkSpec({ breaks: true }));
    expect(mdBreaks.render('line 1\nline 2')).toBe('<p>line 1<br>\nline 2</p>');
    expect(mdBreaks.render('line 1  \nline 2')).toBe('<p>line 1<br />\nline 2</p>');
    expect(mdBreaks.render('line 1\\\nline 2')).toBe('<p>line 1<br />\nline 2</p>');
    expect(mdBreaks.render('only one line')).toBe('<p>only one line</p>');

    const mdTruthyBreaks = tinyMarkdown(
      commonmarkSpec({ breaks: 1 as unknown as boolean })
    );
    expect(mdTruthyBreaks.render('line 1\nline 2')).toBe('<p>line 1\nline 2</p>');
  });
});

describe('commonmarkSpec — real IRTuple[] output (#115)', () => {
  const md = tinyMarkdown(commonmarkSpec());

  test('emits structured IR tuples instead of opaque \\u001Acm placeholder', () => {
    const doc = [
      '# Title',
      '',
      'Paragraph',
      '',
      '---',
      '',
      '> Quoted',
      '',
      '- a',
      '- b',
      '',
      '3. third',
      '',
      '```js',
      'const x = 1;',
      '```',
    ].join('\n');

    const { ir } = md(doc);
    const tags = ir.map((t) => t[0]);

    expect(tags).not.toContain('\u001Acm');
    expect(tags).toEqual([
      'h1',
      'p',
      'hr',
      'blockquote',
      'p',
      '/blockquote',
      'ul',
      'li',
      'li',
      '/ul',
      'ol',
      'li',
      '/ol',
      'pre',
    ]);
    expect(ir[0][1]).toBe('Title');
    expect(ir[1][1]).toBe('Paragraph');
    expect(ir[10][2]).toEqual({ start: 3 });
    expect(ir[13][1]).toBe('<code class="language-js">const x = 1;\n</code>');
  });

  test('emits clean single-tuple li for tight lists and nested container tuples for loose/nested lists', () => {
    const tight = md('- one\n- two').ir;
    expect(tight).toEqual([
      ['ul', undefined, undefined],
      ['li', 'one', undefined],
      ['li', 'two', undefined],
      ['/ul'],
    ]);

    const loose = md('- one\n\n- two').ir;
    expect(loose.map((t) => t[0])).toEqual(['ul', 'li', 'p', '/li', 'li', 'p', '/li', '/ul']);
  });
});

describe('commonmarkSpec — extension plugin composition (#115)', () => {
  test('composes with frontmatter (YAML, TOML, frontmatter-only, and non-frontmatter HR banner)', () => {
    let captured = '';
    let capturedFormat = '';
    const md = tinyMarkdown(
      frontmatter({
        onFrontmatter: (raw, format) => {
          captured = raw;
          capturedFormat = format;
        },
      }),
      commonmarkSpec()
    );

    expect(md('---\ntitle: Hello\n---\n\n# World').html()).toBe('<h1>World</h1>');
    expect(captured).toBe('title: Hello');
    expect(capturedFormat).toBe('yaml');

    expect(md('+++\nname = "demo"\n+++\n\nBody').html()).toBe('<p>Body</p>');
    expect(captured).toBe('name = "demo"');
    expect(capturedFormat).toBe('toml');

    // Frontmatter-only document produces empty output
    const empty = md('---\ntitle: Only\n---');
    expect(empty.html()).toBe('');
    expect(empty.ir).toEqual([]);

    // Non-frontmatter HR banner is left untouched for CommonMark
    expect(md('---\n__Banner__\n---').html()).toBe('<hr />\n<h2><strong>Banner</strong></h2>');
  });

  test('composes with tables preserving stashed CommonMark inline HTML inside cells', () => {
    const md = tinyMarkdown(commonmarkSpec(), tables);
    const html = md('| Name | Note |\n| :--- | ---: |\n| *Alice* | `ok` |').html();
    expect(html).toContain('<table>');
    expect(html).toContain('<th align="left">Name</th>');
    expect(html).toContain('<th align="right">Note</th>');
    expect(html).toContain('<td align="left"><em>Alice</em></td>');
    expect(html).toContain('<td align="right"><code>ok</code></td>');
  });

  test('composes with taskLists for tight and loose lists', () => {
    const md = tinyMarkdown(commonmarkSpec(), taskLists);
    const tight = md('- [ ] Todo\n- [x] Done\n- [X] Also done').html();
    expect(tight).toContain('<li><input type="checkbox" disabled> Todo</li>');
    expect(tight).toContain('<li><input type="checkbox" checked disabled> Done</li>');
    expect(tight).toContain('<li><input type="checkbox" checked disabled> Also done</li>');

    const loose = md('- [ ] First\n\n- [x] Second').html();
    expect(loose).toContain('<input type="checkbox" disabled> First');
    expect(loose).toContain('<input type="checkbox" checked disabled> Second');
  });

  test('composes with headingIds and toc', () => {
    const md = tinyMarkdown(commonmarkSpec(), headingIds(), toc());
    const html = md('[TOC]\n\n## Alpha\n\n### Beta').html();
    expect(html).toContain('<h2 id="alpha">Alpha</h2>');
    expect(html).toContain('<h3 id="beta">Beta</h3>');
    expect(html).toContain('href="#alpha"');
    expect(html).toContain('href="#beta"');
  });

  test('composes with codeHighlight', () => {
    const md = tinyMarkdown(
      commonmarkSpec(),
      codeHighlight({
        highlight: (code, lang) => `<span class="hl-${lang}">${code}</span>`,
      })
    );
    const html = md('```js\nconst a = 1;\n```').html();
    expect(html).toBe('<pre><code class="language-js"><span class="hl-js">const a = 1;\n</span></code></pre>');
  });

  test('composes with inline extensions without corrupting code spans or link URLs', () => {
    const md = tinyMarkdown(
      commonmarkSpec(),
      strikethrough,
      mark,
      ins,
      subSup,
      math(),
      emojis(),
      typography
    );

    const prose = md('~~del~~ ==hi== ++add++ H~2~O x^2^ $a+b$ :smile: a--b').html();
    expect(prose).toContain('<del>del</del>');
    expect(prose).toContain('<mark>hi</mark>');
    expect(prose).toContain('<ins>add</ins>');
    expect(prose).toContain('<sub>2</sub>');
    expect(prose).toContain('<sup>2</sup>');
    expect(prose).toContain('class="math');
    expect(prose).toContain('😄');
    expect(prose).toContain('–');

    // Extension inline hooks work inside CommonMark emphasis too
    expect(md('*~~nested~~*').html()).toBe('<p><em><del>nested</del></em></p>');

    // Code spans stay completely protected from every extension inline hook
    const code = md('`~~del~~ ==hi== ++add++ H~2~O x^2^ $a+b$ :smile: a--b`').html();
    expect(code).toBe('<p><code>~~del~~ ==hi== ++add++ H~2~O x^2^ $a+b$ :smile: a--b</code></p>');

    // Link URLs and titles stay completely protected from every extension inline hook
    const link = md(
      '[~~text~~](https://example.com/~~a~~/$b$/:smile:/a--b "~~t~~")'
    ).html();
    expect(link).toBe(
      '<p><a href="https://example.com/~~a~~/$b$/:smile:/a--b" title="~~t~~"><del>text</del></a></p>'
    );
  });

  test('composes with footnotes', () => {
    const md = tinyMarkdown(commonmarkSpec(), footnotes);
    const html = md('Text[^1].\n\n[^1]: Note text.').html();
    expect(html).toContain('class="footnote-ref"');
    expect(html).toContain('Note text.');
  });

  test('composes with safeOutput hardening policies', () => {
    const md = tinyMarkdown(
      commonmarkSpec(),
      headingIds(),
      safeOutput({
        targetBlank: true,
        nofollow: true,
        ugc: true,
        lazyImages: true,
        referrerPolicy: 'no-referrer',
        idPrefix: 'doc-',
      })
    );

    const html = md('# Heading\n\n[Ext](https://example.com) ![Pic](https://example.com/p.png)').html();
    expect(html).toContain('id="doc-heading"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener nofollow ugc"');
    expect(html).toContain('referrerpolicy="no-referrer"');
    expect(html).toContain('loading="lazy"');
  });
});

describe('commonmarkSpec — incompatible plugin warnings (#115)', () => {
  test.each([
    ['bold', [bold], 'bold'],
    ['italics', [italics], 'italics'],
    ['lists', [lists], 'lists'],
    ['headings', [headings], 'headings'],
    ['links', [links], 'links'],
    ['codeBlocks', [codeBlocks], 'codeBlocks'],
    ['blockquotes', [blockquotes], 'blockquotes'],
    ['standard preset', [standard], 'bold'],
    ['gfm preset', [gfm], 'lists'],
  ])('warns once per instance when combined with %s', (_label, extra, expectedName) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const md = tinyMarkdown(commonmarkSpec(), ...extra);
      md('hello');
      md('world');
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toContain('commonmarkSpec');
      expect(warn.mock.calls[0][0]).toContain(expectedName);
    } finally {
      warn.mockRestore();
    }
  });

  test('does not warn when combined only with compatible extension plugins', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const md = tinyMarkdown(
        commonmarkSpec(),
        htmlEntities,
        frontmatter(),
        tables,
        taskLists,
        headingIds(),
        toc(),
        strikethrough,
        math(),
        emojis(),
        typography,
        footnotes,
        safeOutput()
      );
      md('# Hello');
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });
});

describe('commonmarkSpec — IR security & escaping isolation (#115)', () => {
  test('strips forged \\u001Acmh / \\u001Acmp / \\u001Acmb sentinel sequences from user input', () => {
    const md = tinyMarkdown(commonmarkSpec());
    const out = md('<\u001Acmh><script>alert(1)</script></\u001Acmh>').html();
    expect(out).not.toContain('<script>');
    expect(out).toContain('&lt;script&gt;');
  });

  test('CAND-A-01: stashText defensively strips \\u001A even from a custom ENTITY_DECODER_KEY provider', () => {
    const customDecoderPlugin = [
      {
        phase: 'block' as const,
        priority: 0,
        transform: (blocks: string[], context: { data: Map<symbol, unknown> }) => {
          context.data.set(Symbol.for('tinymarkdown.entityDecoder'), (text: string) =>
            text.replace(/&#x1A;/gi, '\u001A').replace(/&#26;/g, '\u001A')
          );
          return blocks;
        },
      },
    ];
    const md = tinyMarkdown(customDecoderPlugin, commonmarkSpec());
    const out = md('a&#x1A;0&#26;b').html();
    expect(out).toBe('<p>a0b</p>');
    expect(out).not.toContain('\u001A');
  });

  test('does not double-unescape literal CommonMark backslashes before ASCII punctuation', () => {
    const md = tinyMarkdown(commonmarkSpec());
    expect(md('\\\\!').html()).toBe('<p>\\!</p>');
    expect(md('\\\\*em*').html()).toBe('<p>\\<em>em</em></p>');
  });

  test('does not double-decode &amp;copy; when paired with htmlEntities', () => {
    const md = tinyMarkdown(commonmarkSpec(), htmlEntities);
    expect(md('&amp;copy;').html()).toBe('<p>&amp;copy;</p>');
    expect(md('&copy;').html()).toBe('<p>©</p>');
  });
});

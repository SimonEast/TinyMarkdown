import { describe, expect, test } from 'vitest';
import { commonmarkSpec, htmlEntities, htmlEntitiesLite, tinyMarkdown } from '../../index';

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

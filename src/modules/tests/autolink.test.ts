import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { autolink } from '../autolink';
import { links } from '../links';
import { images } from '../images';
import { inlineCode } from '../inlineCode';
import { codeBlocks } from '../codeBlocks';
import { bold } from '../bold';
import { htmlWhitelist } from '../htmlWhitelist';
import { htmlUnrestricted } from '../htmlUnrestricted';

describe('autolink plugin - default options', () => {
  const md = tinyMarkdown(autolink());

  test.each([
    ['https://example.com', '<p><a href="https://example.com">https://example.com</a></p>'],
    [
      'http://example.com/path?a=1&b=2#sec',
      '<p><a href="http://example.com/path?a=1&amp;b=2#sec">http://example.com/path?a=1&amp;b=2#sec</a></p>',
    ],
    [
      'Visit https://example.com and http://test.org today',
      '<p>Visit <a href="https://example.com">https://example.com</a> and <a href="http://test.org">http://test.org</a> today</p>',
    ],
    ['<https://example.com>', '<p><a href="https://example.com">https://example.com</a></p>'],
    [
      '<http://example.com/foo?x=1&y=2>',
      '<p><a href="http://example.com/foo?x=1&amp;y=2">http://example.com/foo?x=1&amp;y=2</a></p>',
    ],
    // CommonMark §6.5: relative/dot host and RFC 3986 percent-encoding of `\`, `[`, `]`, `^`, `` ` ``, `{`, `|`, `}`
    ['<https://../>', '<p><a href="https://../">https://../</a></p>'],
    [
      '<https://example.com/\\[\\>',
      '<p><a href="https://example.com/%5C%5B%5C">https://example.com/\\[\\</a></p>',
    ],
    [
      '<https://example.com/a^b{c}|d>',
      '<p><a href="https://example.com/a%5Eb%7Bc%7D%7Cd">https://example.com/a^b{c}|d</a></p>',
    ],
    ['HTTPS://EXAMPLE.COM', '<p><a href="HTTPS://EXAMPLE.COM">HTTPS://EXAMPLE.COM</a></p>'],
    [
      'http://localhost:3000/api',
      '<p><a href="http://localhost:3000/api">http://localhost:3000/api</a></p>',
    ],
    [
      'http://127.0.0.1:8080/health',
      '<p><a href="http://127.0.0.1:8080/health">http://127.0.0.1:8080/health</a></p>',
    ],
    ['Use https:// for TLS', '<p>Use https:// for TLS</p>'],
    ['Empty http://. here', '<p>Empty http://. here</p>'],
    // Angle-bracket rejections (CommonMark §6.5)
    ['<>', '<p>&lt;&gt;</p>'],
    ['<foo.bar.baz>', '<p>&lt;foo.bar.baz&gt;</p>'],
  ])('auto-links explicit http/https URLs: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  test.each([
    ['Email user@example.com', '<p>Email user@example.com</p>'],
    ['Use mailto:user@example.com', '<p>Use mailto:user@example.com</p>'],
    ['<mailto:user@example.com>', '<p>&lt;mailto:user@example.com&gt;</p>'],
    ['Visit www.example.com', '<p>Visit www.example.com</p>'],
    ['See example.com/path', '<p>See example.com/path</p>'],
  ])('does not link emails or bare domains by default: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  test.each([
    ['See https://example.com.', '<p>See <a href="https://example.com">https://example.com</a>.</p>'],
    ['See https://example.com, ok', '<p>See <a href="https://example.com">https://example.com</a>, ok</p>'],
    ['See https://example.com;', '<p>See <a href="https://example.com">https://example.com</a>;</p>'],
    ['URL: https://example.com:', '<p>URL: <a href="https://example.com">https://example.com</a>:</p>'],
    ['Wow https://example.com!', '<p>Wow <a href="https://example.com">https://example.com</a>!</p>'],
    ['Really https://example.com?', '<p>Really <a href="https://example.com">https://example.com</a>?</p>'],
    ['(https://example.com)', '<p>(<a href="https://example.com">https://example.com</a>)</p>'],
    ['(https://example.com).', '<p>(<a href="https://example.com">https://example.com</a>).</p>'],
    ['(https://example.com.)', '<p>(<a href="https://example.com">https://example.com</a>.)</p>'],
    [
      'https://en.wikipedia.org/wiki/Foo_(bar)',
      '<p><a href="https://en.wikipedia.org/wiki/Foo_(bar)">https://en.wikipedia.org/wiki/Foo_(bar)</a></p>',
    ],
    [
      '(see https://en.wikipedia.org/wiki/Foo_(bar))',
      '<p>(see <a href="https://en.wikipedia.org/wiki/Foo_(bar)">https://en.wikipedia.org/wiki/Foo_(bar)</a>)</p>',
    ],
    [
      'https://en.wikipedia.org/wiki/Foo_(bar).',
      '<p><a href="https://en.wikipedia.org/wiki/Foo_(bar)">https://en.wikipedia.org/wiki/Foo_(bar)</a>.</p>',
    ],
    [
      'https://example.com/?a=1&',
      '<p><a href="https://example.com/?a=1&amp;">https://example.com/?a=1&amp;</a></p>',
    ],
  ])('handles trailing punctuation and balanced parens: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });
});

describe('autolink plugin - emails option', () => {
  const md = tinyMarkdown(autolink({ emails: true }));

  test.each([
    [
      'Contact user@example.com for help.',
      '<p>Contact <a href="mailto:user@example.com">user@example.com</a> for help.</p>',
    ],
    [
      'first.last+tag@sub.example.co.uk',
      '<p><a href="mailto:first.last+tag@sub.example.co.uk">first.last+tag@sub.example.co.uk</a></p>',
    ],
    [
      'Send to mailto:user@example.com!',
      '<p>Send to <a href="mailto:user@example.com">mailto:user@example.com</a>!</p>',
    ],
    [
      '<mailto:user@example.com>',
      '<p><a href="mailto:user@example.com">mailto:user@example.com</a></p>',
    ],
    [
      '<MAILTO:FOO@BAR.BAZ>',
      '<p><a href="MAILTO:FOO@BAR.BAZ">MAILTO:FOO@BAR.BAZ</a></p>',
    ],
    [
      '<user@example.com>',
      '<p><a href="mailto:user@example.com">user@example.com</a></p>',
    ],
    [
      '<foo+special@Bar.baz-bar0.com>',
      '<p><a href="mailto:foo+special@Bar.baz-bar0.com">foo+special@Bar.baz-bar0.com</a></p>',
    ],
    [
      '<foo\\+@bar.example.com>',
      '<p>&lt;foo+@bar.example.com&gt;</p>',
    ],
    [
      '(user@example.com).',
      '<p>(<a href="mailto:user@example.com">user@example.com</a>).</p>',
    ],
    ['Not @example.com or user@ or user@localhost', '<p>Not @example.com or user@ or user@localhost</p>'],
  ])('handles emails when enabled: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });
});

describe('autolink plugin - CommonMark angle-bracket only mode (bareUrls: false)', () => {
  const md = tinyMarkdown(autolink({ emails: true, bareUrls: false }));

  test.each([
    ['<http://foo.bar.baz>', '<p><a href="http://foo.bar.baz">http://foo.bar.baz</a></p>'],
    [
      '<https://foo.bar.baz/test?q=hello&id=22&boolean>',
      '<p><a href="https://foo.bar.baz/test?q=hello&amp;id=22&amp;boolean">https://foo.bar.baz/test?q=hello&amp;id=22&amp;boolean</a></p>',
    ],
    ['<MAILTO:FOO@BAR.BAZ>', '<p><a href="MAILTO:FOO@BAR.BAZ">MAILTO:FOO@BAR.BAZ</a></p>'],
    ['<https://../>', '<p><a href="https://../">https://../</a></p>'],
    [
      '<https://example.com/\\[\\>',
      '<p><a href="https://example.com/%5C%5B%5C">https://example.com/\\[\\</a></p>',
    ],
    [
      '<foo@bar.example.com>',
      '<p><a href="mailto:foo@bar.example.com">foo@bar.example.com</a></p>',
    ],
    [
      '<foo+special@Bar.baz-bar0.com>',
      '<p><a href="mailto:foo+special@Bar.baz-bar0.com">foo+special@Bar.baz-bar0.com</a></p>',
    ],
    // Bare URLs, bare emails, and spaced angle brackets remain plain text
    ['https://example.com', '<p>https://example.com</p>'],
    ['foo@bar.example.com', '<p>foo@bar.example.com</p>'],
    ['< https://foo.bar >', '<p>&lt; https://foo.bar &gt;</p>'],
    ['<https://foo.bar/baz bim>', '<p>&lt;https://foo.bar/baz bim&gt;</p>'],
    // Non-allowlisted schemes rejected for security
    ['<irc://foo.bar:2233/baz>', '<p>&lt;irc://foo.bar:2233/baz&gt;</p>'],
    ['<a+b+c:d>', '<p>&lt;a+b+c:d&gt;</p>'],
    ['<javascript:alert(1)>', '<p>&lt;javascript:alert(1)&gt;</p>'],
    // Backslash escape preserved (SEC-11)
    ['\\<https://example.com>', '<p>&lt;https://example.com&gt;</p>'],
    ['\\\\<https://example.com>', '<p>\\<a href="https://example.com">https://example.com</a></p>'],
  ])('CommonMark §6.5 angle-bracket autolink: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });
});

describe('autolink plugin - bareDomains option', () => {
  const md = tinyMarkdown(autolink({ bareDomains: true }));

  test.each([
    ['www.example.com', '<p><a href="https://www.example.com">www.example.com</a></p>'],
    ['example.org/docs', '<p><a href="https://example.org/docs">example.org/docs</a></p>'],
    ['docs.dev/guide', '<p><a href="https://docs.dev/guide">docs.dev/guide</a></p>'],
    ['example.co.uk/news', '<p><a href="https://example.co.uk/news">example.co.uk/news</a></p>'],
    ['Visit site.io, app.ai, and my.au.', '<p>Visit <a href="https://site.io">site.io</a>, <a href="https://app.ai">app.ai</a>, and <a href="https://my.au">my.au</a>.</p>'],
    [
      'example.com:8080/api?q=1&p=2#top',
      '<p><a href="https://example.com:8080/api?q=1&amp;p=2#top">example.com:8080/api?q=1&amp;p=2#top</a></p>',
    ],
    [
      '(see example.com/Foo_(bar)).',
      '<p>(see <a href="https://example.com/Foo_(bar)">example.com/Foo_(bar)</a>).</p>',
    ],
  ])('links bare domains with common TLDs: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  test.each([
    ['Read README.md and notes.md', '<p>Read README.md and notes.md</p>'],
    ['Edit index.ts and app.ts', '<p>Edit index.ts and app.ts</p>'],
    ['Extract archive.zip or file.zip', '<p>Extract archive.zip or file.zip</p>'],
    ['Play clip.mov and video.mov', '<p>Play clip.mov and video.mov</p>'],
    ['Version v1.0.0 and example.com.invalid', '<p>Version v1.0.0 and example.com.invalid</p>'],
    ['Email user@example.com stays plain', '<p>Email user@example.com stays plain</p>'],
  ])('ignores filenames, uncommon TLDs, and email domains: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });
});

describe('autolink plugin - combined options & non-interference', () => {
  test('links URLs, emails, and bare domains together', () => {
    const md = tinyMarkdown(autolink({ emails: true, bareDomains: true }));
    expect(
      md('See https://a.com, www.b.org, medium.com/@user, and me@c.dev.').html()
    ).toBe(
      '<p>See <a href="https://a.com">https://a.com</a>, <a href="https://www.b.org">www.b.org</a>, <a href="https://medium.com/@user">medium.com/@user</a>, and <a href="mailto:me@c.dev">me@c.dev</a>.</p>'
    );
  });

  const fullMd = tinyMarkdown(
    codeBlocks,
    inlineCode,
    htmlWhitelist(),
    images,
    links,
    bold,
    autolink({ emails: true, bareDomains: true })
  );

  test.each([
    ['[Click](https://example.com)', '<p><a href="https://example.com">Click</a></p>'],
    [
      '[https://example.com](https://example.com)',
      '<p><a href="https://example.com">https://example.com</a></p>',
    ],
    [
      '[**https://example.com**](https://example.com)',
      '<p><a href="https://example.com"><strong>https://example.com</strong></a></p>',
    ],
    [
      '![https://example.com](https://example.com/pic.png)',
      '<p><img src="https://example.com/pic.png" alt="https://example.com" /></p>',
    ],
    ['`https://example.com`', '<p><code>https://example.com</code></p>'],
    ['`user@example.com`', '<p><code>user@example.com</code></p>'],
    ['```\nhttps://example.com\n```', '<pre><code>https://example.com\n</code></pre>'],
    [
      '<a href="https://example.com">Visit site</a>',
      '<p><a href="https://example.com">Visit site</a></p>',
    ],
    [
      '<img src="https://example.com/a.png" alt="https://example.com" />',
      '<p><img src="https://example.com/a.png" alt="https://example.com" /></p>',
    ],
    [
      '**https://example.com**',
      '<p><strong><a href="https://example.com">https://example.com</a></strong></p>',
    ],
  ])('never double-links or mangles existing elements: %s', (input, expected) => {
    expect(fullMd(input).html()).toBe(expected);
  });

  test('coexists cleanly with htmlUnrestricted without swallowing angle-bracket autolinks', () => {
    const md = tinyMarkdown(inlineCode, htmlUnrestricted, autolink({ emails: true, bareUrls: false }));
    expect(md('<https://example.com> and <foo@bar.example.com> and <span>ok</span>').html()).toBe(
      '<p><a href="https://example.com">https://example.com</a> and <a href="mailto:foo@bar.example.com">foo@bar.example.com</a> and <span>ok</span></p>'
    );
  });
});

describe('autolink plugin - security (XSS & dangerous schemes)', () => {
  const md = tinyMarkdown(autolink({ emails: true, bareDomains: true }));
  const mdStrict = tinyMarkdown(inlineCode, htmlWhitelist(), autolink({ emails: true, bareUrls: false }));

  test.each([
    ['javascript:alert(1)', '<p>javascript:alert(1)</p>'],
    ['<javascript:alert(1)>', '<p>&lt;javascript:alert(1)&gt;</p>'],
    ['<JAVASCRIPT:alert(1)>', '<p>&lt;JAVASCRIPT:alert(1)&gt;</p>'],
    ['JAVASCRIPT:alert(1)', '<p>JAVASCRIPT:alert(1)</p>'],
    ['data:text/html,<script>alert(1)</script>', '<p>data:text/html,&lt;script&gt;alert(1)&lt;/script&gt;</p>'],
    ['<data:text/html,<script>alert(1)</script>>', '<p>&lt;data:text/html,&lt;script&gt;alert(1)&lt;/script&gt;&gt;</p>'],
    ['vbscript:msgbox(1)', '<p>vbscript:msgbox(1)</p>'],
    ['<vbscript:msgbox(1)>', '<p>&lt;vbscript:msgbox(1)&gt;</p>'],
    ['file:///etc/passwd', '<p>file:///etc/passwd</p>'],
    ['<file:///etc/passwd>', '<p>&lt;file:///etc/passwd&gt;</p>'],
  ])('never auto-links dangerous schemes: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  test.each([
    ['embedded space', '<https://example.com/a b>', '<p>&lt;https://example.com/a b&gt;</p>'],
    ['embedded tab', '<https://example.com/a\tb>', '<p>&lt;https://example.com/a\tb&gt;</p>'],
    ['embedded NUL control char', '<https://example.com/a\x00b>', '<p>&lt;https://example.com/a\x00b&gt;</p>'],
    ['embedded DEL control char', '<https://example.com/a\x7Fb>', '<p>&lt;https://example.com/a\x7Fb&gt;</p>'],
    ['nested angle bracket', '<https://example.com/<script>>', '<p>&lt;https://example.com/&lt;script&gt;&gt;</p>'],
    ['double quote attribute breakout', '<https://example.com/"onclick="alert(1)>', '<p>&lt;https://example.com/"onclick="alert(1)&gt;</p>'],
    ['inline code sentinel inside angle autolink (SEC-08)', '<https://example.com/`code`>', '<p>&lt;https://example.com/<code>code</code>&gt;</p>'],
    ['escaped angle autolink (SEC-11)', '\\<https://example.com>', '<p>&lt;https://example.com&gt;</p>'],
    ['escaped email autolink (SEC-11)', '\\<user@example.com>', '<p>&lt;user@example.com&gt;</p>'],
  ])('rejects unsafe angle-bracket payloads (%s)', (_label, input, expected) => {
    const out = mdStrict(input).html();
    expect(out).toBe(expected);
    expect(out).not.toContain('\u001A');
  });

  test('prevents attribute breakout and HTML injection in URLs', () => {
    const attrBreakout = md('https://example.com/"onclick="alert(1)').html();
    expect(attrBreakout).not.toContain('<a href="https://example.com/"onclick=');
    expect(attrBreakout).toBe('<p><a href="https://example.com/">https://example.com/</a>"onclick="alert(1)</p>');

    const angleBreakout = md('<https://example.com/"onclick="alert(1)>').html();
    expect(angleBreakout).not.toContain('onclick="alert(1)">');

    const scriptInjection = md('https://example.com/<script>alert(1)</script>').html();
    expect(scriptInjection).not.toContain('<script>');
    expect(scriptInjection).toBe(
      '<p><a href="https://example.com/">https://example.com/</a>&lt;script&gt;alert(1)&lt;/script&gt;</p>'
    );
  });
});

describe('autolink plugin - ReDoS resistance', () => {
  const md = tinyMarkdown(autolink({ emails: true, bareDomains: true }));

  test.each([
    ['long alphanumeric run', 'a'.repeat(50000)],
    ['repeated dot-separated labels', 'a.'.repeat(20000) + 'invalid'],
    ['many trailing parens after URL', 'https://example.com/' + ')'.repeat(20000)],
    ['many unclosed anchor tags', '<a>'.repeat(5000) + 'https://example.com'],
    ['long unclosed angle-bracket URI', '<https://' + 'a'.repeat(50000)],
    ['long unclosed angle-bracket email', '<' + 'a.'.repeat(10000) + '@' + 'b.'.repeat(10000)],
  ])('completes in linear time on %s', (_, payload) => {
    const start = performance.now();
    const out = md(payload).html();
    const elapsed = performance.now() - start;

    expect(typeof out).toBe('string');
    expect(elapsed).toBeLessThan(200);
  });
});

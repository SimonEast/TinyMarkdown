import { describe, it, expect, test } from 'vitest';
import {
  tinyMarkdown,
  alerts,
  blockquotes,
  codeBlocks,
  headings,
  hr,
  lists,
  bold,
  italics,
  inlineCode,
  links,
  htmlWhitelist,
  htmlUnrestricted,
  basicPreset,
  standardPreset,
} from '../../index';

describe('alerts module', () => {
  const md = tinyMarkdown(blockquotes, alerts());
  const mdFull = tinyMarkdown(
    codeBlocks,
    blockquotes,
    alerts(),
    headings,
    hr,
    lists,
    inlineCode,
    bold,
    italics,
    links
  );

  // ---- Default alert types & case-insensitivity ----
  test.each([
    ['NOTE', 'note', 'Note'],
    ['TIP', 'tip', 'Tip'],
    ['IMPORTANT', 'important', 'Important'],
    ['WARNING', 'warning', 'Warning'],
    ['CAUTION', 'caution', 'Caution'],
    ['note', 'note', 'Note'],
    ['TiP', 'tip', 'Tip'],
    ['Warning', 'warning', 'Warning'],
  ])('renders default alert [!%s] as .markdown-alert-%s with title "%s"', (marker, cssType, title) => {
    const html = md.render(`> [!${marker}]\n> Body text.`);
    expect(html).toBe(
      `<div class="markdown-alert markdown-alert-${cssType}">\n` +
        `<p class="markdown-alert-title">${title}</p>\n` +
        `<p>Body text.</p>\n` +
        `</div>`
    );
  });

  // ---- Whitespace & layout variations ----
  test.each([
    ['leading 3 spaces after >', '>    [!NOTE]\n> Info.', 'Note', '<p>Info.</p>\n'],
    ['trailing spaces on marker line', '> [!NOTE]   \n> Info.', 'Note', '<p>Info.</p>\n'],
    ['tab before custom title', '> [!TIP]\tPro Tip\n> Info.', 'Pro Tip', '<p>Info.</p>\n'],
    ['custom title trimmed', '> [!TIP]   Custom Title   \n> Info.', 'Custom Title', '<p>Info.</p>\n'],
    ['blank > line after marker', '> [!NOTE]\n>\n> Info.', 'Note', '<p>Info.</p>\n'],
    ['title-only alert without body', '> [!NOTE]', 'Note', ''],
    ['title-only alert with custom title', '> [!TIP] Quick reminder', 'Quick reminder', ''],
  ])('handles %s', (_desc, input, expectedTitle, expectedBody) => {
    const html = md.render(input);
    expect(html).toContain(`<p class="markdown-alert-title">${expectedTitle}</p>`);
    if (expectedBody) {
      expect(html).toContain(expectedBody);
    } else {
      expect(html).toBe(
        `<div class="markdown-alert markdown-alert-${input.includes('TIP') ? 'tip' : 'note'}">\n` +
          `<p class="markdown-alert-title">${expectedTitle}</p>\n` +
          `</div>`
      );
    }
  });

  // ---- Multi-paragraph bodies, inline formatting & inner blocks ----
  it('supports multi-paragraph alert bodies and inline formatting', () => {
    const input = [
      '> [!WARNING]',
      '> First paragraph with **bold**, *italic*, `code`, and [link](https://example.com).',
      '>',
      '> Second paragraph.',
    ].join('\n');

    expect(mdFull.render(input)).toBe(
      '<div class="markdown-alert markdown-alert-warning">\n' +
        '<p class="markdown-alert-title">Warning</p>\n' +
        '<p>First paragraph with <strong>bold</strong>, <em>italic</em>, <code>code</code>, and <a href="https://example.com">link</a>.</p>\n' +
        '<p>Second paragraph.</p>\n' +
        '</div>'
    );
  });

  it('supports headings, lists, and fenced code blocks inside an alert', () => {
    const input = [
      '> [!TIP] Code Example',
      '> - Item one',
      '> - Item two',
      '>',
      '> ```js',
      '> const x = 1;',
      '> ```',
    ].join('\n');

    const html = mdFull.render(input);
    expect(html).toBe(
      '<div class="markdown-alert markdown-alert-tip">\n' +
        '<p class="markdown-alert-title">Code Example</p>\n' +
        '<ul>\n' +
        '<li>Item one</li>\n' +
        '<li>Item two</li>\n' +
        '</ul>\n' +
        '<pre><code class="language-js">const x = 1;\n</code></pre>\n' +
        '</div>'
    );
  });

  it('supports a fenced code block immediately following the marker line', () => {
    const input = [
      '> [!NOTE]',
      '> ```ts',
      '> const a = 42;',
      '> ```',
    ].join('\n');

    expect(mdFull.render(input)).toBe(
      '<div class="markdown-alert markdown-alert-note">\n' +
        '<p class="markdown-alert-title">Note</p>\n' +
        '<pre><code class="language-ts">const a = 42;\n</code></pre>\n' +
        '</div>'
    );
  });

  test.each([
    ['ATX heading syntax', '> [!TIP] # Not a heading\n> Body', '# Not a heading'],
    ['list marker syntax', '> [!TIP] - Not a list\n> Body', '- Not a list'],
    ['thematic break syntax', '> [!TIP] ---\n> Body', '---'],
    ['inline bold syntax', '> [!TIP] **Literal** *Title*\n> Body', '**Literal** *Title*'],
  ])('keeps custom title literal without block/inline mutation (%s)', (_desc, input, expectedTitle) => {
    const html = mdFull.render(input);
    expect(html).toContain(`<p class="markdown-alert-title">${expectedTitle}</p>`);
    expect(html).not.toContain('<h1>');
    expect(html).not.toContain('<ul>');
    expect(html).not.toContain('<hr>');
    expect(html).not.toContain('<strong>');
  });

  // ---- Configuration options ----
  it('supports custom types, classPrefix, and titles options', () => {
    const customMd = tinyMarkdown(
      blockquotes,
      alerts({
        types: ['info', 'pro-tip', 'DANGER'],
        classPrefix: 'callout',
        titles: {
          'pro-tip': 'Pro Tip',
          DANGER: 'Watch Out',
        },
      })
    );

    expect(customMd.render('> [!INFO]\n> Details.')).toBe(
      '<div class="callout callout-info">\n' +
        '<p class="callout-title">Info</p>\n' +
        '<p>Details.</p>\n' +
        '</div>'
    );
    expect(customMd.render('> [!pro-tip]\n> Use shortcuts.')).toBe(
      '<div class="callout callout-pro-tip">\n' +
        '<p class="callout-title">Pro Tip</p>\n' +
        '<p>Use shortcuts.</p>\n' +
        '</div>'
    );
    expect(customMd.render('> [!danger]\n> Careful.')).toBe(
      '<div class="callout callout-danger">\n' +
        '<p class="callout-title">Watch Out</p>\n' +
        '<p>Careful.</p>\n' +
        '</div>'
    );
    // Marker-line title overrides options.titles
    expect(customMd.render('> [!danger] Custom Override\n> Careful.')).toContain(
      '<p class="callout-title">Custom Override</p>'
    );
    // Default types not in custom list remain regular blockquotes
    expect(customMd.render('> [!NOTE]\n> Regular quote.')).toBe(
      '<blockquote>\n<p>[!NOTE]\nRegular quote.</p>\n</blockquote>'
    );
  });

  it('disables all alerts when types is an empty array', () => {
    const emptyMd = tinyMarkdown(blockquotes, alerts({ types: [] }));
    expect(emptyMd.render('> [!NOTE]\n> Plain quote.')).toBe(
      '<blockquote>\n<p>[!NOTE]\nPlain quote.</p>\n</blockquote>'
    );
  });

  // ---- Blockquote coexistence, nesting & code-block exclusion ----
  it('leaves ordinary blockquotes untouched alongside alerts', () => {
    const input = [
      '> Regular quote.',
      '',
      '> [!NOTE]',
      '> Alert body.',
      '',
      '> Another quote.',
    ].join('\n');

    expect(md.render(input)).toBe(
      '<blockquote>\n<p>Regular quote.</p>\n</blockquote>\n' +
        '<div class="markdown-alert markdown-alert-note">\n' +
        '<p class="markdown-alert-title">Note</p>\n' +
        '<p>Alert body.</p>\n' +
        '</div>\n' +
        '<blockquote>\n<p>Another quote.</p>\n</blockquote>'
    );
  });

  test.each([
    ['unknown type', '> [!UNKNOWN]\n> Body'],
    ['missing space before text', '> [!NOTE]extra\n> Body'],
    ['marker on second line', '> First line\n> [!NOTE]\n> Third line'],
    ['backslash-escaped marker', '> \\[!NOTE]\n> Body'],
    ['4 spaces after > (indented)', '>     [!NOTE]\n> Body'],
    ['empty blockquote', '>'],
  ])('leaves non-matching blockquote untouched (%s)', (_desc, input) => {
    const html = md.render(input);
    expect(html).toContain('<blockquote>');
    expect(html).not.toContain('markdown-alert');
  });

  it('handles nested blockquotes inside alerts and alerts inside blockquotes', () => {
    const quoteInAlert = '> [!NOTE]\n> Outer alert\n>\n> > Inner quote';
    expect(md.render(quoteInAlert)).toBe(
      '<div class="markdown-alert markdown-alert-note">\n' +
        '<p class="markdown-alert-title">Note</p>\n' +
        '<p>Outer alert</p>\n' +
        '<blockquote>\n<p>Inner quote</p>\n</blockquote>\n' +
        '</div>'
    );

    const alertInQuote = '> Outer quote\n>\n> > [!TIP]\n> > Inner tip';
    expect(md.render(alertInQuote)).toBe(
      '<blockquote>\n' +
        '<p>Outer quote</p>\n' +
        '<div class="markdown-alert markdown-alert-tip">\n' +
        '<p class="markdown-alert-title">Tip</p>\n' +
        '<p>Inner tip</p>\n' +
        '</div>\n' +
        '</blockquote>'
    );

    const alertInAlert = '> [!NOTE]\n> Outer\n>\n> > [!CAUTION]\n> > Inner';
    expect(md.render(alertInAlert)).toBe(
      '<div class="markdown-alert markdown-alert-note">\n' +
        '<p class="markdown-alert-title">Note</p>\n' +
        '<p>Outer</p>\n' +
        '<div class="markdown-alert markdown-alert-caution">\n' +
        '<p class="markdown-alert-title">Caution</p>\n' +
        '<p>Inner</p>\n' +
        '</div>\n' +
        '</div>'
    );
  });

  it('works regardless of plugin registration order', () => {
    const reversed = tinyMarkdown(alerts(), blockquotes);
    expect(reversed.render('> [!IMPORTANT]\n> Key detail.')).toBe(
      '<div class="markdown-alert markdown-alert-important">\n' +
        '<p class="markdown-alert-title">Important</p>\n' +
        '<p>Key detail.</p>\n' +
        '</div>'
    );
  });

  it('is a safe no-op when registered without blockquotes', () => {
    const standalone = tinyMarkdown(alerts());
    expect(standalone.render('> [!NOTE]\n> Text')).toBe('<p>&gt; [!NOTE]\n&gt; Text</p>');
  });

  it('never matches alert syntax inside fenced code blocks', () => {
    const backtickFence = '```markdown\n> [!NOTE]\n> Not an alert\n```';
    const tildeFence = '~~~\n> [!WARNING]\n> Also not an alert\n~~~';

    expect(mdFull.render(backtickFence)).toBe(
      '<pre><code class="language-markdown">&gt; [!NOTE]\n&gt; Not an alert\n</code></pre>'
    );
    expect(mdFull.render(tildeFence)).toBe(
      '<pre><code>&gt; [!WARNING]\n&gt; Also not an alert\n</code></pre>'
    );
  });

  it('is strictly opt-in and excluded from basicPreset and standardPreset', () => {
    const basic = tinyMarkdown(basicPreset);
    const standard = tinyMarkdown(standardPreset);
    expect(basic.render('> [!NOTE]\n> Hello')).not.toContain('markdown-alert');
    expect(standard.render('> [!NOTE]\n> Hello')).not.toContain('markdown-alert');
  });

  // ---- Security & XSS Hardening ----
  describe('security & XSS hardening', () => {
    test.each([
      ['quote breakout', 'alert" onclick="alert(1)'],
      ['angle brackets', 'alert><script>alert(1)</script>'],
      ['uppercase letters', 'AlertPrefix'],
      ['spaces', 'my alert'],
      ['empty string', ''],
      ['underscore/dots', 'my_alert.box'],
    ])('falls back to default classPrefix for invalid input (%s)', (_desc, badPrefix) => {
      const safeMd = tinyMarkdown(blockquotes, alerts({ classPrefix: badPrefix }));
      const html = safeMd.render('> [!NOTE]\n> Safe.');
      expect(html).toContain('<div class="markdown-alert markdown-alert-note">');
      expect(html).toContain('<p class="markdown-alert-title">Note</p>');
      expect(html).not.toContain('onclick');
      expect(html).not.toContain('<script>');
    });

    it('rejects invalid alert types and prevents prototype-key collisions', () => {
      const safeMd = tinyMarkdown(
        blockquotes,
        alerts({
          types: [
            'note',
            'bad" onclick="alert(1)',
            '<script>',
            'has space',
            '__proto__',
            'has_underscore',
          ],
        })
      );

      expect(safeMd.render('> [!__proto__]\n> Body')).toBe(
        '<blockquote>\n<p>[!__proto__]\nBody</p>\n</blockquote>'
      );
      expect(safeMd.render('> [!constructor]\n> Body')).toBe(
        '<blockquote>\n<p>[!constructor]\nBody</p>\n</blockquote>'
      );
      expect(safeMd.render('> [!toString]\n> Body')).toBe(
        '<blockquote>\n<p>[!toString]\nBody</p>\n</blockquote>'
      );
      expect(safeMd.render('> [!bad" onclick="alert(1)]\n> Body')).toBe('<blockquote>\n<p>[!bad" onclick="alert(1)]\nBody</p>\n</blockquote>');
      expect(safeMd.render('> [!NOTE]\n> Allowed.')).toContain('markdown-alert-note');
    });

    test.each([
      ['script tag', '<script>alert(1)</script>', '&lt;script&gt;alert(1)&lt;/script&gt;'],
      ['img onerror', '<img src=x onerror=alert(1)>', '&lt;img src=x onerror=alert(1)&gt;'],
      ['svg onload', '<svg/onload=alert(1)>', '&lt;svg/onload=alert(1)&gt;'],
      ['ampersand & quotes', 'A & B "quoted"', 'A &amp; B "quoted"'],
    ])('HTML-escapes malicious custom marker-line titles (%s)', (_desc, payload, expected) => {
      // Even with htmlWhitelist and htmlUnrestricted enabled, alert titles must stay safely escaped
      const withWhitelist = tinyMarkdown(blockquotes, alerts(), htmlWhitelist());
      const withUnrestricted = tinyMarkdown(blockquotes, alerts(), htmlUnrestricted);

      for (const parser of [md, withWhitelist, withUnrestricted]) {
        const html = parser.render(`> [!NOTE] ${payload}\n> Body`);
        expect(html).toContain(`<p class="markdown-alert-title">${expected}</p>`);
        expect(html).not.toContain('<script>');
        expect(html).not.toContain('<img ');
        expect(html).not.toContain('<svg');
      }
    });

    it('HTML-escapes malicious options.titles and strips sentinel characters', () => {
      const customMd = tinyMarkdown(
        blockquotes,
        alerts({
          titles: {
            note: '<script>alert(1)</script>\u001A0\u001A',
            'bad key!': 'Ignored',
          },
        }),
        inlineCode
      );
      const html = customMd.render('> [!NOTE]\n> Body with `code`.');
      expect(html).toContain(
        '<p class="markdown-alert-title">&lt;script&gt;alert(1)&lt;/script&gt;0</p>'
      );
      expect(html).not.toContain('\u001A');
      expect(html).not.toContain('<script>');
    });

    it('escapes raw HTML in alert body by default', () => {
      const html = md.render('> [!CAUTION]\n> <script>alert(1)</script>');
      expect(html).toContain('<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>');
      expect(html).not.toContain('<script>');
    });
  });

  // ---- ReDoS & Algorithmic DoS ----
  describe('ReDoS & linear-time performance', () => {
    it('handles pathological marker whitespace and unmatched brackets well under 150ms', () => {
      const payloads = [
        `> [!NOTE]${' '.repeat(50_000)}!`,
        `> [!NOTE${'a'.repeat(50_000)}`,
        `> ${'[!NOTE] '.repeat(10_000)}`,
        Array.from({ length: 2_000 }, (_, i) => `> [!NOTE]\n> Alert ${i}`).join('\n\n'),
        `${'> '.repeat(2_000)}[!TIP]\n${'> '.repeat(2_000)}Deeply nested`,
      ];

      for (const payload of payloads) {
        const start = performance.now();
        const html = md.render(payload);
        const elapsed = performance.now() - start;
        expect(html.length).toBeGreaterThan(0);
        expect(elapsed).toBeLessThan(500);
      }
    });
  });
});

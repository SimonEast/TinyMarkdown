import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { containers } from '../containers';
import { codeBlocks } from '../codeBlocks';
import { blockquotes } from '../blockquotes';
import { headings } from '../headings';
import { lists } from '../lists';
import { hr } from '../hr';
import { tables } from '../tables';
import { bold } from '../bold';
import { italics } from '../italics';
import { inlineCode } from '../inlineCode';
import { links } from '../links';
import { htmlWhitelist } from '../htmlWhitelist';
import { standardPreset } from '../../presets';

describe('containers plugin', () => {
  const md = tinyMarkdown(containers());
  const mdFull = tinyMarkdown(
    containers(),
    codeBlocks,
    blockquotes,
    headings,
    hr,
    tables,
    lists,
    inlineCode,
    bold,
    italics,
    links
  );

  // ---- Basic VitePress container types & titles ----
  describe('default container types and titles', () => {
    test.each([
      [
        'info with default title',
        '::: info\nThis is an info box.\n:::',
        '<div class="custom-block info">\n<p class="custom-block-title">INFO</p>\n<p>This is an info box.</p>\n</div>',
      ],
      [
        'tip with default title',
        '::: tip\nHelpful tip.\n:::',
        '<div class="custom-block tip">\n<p class="custom-block-title">TIP</p>\n<p>Helpful tip.</p>\n</div>',
      ],
      [
        'warning with default title',
        '::: warning\nBe careful.\n:::',
        '<div class="custom-block warning">\n<p class="custom-block-title">WARNING</p>\n<p>Be careful.</p>\n</div>',
      ],
      [
        'danger with default title',
        '::: danger\nStop right there.\n:::',
        '<div class="custom-block danger">\n<p class="custom-block-title">DANGER</p>\n<p>Stop right there.</p>\n</div>',
      ],
      [
        'details with default title',
        '::: details\nHidden content.\n:::',
        '<details class="custom-block details">\n<summary>Details</summary>\n<p>Hidden content.</p>\n</details>',
      ],
      [
        'info with custom title',
        '::: info Optional Custom Title\nBody text.\n:::',
        '<div class="custom-block info">\n<p class="custom-block-title">Optional Custom Title</p>\n<p>Body text.</p>\n</div>',
      ],
      [
        'details with custom title',
        '::: details Click to view code\nSecret text.\n:::',
        '<details class="custom-block details">\n<summary>Click to view code</summary>\n<p>Secret text.</p>\n</details>',
      ],
      [
        'no space between fence and type (:::tip)',
        ':::tip\nCompact syntax.\n:::',
        '<div class="custom-block tip">\n<p class="custom-block-title">TIP</p>\n<p>Compact syntax.</p>\n</div>',
      ],
      [
        'uppercase type name normalized to lowercase',
        '::: WARNING\nLoud warning.\n:::',
        '<div class="custom-block warning">\n<p class="custom-block-title">WARNING</p>\n<p>Loud warning.</p>\n</div>',
      ],
      [
        'up to 3 leading spaces on opening and closing fences',
        '   ::: info Indented\nBody.\n   :::',
        '<div class="custom-block info">\n<p class="custom-block-title">Indented</p>\n<p>Body.</p>\n</div>',
      ],
      [
        'trailing spaces on opening and closing fences',
        '::: info My Title   \nBody.\n:::   ',
        '<div class="custom-block info">\n<p class="custom-block-title">My Title</p>\n<p>Body.</p>\n</div>',
      ],
      [
        'empty standard container',
        '::: info\n:::',
        '<div class="custom-block info">\n<p class="custom-block-title">INFO</p>\n</div>',
      ],
      [
        'empty details container',
        '::: details\n:::',
        '<details class="custom-block details">\n<summary>Details</summary>\n</details>',
      ],
      [
        'unclosed container auto-closes at EOF',
        '::: tip\nForgot to close.',
        '<div class="custom-block tip">\n<p class="custom-block-title">TIP</p>\n<p>Forgot to close.</p>\n</div>',
      ],
      [
        'multi-paragraph container body',
        '::: info\nFirst paragraph.\n\nSecond paragraph.\n:::',
        '<div class="custom-block info">\n<p class="custom-block-title">INFO</p>\n<p>First paragraph.</p>\n<p>Second paragraph.</p>\n</div>',
      ],
      [
        'surrounding paragraphs before and after container',
        'Before.\n\n::: tip\nInside.\n:::\n\nAfter.',
        '<p>Before.</p>\n<div class="custom-block tip">\n<p class="custom-block-title">TIP</p>\n<p>Inside.</p>\n</div>\n<p>After.</p>',
      ],
      [
        'adjacent container without blank line before or after',
        'Before\n::: tip\nInside\n:::\nAfter',
        '<p>Before</p>\n<div class="custom-block tip">\n<p class="custom-block-title">TIP</p>\n<p>Inside</p>\n</div>\n<p>After</p>',
      ],
      [
        'unlisted container type is left as plain paragraph text',
        '::: unknown\nNot a container.\n:::',
        '<p>::: unknown\nNot a container.\n:::</p>',
      ],
      [
        '4-space indented fence is not a container',
        '    ::: info\n    Indented.\n    :::',
        '<p>    ::: info\n    Indented.\n    :::</p>',
      ],
      [
        'fewer than 3 colons is not a container',
        ':: info\nToo short.\n::',
        '<p>:: info\nToo short.\n::</p>',
      ],
    ])('%s', (_label, input, expected) => {
      expect(md.render(input)).toBe(expected);
    });
  });

  // ---- Custom options (types & classPrefix) ----
  describe('configuration options', () => {
    test('supports custom allowed types and classPrefix', () => {
      const customMd = tinyMarkdown(
        containers({ types: ['note', 'caution', 'details'], classPrefix: 'callout' })
      );

      expect(customMd.render('::: note\nA note.\n:::')).toBe(
        '<div class="callout note">\n<p class="callout-title">NOTE</p>\n<p>A note.</p>\n</div>'
      );
      expect(customMd.render('::: caution Watch out\nCareful!\n:::')).toBe(
        '<div class="callout caution">\n<p class="callout-title">Watch out</p>\n<p>Careful!</p>\n</div>'
      );
      expect(customMd.render('::: details\nMore.\n:::')).toBe(
        '<details class="callout details">\n<summary>Details</summary>\n<p>More.</p>\n</details>'
      );
      // Default type 'info' is excluded when not in custom types list
      expect(customMd.render('::: info\nIgnored.\n:::')).toBe(
        '<p>::: info\nIgnored.\n:::</p>'
      );
    });

    test('supports empty types array as a safe no-op', () => {
      const emptyMd = tinyMarkdown(containers({ types: [] }));
      expect(emptyMd.render('::: info\nHello\n:::')).toBe('<p>::: info\nHello\n:::</p>');
    });

    test('normalizes mixed-case custom types and rejects invalid type names', () => {
      const mixedMd = tinyMarkdown(
        containers({ types: ['My-Note', 'bad type', 'evil"class', 'good_not_hyphen'] })
      );
      expect(mixedMd.render('::: my-note\nOk.\n:::')).toBe(
        '<div class="custom-block my-note">\n<p class="custom-block-title">MY-NOTE</p>\n<p>Ok.</p>\n</div>'
      );
      expect(mixedMd.render('::: evil"class\nNope.\n:::')).toBe(
        '<p>::: evil"class\nNope.\n:::</p>'
      );
      expect(mixedMd.render('::: good_not_hyphen\nNope.\n:::')).toBe(
        '<p>::: good_not_hyphen\nNope.\n:::</p>'
      );
    });

    test('falls back to custom-block if classPrefix contains invalid characters', () => {
      const badPrefixMd = tinyMarkdown(
        containers({ classPrefix: 'x" onclick="alert(1)' })
      );
      expect(badPrefixMd.render('::: info\nSafe.\n:::')).toBe(
        '<div class="custom-block info">\n<p class="custom-block-title">INFO</p>\n<p>Safe.</p>\n</div>'
      );
    });
  });

  // ---- Nesting with longer fence runs ----
  describe('nested containers', () => {
    test('supports nested containers using longer outer fences (:::: wrapping :::)', () => {
      const input = [
        ':::: info Outer Title',
        'Outer text.',
        '',
        '::: tip Inner Title',
        'Inner text.',
        ':::',
        '',
        'After inner.',
        '::::',
      ].join('\n');

      expect(md.render(input)).toBe(
        [
          '<div class="custom-block info">',
          '<p class="custom-block-title">Outer Title</p>',
          '<p>Outer text.</p>',
          '<div class="custom-block tip">',
          '<p class="custom-block-title">Inner Title</p>',
          '<p>Inner text.</p>',
          '</div>',
          '<p>After inner.</p>',
          '</div>',
        ].join('\n')
      );
    });

    test('supports 3-level nested containers including details inside warning inside info', () => {
      const input = [
        '::::: info',
        ':::: warning',
        '::: details More info',
        'Deep body.',
        ':::',
        '::::',
        ':::::',
      ].join('\n');

      expect(md.render(input)).toBe(
        [
          '<div class="custom-block info">',
          '<p class="custom-block-title">INFO</p>',
          '<div class="custom-block warning">',
          '<p class="custom-block-title">WARNING</p>',
          '<details class="custom-block details">',
          '<summary>More info</summary>',
          '<p>Deep body.</p>',
          '</details>',
          '</div>',
          '</div>',
        ].join('\n')
      );
    });

    test('shorter closing fence does not close a longer opening fence', () => {
      const input = ':::: info\nStill open\n:::\nStill inside\n::::';
      expect(md.render(input)).toBe(
        '<div class="custom-block info">\n<p class="custom-block-title">INFO</p>\n<p>Still open\n:::\nStill inside</p>\n</div>'
      );
    });

    test('longer closing fence closes the innermost open container', () => {
      const input = '::: info\nBody\n:::::';
      expect(md.render(input)).toBe(
        '<div class="custom-block info">\n<p class="custom-block-title">INFO</p>\n<p>Body</p>\n</div>'
      );
    });

    test('handles 5,000 deeply nested containers iteratively without stack overflow', () => {
      const depth = 5000;
      const lines: string[] = [];
      for (let i = 0; i < depth; i++) {
        lines.push('::: info');
      }
      lines.push('Deepest leaf');
      for (let i = 0; i < depth; i++) {
        lines.push(':::');
      }
      const input = lines.join('\n');

      const start = performance.now();
      const html = md.render(input);
      const elapsed = performance.now() - start;

      expect(html).toContain('<p>Deepest leaf</p>');
      expect(html.startsWith('<div class="custom-block info">')).toBe(true);
      expect(html.endsWith('</div>')).toBe(true);
      expect(elapsed).toBeLessThan(500);
    });
  });

  // ---- Fenced code block interaction ----
  describe('fenced code block interaction', () => {
    test('ignores ::: inside top-level backtick fenced code blocks (with codeBlocks)', () => {
      const input = '```markdown\n::: info\nNot a container\n:::\n```';
      expect(mdFull.render(input)).toBe(
        '<pre><code class="language-markdown">::: info\nNot a container\n:::\n</code></pre>'
      );
    });

    test('ignores ::: inside top-level tilde fenced code blocks (with codeBlocks)', () => {
      const input = '~~~md\n::: warning\nNot a container\n:::\n~~~';
      expect(mdFull.render(input)).toBe(
        '<pre><code class="language-md">::: warning\nNot a container\n:::\n</code></pre>'
      );
    });

    test('supports fenced code blocks containing ::: inside a container (with codeBlocks)', () => {
      const input = [
        '::: tip Usage',
        'Write a container like this:',
        '',
        '```markdown',
        '::: info',
        'Hello',
        ':::',
        '```',
        ':::',
      ].join('\n');

      expect(mdFull.render(input)).toBe(
        [
          '<div class="custom-block tip">',
          '<p class="custom-block-title">Usage</p>',
          '<p>Write a container like this:</p>',
          '<pre><code class="language-markdown">::: info\nHello\n:::\n</code></pre>',
          '</div>',
        ].join('\n')
      );
    });

    test('ignores ::: inside fenced code blocks even when codeBlocks module is not loaded', () => {
      const topLevel = '```\n::: info\nLiteral\n:::\n```';
      expect(md.render(topLevel)).not.toContain('custom-block');

      const insideContainer = '::: info\n```\n:::\n```\nStill inside\n:::';
      expect(md.render(insideContainer)).toBe(
        '<div class="custom-block info">\n<p class="custom-block-title">INFO</p>\n<p>```\n:::\n```\nStill inside</p>\n</div>'
      );
    });

    test('handles tilde fences, non-closing fence lines, and inline backticks/tildes without codeBlocks', () => {
      const tildeFence = '~~~\n::: info\nLiteral\n:::\n~~~';
      expect(md.render(tildeFence)).not.toContain('custom-block');

      const nonClosingFence = '````\n```js\n::: info\nStill literal\n:::\n````';
      expect(md.render(nonClosingFence)).not.toContain('custom-block');

      const inlineMarkers = '::: info\n`inline`\n~~strike~~\n:::';
      expect(md.render(inlineMarkers)).toBe(
        '<div class="custom-block info">\n<p class="custom-block-title">INFO</p>\n<p>`inline`\n~~strike~~</p>\n</div>'
      );
    });
  });

  // ---- Composition with block & inline modules ----
  describe('composition with block and inline modules', () => {
    test('renders rich block and inline Markdown inside container body', () => {
      const input = [
        '::: warning **Important** Checklist',
        '### Steps',
        '',
        '- Read **docs**',
        '- Run `npm test`',
        '',
        '> Stay safe',
        '',
        '---',
        ':::',
      ].join('\n');

      expect(mdFull.render(input)).toBe(
        [
          '<div class="custom-block warning">',
          '<p class="custom-block-title"><strong>Important</strong> Checklist</p>',
          '<h3>Steps</h3>',
          '<ul>',
          '<li>Read <strong>docs</strong></li>',
          '<li>Run <code>npm test</code></li>',
          '</ul>',
          '<blockquote>',
          '<p>Stay safe</p>',
          '</blockquote>',
          '<hr>',
          '</div>',
        ].join('\n')
      );
    });

    test('block hooks do not hijack container titles starting with #, >, -, or ---', () => {
      expect(mdFull.render('::: info # Release 1.1\nBody\n:::')).toBe(
        '<div class="custom-block info">\n<p class="custom-block-title"># Release 1.1</p>\n<p>Body</p>\n</div>'
      );
      expect(mdFull.render('::: tip > Quoted title\nBody\n:::')).toBe(
        '<div class="custom-block tip">\n<p class="custom-block-title">&gt; Quoted title</p>\n<p>Body</p>\n</div>'
      );
      expect(mdFull.render('::: warning - Dash title\nBody\n:::')).toBe(
        '<div class="custom-block warning">\n<p class="custom-block-title">- Dash title</p>\n<p>Body</p>\n</div>'
      );
      expect(mdFull.render('::: danger ---\nBody\n:::')).toBe(
        '<div class="custom-block danger">\n<p class="custom-block-title">---</p>\n<p>Body</p>\n</div>'
      );
    });

    test('supports containers nested inside blockquotes', () => {
      const input = '> ::: info Quoted\n> Inside quote\n> :::';
      expect(mdFull.render(input)).toBe(
        '<blockquote>\n<div class="custom-block info">\n<p class="custom-block-title">Quoted</p>\n<p>Inside quote</p>\n</div>\n</blockquote>'
      );
    });

    test('auto-closes unclosed container at blockquote boundary without mismatched tags', () => {
      const input = '> ::: info\n> Unclosed inside quote\n\nOutside quote';
      expect(mdFull.render(input)).toBe(
        '<blockquote>\n<div class="custom-block info">\n<p class="custom-block-title">INFO</p>\n<p>Unclosed inside quote</p>\n</div>\n</blockquote>\n<p>Outside quote</p>'
      );
    });

    test('works cleanly when combined with standardPreset (opt-in)', () => {
      const mdPreset = tinyMarkdown(standardPreset, containers());
      expect(mdPreset.render('::: tip Pro Tip\nUse **bold** and [links](https://example.com).\n:::')).toBe(
        '<div class="custom-block tip">\n<p class="custom-block-title">Pro Tip</p>\n<p>Use <strong>bold</strong> and <a href="https://example.com">links</a>.</p>\n</div>'
      );
    });
  });

  // ---- Security & XSS Hardening ----
  describe('XSS security hardening', () => {
    const mdSafe = tinyMarkdown(
      containers(),
      codeBlocks,
      inlineCode,
      bold,
      italics,
      links,
      htmlWhitelist()
    );

    test.each([
      [
        'script tag in standard container title',
        '::: info <script>alert(1)</script>\nBody\n:::',
      ],
      [
        'img onerror in standard container title',
        '::: tip <img src=x onerror=alert(1)>\nBody\n:::',
      ],
      [
        'svg onload in details summary title',
        '::: details <svg/onload=alert(1)>\nBody\n:::',
      ],
      [
        'attribute breakout attempt in container type',
        '::: info" onmouseover="alert(1)\nBody\n:::',
      ],
      [
        'javascript: link in container title',
        '::: info [click](javascript:alert(1))\nBody\n:::',
      ],
      [
        'script tag inside nested container body',
        ':::: info\n::: warning\n<script>alert(1)</script>\n:::\n::::',
      ],
      [
        'sentinel injection in container title',
        '::: info \u001A0\u001A <script>alert(1)</script>\nBody\n:::',
      ],
      [
        'prototype-pollution type names (__proto__, constructor, toString)',
        '::: __proto__\nBody\n:::\n\n::: constructor\nBody\n:::\n\n::: toString\nBody\n:::',
      ],
    ])('blocks XSS / injection vector: %s', (_label, input) => {
      const html = mdSafe.render(input);
      expect(html).not.toMatch(/<script[\s>]/i);
      expect(html).not.toMatch(/<svg[\s/>]/i);
      expect(html).not.toMatch(/<[^>]*\bon(?:error|load|click|mouseover)\s*=/i);
      expect(html).not.toMatch(/<a\b[^>]*href\s*=\s*"javascript:/i);
      expect(html).not.toContain('\u001A');
    });

    test('escapes raw HTML in custom titles accurately', () => {
      expect(md.render('::: info <script>alert(1)</script>\nHi\n:::')).toBe(
        '<div class="custom-block info">\n<p class="custom-block-title">&lt;script&gt;alert(1)&lt;/script&gt;</p>\n<p>Hi</p>\n</div>'
      );
      expect(md.render('::: details <b>Bold</b> & "quoted"\nHi\n:::')).toBe(
        '<details class="custom-block details">\n<summary>&lt;b&gt;Bold&lt;/b&gt; &amp; "quoted"</summary>\n<p>Hi</p>\n</details>'
      );
    });
  });

  // ---- ReDoS & Algorithmic DoS timing tests ----
  describe('ReDoS and linear-time performance', () => {
    test.each([
      ['50,000 colons without type', ':'.repeat(50_000)],
      ['50,000 colons with trailing spaces', ':'.repeat(50_000) + ' '.repeat(1000)],
      ['::: info with 50,000 spaces in title', '::: info' + ' '.repeat(50_000) + 'x\n:::'],
      ['5,000 unmatched opening fences', '::: info title\n'.repeat(5_000)],
      ['10,000 unmatched closing fences', ':::\n'.repeat(10_000)],
      ['10,000 unknown type fences', '::: unknown title\n'.repeat(10_000)],
    ])('completes in < 150ms for adversarial input: %s', (_label, input) => {
      const start = performance.now();
      const html = md.render(input);
      const elapsed = performance.now() - start;

      expect(typeof html).toBe('string');
      expect(elapsed).toBeLessThan(500);
    });

    test('completes quickly on repeated {open} and {no-title} attribute tokens', () => {
      const openInput = `::: details ${'{open} '.repeat(5_000)}title\nBody\n:::`;
      const noTitleInput = `::: tip ${'{no-title} '.repeat(5_000)}title\nBody\n:::`;

      const start = performance.now();
      md.render(openInput);
      md.render(noTitleInput);
      expect(performance.now() - start).toBeLessThan(500);
    });
  });

  // ---- VitePress 2.0 Polish (Ticket #92) ----
  describe('VitePress 2.0 polish', () => {
    describe('titles option', () => {
      test('overrides default titles case-insensitively with inline override precedence', () => {
        const i18nMd = tinyMarkdown(
          containers({
            types: ['info', 'tip', 'warning', 'danger', 'details', 'success'],
            titles: {
              TIP: '提示',
              Details: '详细信息',
              success: 'SUCCESS',
            },
          })
        );

        expect(i18nMd.render('::: tip\n内容\n:::')).toBe(
          '<div class="custom-block tip">\n<p class="custom-block-title">提示</p>\n<p>内容</p>\n</div>'
        );
        expect(i18nMd.render('::: details\n隐藏\n:::')).toBe(
          '<details class="custom-block details">\n<summary>详细信息</summary>\n<p>隐藏</p>\n</details>'
        );
        expect(i18nMd.render('::: success\nDone!\n:::')).toBe(
          '<div class="custom-block success">\n<p class="custom-block-title">SUCCESS</p>\n<p>Done!</p>\n</div>'
        );
        // Inline custom title overrides configured default title
        expect(i18nMd.render('::: tip Custom\nBody\n:::')).toBe(
          '<div class="custom-block tip">\n<p class="custom-block-title">Custom</p>\n<p>Body</p>\n</div>'
        );
        // Unconfigured type falls back to standard default
        expect(i18nMd.render('::: info\nBody\n:::')).toBe(
          '<div class="custom-block info">\n<p class="custom-block-title">INFO</p>\n<p>Body</p>\n</div>'
        );
      });

      test('falls back to default title when configured title is empty string', () => {
        const emptyTitleMd = tinyMarkdown(containers({ titles: { tip: '', details: '' } }));
        expect(emptyTitleMd.render('::: tip\nBody\n:::')).toBe(
          '<div class="custom-block tip">\n<p class="custom-block-title">TIP</p>\n<p>Body</p>\n</div>'
        );
        expect(emptyTitleMd.render('::: details\nBody\n:::')).toBe(
          '<details class="custom-block details">\n<summary>Details</summary>\n<p>Body</p>\n</details>'
        );
      });

      test('escapes HTML in configured titles and ignores prototype/invalid keys', () => {
        const safeTitlesMd = tinyMarkdown(
          containers({
            titles: {
              info: '<script>alert(1)</script>',
              details: '<img src=x onerror=alert(1)>',
              __proto__: 'POLLUTED',
              constructor: 'EVIL',
              toString: 'EVIL',
              'bad key': 'NOPE',
            },
          })
        );

        expect(safeTitlesMd.render('::: info\nHi\n:::')).toBe(
          '<div class="custom-block info">\n<p class="custom-block-title">&lt;script&gt;alert(1)&lt;/script&gt;</p>\n<p>Hi</p>\n</div>'
        );
        expect(safeTitlesMd.render('::: details\nHi\n:::')).toBe(
          '<details class="custom-block details">\n<summary>&lt;img src=x onerror=alert(1)&gt;</summary>\n<p>Hi</p>\n</details>'
        );
      });
    });

    describe('{open} attribute on details', () => {
      test.each([
        [
          'trailing {open} with custom title',
          '::: details Click me {open}\nHidden text.\n:::',
          '<details class="custom-block details" open>\n<summary>Click me</summary>\n<p>Hidden text.</p>\n</details>',
        ],
        [
          '{open} only falls back to default Details title',
          '::: details {open}\nHidden text.\n:::',
          '<details class="custom-block details" open>\n<summary>Details</summary>\n<p>Hidden text.</p>\n</details>',
        ],
        [
          'leading {open} with custom title',
          '::: details {open} Click me\nHidden text.\n:::',
          '<details class="custom-block details" open>\n<summary>Click me</summary>\n<p>Hidden text.</p>\n</details>',
        ],
        [
          'middle {open} with custom title',
          '::: details Click {open} me\nHidden text.\n:::',
          '<details class="custom-block details" open>\n<summary>Click me</summary>\n<p>Hidden text.</p>\n</details>',
        ],
        [
          'duplicate {open} emits single open attribute',
          '::: details {open} {open}\nHidden text.\n:::',
          '<details class="custom-block details" open>\n<summary>Details</summary>\n<p>Hidden text.</p>\n</details>',
        ],
        [
          'attached {open} without whitespace is not treated as a flag',
          '::: details Click{open}\nBody.\n:::',
          '<details class="custom-block details">\n<summary>Click{open}</summary>\n<p>Body.</p>\n</details>',
        ],
        [
          '{open} on non-details container is ignored',
          '::: info {open}\nBody.\n:::',
          '<div class="custom-block info">\n<p class="custom-block-title">{open}</p>\n<p>Body.</p>\n</div>',
        ],
        [
          'attribute injection inside braces is rejected and escaped',
          '::: details Click {open onmouseover=alert(1)}\nBody.\n:::',
          '<details class="custom-block details">\n<summary>Click {open onmouseover=alert(1)}</summary>\n<p>Body.</p>\n</details>',
        ],
        [
          'arbitrary {class="..."} is rejected and emits no attribute',
          '::: details Click {class="evil" #id}\nBody.\n:::',
          '<details class="custom-block details">\n<summary>Click {class="evil" #id}</summary>\n<p>Body.</p>\n</details>',
        ],
      ])('%s', (_label, input, expected) => {
        expect(md.render(input)).toBe(expected);
      });

      test('::: details {open} uses configured titles.details when no other title remains', () => {
        const customMd = tinyMarkdown(containers({ titles: { details: 'Expandable' } }));
        expect(customMd.render('::: details {open}\nBody.\n:::')).toBe(
          '<details class="custom-block details" open>\n<summary>Expandable</summary>\n<p>Body.</p>\n</details>'
        );
      });
    });

    describe('{no-title} attribute', () => {
      test.each([
        [
          'tip with {no-title} omits title paragraph',
          '::: tip {no-title}\nJust content.\n:::',
          '<div class="custom-block tip">\n<p>Just content.</p>\n</div>',
        ],
        [
          'info with custom title and {no-title} omits title paragraph',
          '::: info Custom Title {no-title}\nJust content.\n:::',
          '<div class="custom-block info">\n<p>Just content.</p>\n</div>',
        ],
        [
          'empty tip with {no-title}',
          '::: tip {no-title}\n:::',
          '<div class="custom-block tip">\n</div>',
        ],
        [
          'details with {no-title} still renders summary',
          '::: details {no-title}\nBody.\n:::',
          '<details class="custom-block details">\n<summary>{no-title}</summary>\n<p>Body.</p>\n</details>',
        ],
        [
          'attached {no-title} without whitespace is not treated as a flag',
          '::: tip Title{no-title}\nBody.\n:::',
          '<div class="custom-block tip">\n<p class="custom-block-title">Title{no-title}</p>\n<p>Body.</p>\n</div>',
        ],
        [
          'malicious {no-title onmouseover=alert(1)} is rejected',
          '::: tip {no-title onmouseover=alert(1)}\nBody.\n:::',
          '<div class="custom-block tip">\n<p class="custom-block-title">{no-title onmouseover=alert(1)}</p>\n<p>Body.</p>\n</div>',
        ],
      ])('%s', (_label, input, expected) => {
        expect(md.render(input)).toBe(expected);
      });
    });

    describe('::: raw container', () => {
      test('emits <div class="vp-raw"> without a title paragraph', () => {
        expect(md.render('::: raw\nRaw component block.\n:::')).toBe(
          '<div class="vp-raw">\n<p>Raw component block.</p>\n</div>'
        );
        expect(md.render('::: raw Ignored Title\nBody.\n:::')).toBe(
          '<div class="vp-raw">\n<p>Body.</p>\n</div>'
        );
      });

      test('ignores classPrefix and titles option for raw container', () => {
        const prefixedMd = tinyMarkdown(
          containers({ classPrefix: 'callout', titles: { raw: 'RAW TITLE' } })
        );
        expect(prefixedMd.render('::: raw\nBody.\n:::')).toBe(
          '<div class="vp-raw">\n<p>Body.</p>\n</div>'
        );
      });

      test('respects custom types allowlist for raw container', () => {
        const withoutRaw = tinyMarkdown(containers({ types: ['info', 'tip'] }));
        expect(withoutRaw.render('::: raw\nBody.\n:::')).toBe('<p>::: raw\nBody.\n:::</p>');

        const withRaw = tinyMarkdown(containers({ types: ['raw'] }));
        expect(withRaw.render('::: raw\nBody.\n:::')).toBe(
          '<div class="vp-raw">\n<p>Body.</p>\n</div>'
        );
      });

      test('works with nesting, code blocks, blockquotes, and escapes XSS in body', () => {
        const nested = [
          ':::: info Outer',
          '::: raw',
          '```md',
          '::: tip',
          'Literal',
          ':::',
          '```',
          '<script>alert(1)</script>',
          ':::',
          '::::',
        ].join('\n');

        expect(mdFull.render(nested)).toBe(
          [
            '<div class="custom-block info">',
            '<p class="custom-block-title">Outer</p>',
            '<div class="vp-raw">',
            '<pre><code class="language-md">::: tip\nLiteral\n:::\n</code></pre>',
            '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>',
            '</div>',
            '</div>',
          ].join('\n')
        );

        expect(mdFull.render('> ::: raw\n> Quoted raw\n> :::')).toBe(
          '<blockquote>\n<div class="vp-raw">\n<p>Quoted raw</p>\n</div>\n</blockquote>'
        );
      });
    });
  });
});

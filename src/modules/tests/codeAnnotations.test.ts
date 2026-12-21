import { describe, expect, test } from 'vitest';
import { tinyMarkdown, codeAnnotations, codeBlocks, blockquotes, inlineCode } from '../../index';

describe('codeAnnotations module', () => {
  const md = tinyMarkdown(codeAnnotations(), codeBlocks, blockquotes, inlineCode);
  const mdStandalone = tinyMarkdown(codeAnnotations());

  describe('pass-through for plain fenced code blocks', () => {
    test('leaves plain fenced blocks untouched for codeBlocks at priority 20', () => {
      const html = md('```js\nconst a = 1;\nconst b = 2;\n```').html();
      expect(html).toBe('<pre><code class="language-js">const a = 1;\nconst b = 2;\n</code></pre>');
    });

    test('leaves unannotated multi-paragraph plain fenced blocks intact for codeBlocks', () => {
      const html = md('```js\nconst a = 1;\n\nconst b = 2;\n```').html();
      expect(html).toBe(
        '<pre><code class="language-js">const a = 1;\n\nconst b = 2;\n</code></pre>'
      );
    });

    test('ignores backtick info strings containing backticks (CommonMark §4.5)', () => {
      const html = md('```js{1}`bad\nconst a = 1;\n```').html();
      expect(html).not.toContain('vp-code-block');
    });

    test('does not claim a plain fence that only mentions a directive without a comment wrapper', () => {
      const html = md('```text\n[!code highlight]\n```').html();
      expect(html).toBe('<pre><code class="language-text">[!code highlight]\n</code></pre>');
    });
  });

  describe('line highlighting ({...})', () => {
    test.each([
      {
        name: 'single line attached to language',
        input: '```js{2}\na\nb\nc\n```',
        expectedLines: ['line', 'line highlighted', 'line'],
      },
      {
        name: 'comma and range attached to language',
        input: '```js{1,4,6-8}\n1\n2\n3\n4\n5\n6\n7\n8\n9\n```',
        expectedLines: [
          'line highlighted',
          'line',
          'line',
          'line highlighted',
          'line',
          'line highlighted',
          'line highlighted',
          'line highlighted',
          'line',
        ],
      },
      {
        name: 'space-separated range',
        input: '```ts {1,3-4}\n1\n2\n3\n4\n5\n```',
        expectedLines: [
          'line highlighted',
          'line',
          'line highlighted',
          'line highlighted',
          'line',
        ],
      },
      {
        name: 'no language token',
        input: '```{2}\nfirst\nsecond\n```',
        expectedLines: ['line', 'line highlighted'],
      },
      {
        name: 'out-of-bounds and reversed ranges are safely ignored/clamped',
        input: '```js{0,2,5-3,3-10}\n1\n2\n3\n4\n```',
        expectedLines: ['line', 'line highlighted', 'line highlighted', 'line highlighted'],
      },
    ])('$name', ({ input, expectedLines }) => {
      const html = md(input).html();
      expect(html).toContain('vp-code-block');
      const matches = [...html.matchAll(/<span class="(line[^"]*)">/g)].map((m) => m[1]);
      expect(matches).toEqual(expectedLines);
    });
  });

  describe('line numbers', () => {
    test(':line-numbers enables 1-indexed line-numbers-wrapper', () => {
      const html = md('```js:line-numbers\nconst a = 1;\nconst b = 2;\n```').html();
      expect(html).toContain('class="vp-code-block line-numbers-mode"');
      expect(html).toContain('<div class="line-numbers-wrapper" aria-hidden="true">');
      expect(html).toContain('<span class="line-number">1</span><br>');
      expect(html).toContain('<span class="line-number">2</span><br>');
    });

    test(':line-numbers=N starts numbering from N', () => {
      const html = md('```ts:line-numbers=5\na\nb\nc\n```').html();
      expect(html).toContain('<span class="line-number">5</span><br>');
      expect(html).toContain('<span class="line-number">6</span><br>');
      expect(html).toContain('<span class="line-number">7</span><br>');
    });

    test('options.lineNumbers: true enables line numbers on all fenced blocks', () => {
      const mdWithNums = tinyMarkdown(codeAnnotations({ lineNumbers: true }), codeBlocks);
      const html = mdWithNums('```js\nconst x = 1;\n```').html();
      expect(html).toContain('line-numbers-mode');
      expect(html).toContain('<span class="line-number">1</span><br>');
    });

    test(':no-line-numbers overrides options.lineNumbers: true', () => {
      const mdWithNums = tinyMarkdown(codeAnnotations({ lineNumbers: true }), codeBlocks);
      const html = mdWithNums('```js:no-line-numbers\nconst x = 1;\n```').html();
      expect(html).not.toContain('line-numbers-wrapper');
      expect(html).not.toContain('line-numbers-mode');
    });

    test(':no-line-numbers can appear space-separated after language', () => {
      const mdWithNums = tinyMarkdown(codeAnnotations({ lineNumbers: true }), codeBlocks);
      const html = mdWithNums('```js :no-line-numbers\nconst x = 1;\n```').html();
      expect(html).not.toContain('line-numbers-wrapper');
    });

    test('works standalone without codeBlocks', () => {
      const html = mdStandalone('```js{1}\nconst x = 1;\n```').html();
      expect(html).toContain('<div class="vp-code-block">');
      expect(html).toContain('<span class="line highlighted">const x = 1;</span>');
    });
  });

  describe('bracketed titles', () => {
    test('renders escaped title header above code block', () => {
      const html = md('```js [config.js]\nexport default {};\n```').html();
      expect(html).toContain('<div class="vp-code-title">config.js</div>');
      expect(html).toContain('<code class="language-js">');
    });

    test('supports combining title, highlight ranges, and line numbers', () => {
      const html = md('```ts{2}:line-numbers=10 [app.ts]\na\nb\n```').html();
      expect(html).toContain('<div class="vp-code-title">app.ts</div>');
      expect(html).toContain('line-numbers-mode');
      expect(html).toContain('<span class="line-number">10</span><br>');
      expect(html).toContain('<span class="line highlighted">b</span>');
    });
  });

  describe('magic comments', () => {
    test.each([
      {
        name: '// highlight',
        code: 'const a = 1; // [!code highlight]',
        expectedLine: '<span class="line highlighted">const a = 1;</span>',
        wrapperHas: 'vp-code-block',
      },
      {
        name: '# highlight (python/bash)',
        code: 'x = 1 # [!code highlight]',
        expectedLine: '<span class="line highlighted">x = 1</span>',
        wrapperHas: 'vp-code-block',
      },
      {
        name: '/* ... */ warning',
        code: 'const w = 1; /* [!code warning] */',
        expectedLine: '<span class="line highlighted warning">const w = 1;</span>',
        wrapperHas: 'vp-code-block',
      },
      {
        name: '<!-- ... --> error',
        code: '<div>bad</div> <!-- [!code error] -->',
        expectedLine: '<span class="line highlighted error">&lt;div&gt;bad&lt;/div&gt;</span>',
        wrapperHas: 'vp-code-block',
      },
      {
        name: 'diff ++',
        code: 'const added = true; // [!code ++]',
        expectedLine: '<span class="line diff add">const added = true;</span>',
        wrapperHas: 'has-diff',
      },
      {
        name: 'diff --',
        code: 'const old = false; // [!code --]',
        expectedLine: '<span class="line diff remove">const old = false;</span>',
        wrapperHas: 'has-diff',
      },
      {
        name: 'single focus',
        code: 'const f = 1; // [!code focus]',
        expectedLine: '<span class="line focused">const f = 1;</span>',
        wrapperHas: 'has-focused-lines',
      },
    ])('$name', ({ code, expectedLine, wrapperHas }) => {
      const html = md(`\`\`\`js\n${code}\n\`\`\``).html();
      expect(html).toContain(wrapperHas);
      expect(html).toContain(expectedLine);
      expect(html).not.toContain('[!code');
    });

    test('[!code focus:N] focuses current line and next N-1 lines', () => {
      const input = [
        '```js',
        'line1',
        'line2 // [!code focus:3]',
        'line3',
        'line4',
        'line5',
        '```',
      ].join('\n');
      const html = md(input).html();
      expect(html).toContain('has-focused-lines');
      const classes = [...html.matchAll(/<span class="(line[^"]*)">/g)].map((m) => m[1]);
      expect(classes).toEqual([
        'line',
        'line focused',
        'line focused',
        'line focused',
        'line',
      ]);
      expect(html).not.toContain('[!code focus:3]');
    });
  });

  describe('blockquotes, blank lines, and unclosed fences', () => {
    test('parses annotated code blocks inside blockquotes', () => {
      const input = '> ```js{1}\n> const a = 1;\n> const b = 2;\n> ```';
      const html = md(input).html();
      expect(html).toContain('<blockquote>');
      expect(html).toContain('vp-code-block');
      expect(html).toContain('<span class="line highlighted">const a = 1;</span>');
    });

    test('preserves blank lines inside annotated fenced code blocks', () => {
      const input = '```js{1,3}\nfirst\n\nthird\n```';
      const html = md(input).html();
      const classes = [...html.matchAll(/<span class="(line[^"]*)">/g)].map((m) => m[1]);
      expect(classes).toEqual(['line highlighted', 'line', 'line highlighted']);
    });

    test('auto-closes unclosed annotated fence at EOF', () => {
      const html = md('```js{1}\nconst x = 1;').html();
      expect(html).toContain('vp-code-block');
      expect(html).toContain('<span class="line highlighted">const x = 1;</span>');
    });
  });

  describe('security & DoS hardening', () => {
    test('escapes XSS payloads in title, language, and code content', () => {
      const html = md(
        '```js"onmouseover="alert(1) [<script>alert(1)</script>]\n<img src=x onerror=alert(1)> // [!code highlight]\n```'
      ).html();
      expect(html).not.toContain('<script>');
      expect(html).not.toContain('<img ');
      expect(html).not.toContain('onmouseover="');
      expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
      expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    });

    test('truncates language at & (CVE-2025-66400)', () => {
      const html = md('```js&#x20;xss{1}\nconst x = 1;\n```').html();
      expect(html).toContain('<code class="language-js">');
      expect(html).not.toContain('xss');
    });

    test('strips literal sentinel characters via engine normalization', () => {
      const html = md('```js{1}\n\u001A0\u001A\n```').html();
      expect(html).not.toContain('\u001A');
    });

    test('DoS-safe clamping on huge highlight range {1-999999999}', () => {
      const start = performance.now();
      const html = md('```js{1-999999999}\na\nb\nc\n```').html();
      const elapsed = performance.now() - start;
      expect(elapsed).toBeLessThan(500);
      const classes = [...html.matchAll(/<span class="(line[^"]*)">/g)].map((m) => m[1]);
      expect(classes).toEqual(['line highlighted', 'line highlighted', 'line highlighted']);
    });

    test('DoS-safe clamping on huge focus count [!code focus:999999999]', () => {
      const start = performance.now();
      const html = md('```js\na // [!code focus:999999999]\nb\nc\n```').html();
      const elapsed = performance.now() - start;
      expect(elapsed).toBeLessThan(500);
      const classes = [...html.matchAll(/<span class="(line[^"]*)">/g)].map((m) => m[1]);
      expect(classes).toEqual(['line focused', 'line focused', 'line focused']);
    });

    test('linear-time magic comment scanning on hostile whitespace & comment runs', () => {
      const hostileLine = `${' '.repeat(20000)}${'// '.repeat(5000)}not-a-directive`;
      const start = performance.now();
      const html = md(`\`\`\`js{1}\n${hostileLine}\n\`\`\``).html();
      const elapsed = performance.now() - start;
      expect(elapsed).toBeLessThan(500);
      expect(html).toContain('not-a-directive');
    });
  });
});

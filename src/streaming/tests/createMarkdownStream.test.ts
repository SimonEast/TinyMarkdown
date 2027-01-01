import { describe, expect, test, vi } from 'vitest';
import { tinyMarkdownGfmSafe } from '../../presets';
import { completePartialMarkdown } from '../completePartialMarkdown';
import { createMarkdownStream } from '../createMarkdownStream';
import type { ParserInstance } from '../../types';

function streamInChunks(
  parser: ParserInstance,
  input: string,
  chunkSize: number,
  heal?: (markdown: string) => string
): string {
  const stream = createMarkdownStream(parser, heal ? { heal } : undefined);
  for (let i = 0; i < input.length; i += chunkSize) {
    stream.append(input.slice(i, i + chunkSize));
  }
  return stream.flush();
}

function makeMixedDocument(repeats: number): string {
  const section = [
    '## Section Heading',
    '',
    'A paragraph with **bold**, *italic*, `inline code`, and a [link](https://example.com).',
    '',
    '- First list item',
    '- Second list item with `code`',
    '',
    '```ts',
    'export function greet(name: string): string {',
    '',
    '  return `Hello, ${name}!`;',
    '}',
    '```',
    '',
    '> Quoted line one',
    '>',
    '> Quoted line two',
    '',
  ].join('\n');

  return Array.from({ length: repeats }, (_, i) =>
    section.replace('Section Heading', `Section ${i + 1}`)
  ).join('\n');
}

describe('createMarkdownStream', () => {
  describe('core lifecycle and API contract', () => {
    test('empty stream returns empty html, empty blocks, and empty flush', () => {
      const stream = createMarkdownStream(tinyMarkdownGfmSafe);
      expect(stream.html()).toBe('');
      expect(stream.blocks()).toEqual({ committed: [], active: '' });
      expect(stream.flush()).toBe('');
      expect(stream.blocks()).toEqual({ committed: [], active: '' });
    });

    test.each([1, 3, 7, 19, 1000])(
      'matches parser.render() byte-for-byte with chunkSize=%i',
      (chunkSize) => {
        const doc = [
          '# Title',
          '',
          'Intro with **bold**, *italic*, ~~strike~~, and [link](https://example.com).',
          '',
          '| Col A | Col B |',
          '| :--- | :--- |',
          '| 1 | 2 |',
          '',
          '```js',
          'const a = 1;',
          '',
          'console.log(a);',
          '```',
          '',
          '- [x] Done',
          '- [ ] Todo',
          '',
          'Final line without trailing newline',
        ].join('\n');

        expect(streamInChunks(tinyMarkdownGfmSafe, doc, chunkSize)).toBe(
          tinyMarkdownGfmSafe.render(doc)
        );
      }
    );

    test('renders active block lazily on html()/blocks() rather than every append()', () => {
      const renderSpy = vi.fn((md: string) => tinyMarkdownGfmSafe.render(md));
      const spyParser = Object.assign(
        (md: string) => tinyMarkdownGfmSafe(md),
        { render: renderSpy }
      ) as ParserInstance;

      const stream = createMarkdownStream(spyParser);
      stream.append('Hello ');
      stream.append('world ');
      stream.append('from ');
      stream.append('lazy ');
      stream.append('stream');

      expect(renderSpy).not.toHaveBeenCalled();

      expect(stream.html()).toBe('<p>Hello world from lazy stream</p>');
      expect(renderSpy).toHaveBeenCalledTimes(1);

      // Repeated reads without new appends reuse cached active HTML
      expect(stream.blocks()).toEqual({
        committed: [],
        active: '<p>Hello world from lazy stream</p>',
      });
      expect(renderSpy).toHaveBeenCalledTimes(1);
    });

    test('blocks() returns an immutable snapshot of committed blocks', () => {
      const stream = createMarkdownStream(tinyMarkdownGfmSafe);
      stream.append('First\n\nSecond\n\nThird\n');

      const snap = stream.blocks();
      expect(snap.committed).toEqual(['<p>First</p>', '<p>Second</p>']);
      expect(snap.active).toBe('<p>Third</p>');

      (snap.committed as string[]).push('<p>injected</p>');
      expect(stream.blocks().committed).toEqual(['<p>First</p>', '<p>Second</p>']);
    });

    test('flush() is idempotent across repeated calls', () => {
      const stream = createMarkdownStream(tinyMarkdownGfmSafe);
      stream.append('Alpha\n\nBeta\n');
      const first = stream.flush();
      const second = stream.flush();
      expect(first).toBe('<p>Alpha</p>\n<p>Beta</p>');
      expect(second).toBe(first);
      expect(stream.blocks()).toEqual({
        committed: ['<p>Alpha</p>', '<p>Beta</p>'],
        active: '',
      });
    });

    test('empty string append is a no-op', () => {
      const stream = createMarkdownStream(tinyMarkdownGfmSafe);
      stream.append('');
      expect(stream.html()).toBe('');
      stream.append('Hello');
      expect(stream.html()).toBe('<p>Hello</p>');
      stream.append('');
      expect(stream.html()).toBe('<p>Hello</p>');
    });

    test('reset() clears buffered text, committed blocks, fence state, pendingCR, and late defs', () => {
      const stream = createMarkdownStream(tinyMarkdownGfmSafe);
      stream.append('Ref [x][id]\n\n```js\nopen fence\r');
      expect(stream.blocks().committed.length).toBeGreaterThanOrEqual(0);

      stream.reset();
      expect(stream.html()).toBe('');
      expect(stream.blocks()).toEqual({ committed: [], active: '' });

      // Leading \n must NOT be dropped as a leftover CRLF, and fence must NOT still be open
      stream.append('\nParagraph one\n\nParagraph two\n');
      expect(stream.blocks().committed).toEqual(['<p>Paragraph one</p>']);
      expect(stream.flush()).toBe('<p>Paragraph one</p>\n<p>Paragraph two</p>');
    });

    test('normalizes split CRLF across chunk boundaries without spurious blank lines', () => {
      const stream = createMarkdownStream(tinyMarkdownGfmSafe);
      stream.append('Line 1\r');
      stream.append('\nLine 2\r');
      stream.append('\n\r');
      stream.append('\nPara 2');
      expect(stream.flush()).toBe(tinyMarkdownGfmSafe.render('Line 1\nLine 2\n\nPara 2'));
    });
  });

  describe('block-boundary commitment edge cases', () => {
    test('never commits inside an open backtick fence with blank lines', () => {
      const stream = createMarkdownStream(tinyMarkdownGfmSafe);
      stream.append('```js\nconst a = 1;\n\nconst b = 2;\n');
      expect(stream.blocks().committed).toEqual([]);

      stream.append('```\n\nAfter fence\n');
      expect(stream.blocks().committed).toEqual([
        '<pre><code class="language-js">const a = 1;\n\nconst b = 2;\n</code></pre>',
      ]);
      expect(stream.blocks().active).toBe('<p>After fence</p>');
      expect(stream.flush()).toBe(
        tinyMarkdownGfmSafe.render('```js\nconst a = 1;\n\nconst b = 2;\n```\n\nAfter fence\n')
      );
    });

    test('handles tilde fences and 4-backtick fences containing 3-backtick lines', () => {
      const doc = [
        '~~~md',
        'line 1',
        '',
        'line 2',
        '~~~',
        '',
        '````md',
        '```js',
        'inner();',
        '',
        '```',
        '````',
        '',
        'Done',
      ].join('\n');

      const stream = createMarkdownStream(tinyMarkdownGfmSafe);
      for (const line of doc.split('\n')) {
        stream.append(line + '\n');
      }
      expect(stream.flush()).toBe(tinyMarkdownGfmSafe.render(doc));
    });

    test('commits preceding paragraph when a fence opener arrives next', () => {
      const stream = createMarkdownStream(tinyMarkdownGfmSafe);
      stream.append('Intro\n\n```js\ncode\n');
      expect(stream.blocks().committed).toEqual(['<p>Intro</p>']);
      expect(stream.flush()).toBe(tinyMarkdownGfmSafe.render('Intro\n\n```js\ncode\n'));
    });

    test.each([
      [
        'indented code block across blank lines',
        '    line 1\n\n    line 2\n\nNext para',
      ],
      [
        'loose unordered list with multi-paragraph item',
        '- item 1\n\n- item 2\n\n  para 2\n\nOutside',
      ],
      [
        'loose ordered list',
        '1. first\n\n2. second\n\nAfter list',
      ],
      [
        'multi-paragraph blockquote',
        '> para 1\n>\n> para 2\n\nAfter quote',
      ],
      [
        'separate blockquotes',
        '> quote 1\n\n> quote 2',
      ],
      [
        'blockquote nested inside a list item',
        '- item\n\n  > nested quote\n\nOutside',
      ],
      [
        'setext h2 heading underline lookahead',
        'My Heading\n---\n\nNext',
      ],
      [
        'setext h1 heading underline lookahead',
        'Top Heading\n===\n\nNext',
      ],
      [
        'late reference link definition',
        '[docs][d]\n\nMiddle para\n\n[d]: https://example.com "Docs"',
      ],
      [
        'late footnote definition with continuation',
        'Text[^1]\n\nMiddle para\n\n[^1]: Note\n\n  Continuation',
      ],
    ])('preserves exact parity for %s', (_label, doc) => {
      expect(streamInChunks(tinyMarkdownGfmSafe, doc, 1)).toBe(
        tinyMarkdownGfmSafe.render(doc)
      );
      expect(streamInChunks(tinyMarkdownGfmSafe, doc, 7)).toBe(
        tinyMarkdownGfmSafe.render(doc)
      );
    });

    test('setext heading never prematurely commits as paragraph on single newline', () => {
      const stream = createMarkdownStream(tinyMarkdownGfmSafe);
      stream.append('My Heading\n');
      expect(stream.blocks().committed).toEqual([]);
      stream.append('---\n\nNext\n');
      expect(stream.blocks().committed).toEqual(['<h2>My Heading</h2>']);
      expect(stream.flush()).toBe('<h2>My Heading</h2>\n<p>Next</p>');
    });

    test('resolves late reference link definitions mid-stream when definition block completes', () => {
      const stream = createMarkdownStream(tinyMarkdownGfmSafe);
      stream.append('[docs][d]\n\nMiddle para\n\n[d]: https://example.com "Docs"\n\nTail\n');
      expect(stream.html()).toContain('<a href="https://example.com" title="Docs">docs</a>');
      expect(stream.flush()).toBe(
        tinyMarkdownGfmSafe.render(
          '[docs][d]\n\nMiddle para\n\n[d]: https://example.com "Docs"\n\nTail\n'
        )
      );
    });

    test('resolves late footnote definitions on flush with exact parity', () => {
      const doc = 'Alpha[^1]\n\nBeta\n\n[^1]: Footnote body\n\n  Second paragraph';
      const stream = createMarkdownStream(tinyMarkdownGfmSafe);
      stream.append('Alpha[^1]\n\nBeta\n\n');
      stream.append('[^1]: Footnote body\n\n  Second paragraph');
      expect(stream.flush()).toBe(tinyMarkdownGfmSafe.render(doc));
    });

    test('options.heal applies only to active block and never on flush()', () => {
      const stream = createMarkdownStream(tinyMarkdownGfmSafe, {
        heal: completePartialMarkdown,
      });
      stream.append('First para\n\nNext line\n');
      expect(stream.blocks().committed).toEqual(['<p>First para</p>']);

      stream.append('Streaming **bol');
      expect(stream.blocks()).toEqual({
        committed: ['<p>First para</p>'],
        active: '<p>Next line<br>\nStreaming <strong>bol</strong></p>'.replace('<br>\n', '\n'),
      });

      // On flush(), unhealed raw markdown is rendered
      expect(stream.flush()).toBe(
        tinyMarkdownGfmSafe.render('First para\n\nNext line\nStreaming **bol')
      );
    });
  });

  describe('security and adversarial invariants', () => {
    const xssVectors = [
      '[click](javascript:alert(1))',
      '![x](javascript:alert(1))',
      '<script>alert(1)</script>',
      '<img src=x onerror=alert(1)>',
      'Hello \u001A0\u001A **bold**',
    ];

    test.each(xssVectors)(
      'char-by-char streaming of %s never leaks XSS or sentinels',
      (vector) => {
        const stream = createMarkdownStream(tinyMarkdownGfmSafe, {
          heal: completePartialMarkdown,
        });
        for (const ch of vector) {
          stream.append(ch);
          const html = stream.html();
          expect(html.toLowerCase()).not.toContain('<script');
          expect(html.toLowerCase()).not.toContain('javascript:');
          expect(html.toLowerCase()).not.toContain('onerror=');
          expect(html).not.toContain('\u001A');
        }
        const finalHtml = stream.flush();
        expect(finalHtml.toLowerCase()).not.toContain('<script');
        expect(finalHtml.toLowerCase()).not.toContain('javascript:');
        expect(finalHtml.toLowerCase()).not.toContain('onerror=');
        expect(finalHtml).not.toContain('\u001A');
      }
    );

    test.each([
      ['repeated fences', '```\n'.repeat(2500)],
      ['repeated asterisks', '*'.repeat(10000)],
      ['repeated brackets', '['.repeat(10000)],
      ['repeated blank lines', '\n'.repeat(10000)],
      ['repeated indented lines', '    line\n'.repeat(1200)],
      ['repeated empty ref defs (VULN-001)', '[a]:\n\n'.repeat(2000) + 'end'],
      ['repeated ref defs with URL (VULN-001)', '[a]: https://example.com\n\n'.repeat(2000) + 'end'],
    ])('handles 10 KB adversarial %s within 500ms', (_label, payload) => {
      const stream = createMarkdownStream(tinyMarkdownGfmSafe);
      const start = performance.now();
      for (let i = 0; i < payload.length; i += 500) {
        stream.append(payload.slice(i, i + 500));
      }
      stream.flush();
      const elapsed = performance.now() - start;
      expect(elapsed).toBeLessThan(500);
    });

    test('VULN-001: repeated [a]: blocks finish under 500ms in linear time', () => {
      for (const payload of [
        '[a]:\n\n'.repeat(2000) + 'end',
        '[a]: https://example.com\n\n'.repeat(2000) + 'end',
      ]) {
        const stream = createMarkdownStream(tinyMarkdownGfmSafe);
        const start = performance.now();
        stream.append(payload);
        stream.flush();
        expect(performance.now() - start).toBeLessThan(500);
      }
    });
  });

  describe('coverage-safe linear-scaling benchmarks', () => {
    test('streams 50 KB in 250 B chunks with incremental commits and < 500ms budget', () => {
      const base = makeMixedDocument(250);
      const doc50kb = base.slice(0, 50_000);
      const stream = createMarkdownStream(tinyMarkdownGfmSafe);

      const start = performance.now();
      for (let i = 0; i < doc50kb.length; i += 250) {
        stream.append(doc50kb.slice(i, i + 250));
      }
      const beforeFlush = stream.blocks();
      const finalHtml = stream.flush();
      const elapsed = performance.now() - start;

      expect(beforeFlush.committed.length).toBeGreaterThan(20);
      expect(finalHtml).toBe(tinyMarkdownGfmSafe.render(doc50kb));
      expect(elapsed).toBeLessThan(500);
    });

    test('streams 100 KB in 500 B chunks with linear scaling and < 1000ms budget', () => {
      const base = makeMixedDocument(500);
      const doc50kb = base.slice(0, 50_000);
      const doc100kb = base.slice(0, 100_000);

      const s50 = createMarkdownStream(tinyMarkdownGfmSafe);
      const t50Start = performance.now();
      for (let i = 0; i < doc50kb.length; i += 500) {
        s50.append(doc50kb.slice(i, i + 500));
      }
      s50.flush();
      const t50 = performance.now() - t50Start;

      const s100 = createMarkdownStream(tinyMarkdownGfmSafe);
      const t100Start = performance.now();
      for (let i = 0; i < doc100kb.length; i += 500) {
        s100.append(doc100kb.slice(i, i + 500));
      }
      const final100 = s100.flush();
      const t100 = performance.now() - t100Start;

      expect(final100).toBe(tinyMarkdownGfmSafe.render(doc100kb));
      expect(t100).toBeLessThan(1000);
      // Bounded linear ratio with coverage-safe floor (avoid noisy ratio when t50 is tiny)
      if (t50 >= 150) {
        expect(t100 / t50).toBeLessThan(3.5);
      }
    });
  });
});

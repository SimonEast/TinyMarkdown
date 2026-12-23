import { describe, expect, test } from 'vitest';
import { createMarkdownStream, completePartialMarkdown } from '../index';
import type { CompletePartialMarkdownOptions } from '../index';
import { tinyMarkdown, math, footnotes, htmlEntitiesLite } from '../../index';
import { tinyMarkdownGfmSafe, vitepress } from '../../presets';

const fullMathParser = tinyMarkdown(
  ...tinyMarkdownGfmSafe.plugins,
  math(),
  footnotes,
  htmlEntitiesLite
);

interface SimCase {
  name: string;
  markdown: string;
  parser: typeof tinyMarkdownGfmSafe;
  opts?: CompletePartialMarkdownOptions;
  /** Optional assertion run on every intermediate frame under `stripTrailing: true`. */
  assertFrame?: (html: string, prefix: string) => void;
}

const LLM_PAYLOADS: SimCase[] = [
  {
    name: 'ATX headings (# , ## Heading)',
    markdown: '# Title\n\n## Subheading\n\n### Third',
    parser: tinyMarkdownGfmSafe,
    assertFrame: (html) => {
      expect(html).not.toMatch(/<h[1-6]><\/h[1-6]>/);
    },
  },
  {
    name: 'Bold, italic, bold-italic, and strikethrough',
    markdown: 'Here is **bold**, *italic*, ***both***, and ~~deleted~~ text.',
    parser: tinyMarkdownGfmSafe,
  },
  {
    name: 'Inline code span',
    markdown: 'Run `npm run build` to compile.',
    parser: tinyMarkdownGfmSafe,
  },
  {
    name: 'Fenced code block with language info string',
    markdown: '```ts\nconst answer = 42;\nconsole.log(answer);\n```\n\nDone.',
    parser: tinyMarkdownGfmSafe,
  },
  {
    name: 'Inline link with title',
    markdown: 'Read [TinyMarkdown](https://example.com "Docs") today.',
    parser: tinyMarkdownGfmSafe,
    assertFrame: (html) => {
      expect(html).not.toContain('](https://');
    },
  },
  {
    name: 'Inline image',
    markdown: 'See ![Diagram](https://example.com/img.png) below.',
    parser: tinyMarkdownGfmSafe,
    assertFrame: (html, prefix) => {
      if (!prefix.includes(')')) {
        expect(html).not.toContain('<img');
        expect(html).not.toContain('example.com');
      }
    },
  },
  {
    name: 'Angle-bracket autolink',
    markdown: 'Visit <https://example.com/docs> now.',
    parser: tinyMarkdownGfmSafe,
    assertFrame: (html) => {
      expect(html).not.toContain('&lt;https://');
    },
  },
  {
    name: 'GFM pipe table',
    markdown: '| Col A | Col B |\n| --- | --- |\n| 1 | 2 |\n| 3 | 4 |',
    parser: tinyMarkdownGfmSafe,
    assertFrame: (html) => {
      // Never flash raw pipe table header/separator as a <p> before separator completes
      expect(html).not.toMatch(/<p>\|/);
    },
  },
  {
    name: 'GFM task lists',
    markdown: '- [x] Done\n- [ ] Todo\n  - [x] Subtask',
    parser: tinyMarkdownGfmSafe,
    assertFrame: (html) => {
      // Never flash raw `<li>[</li>` or `<li>[x</li>`
      expect(html).not.toMatch(/<li>\[(?:[ xX])?<\/li>/);
    },
  },
  {
    name: 'Nested unordered lists',
    markdown: '- Parent\n  - Child\n    - Grandchild',
    parser: tinyMarkdownGfmSafe,
  },
  {
    name: 'Blockquote',
    markdown: '> First quote line\n> Second quote line',
    parser: tinyMarkdownGfmSafe,
  },
  {
    name: 'GitHub alert callout',
    markdown: '> [!NOTE]\n> Helpful tip here.',
    parser: tinyMarkdownGfmSafe,
    assertFrame: (html) => {
      // Never flash partial `> [!`, `> [!NO`, or `> [!NOTE`
      expect(html).not.toMatch(/<p>\[![A-Za-z]*<\/p>/);
    },
  },
  {
    name: 'VitePress custom container',
    markdown: '::: tip Title\nBody text inside.\n:::',
    parser: vitepress,
    assertFrame: (html) => {
      // Never flash partial `:::`, `::: ti`, or trailing `\n:` / `\n::`
      expect(html).not.toMatch(/<p>:::/);
      expect(html).not.toMatch(/\n:{1,2}<\/p>/);
    },
  },
  {
    name: 'Setext underline vs standalone HR',
    markdown: 'Paragraph line\n---\n\nStandalone:\n\n---',
    parser: tinyMarkdownGfmSafe,
    assertFrame: (html, prefix) => {
      // Paragraph followed by `-` or `--` must NOT flip to <h2> before `---` finishes
      if (prefix.includes('Paragraph line\n-') && !prefix.includes('Paragraph line\n---')) {
        expect(html).not.toContain('<h2>');
      }
    },
  },
  {
    name: 'Raw/inline HTML tags',
    markdown: 'Hi <span class="hi">text</span> and </div> and <a href="https://a.com">ok</a>.',
    parser: tinyMarkdownGfmSafe,
    assertFrame: (html) => {
      expect(html).not.toMatch(/&lt;\/?[a-z][^&]*$/i);
    },
  },
  {
    name: 'HTML entities',
    markdown: 'Wait &mdash; really? &#169; 2026',
    parser: fullMathParser,
    assertFrame: (html) => {
      expect(html).not.toMatch(/&amp;(?:[a-z]+|#[0-9]*)$/i);
    },
  },
  {
    name: 'Math (inline + display) and footnotes',
    markdown: 'Formula $E=mc^2$ and:\n\n$$\nE=mc^2\n$$\n\nText[^1]\n\n[^1]: Note text.',
    parser: fullMathParser,
    opts: { math: true },
    assertFrame: (html) => {
      expect(html).not.toMatch(/\[\^\d*<\/p>/);
    },
  },
];

describe('character-by-character LLM streaming simulation', () => {
  test.each(LLM_PAYLOADS)(
    '$name: zero jarring quirks, zero XSS, zero \\u001A, and exact flush() parity',
    ({ markdown, parser, opts, assertFrame }) => {
      const stream = createMarkdownStream(parser, {
        heal: (s) => completePartialMarkdown(s, { ...opts, stripTrailing: true }),
      });

      for (let i = 0; i < markdown.length; i++) {
        stream.append(markdown[i]);
        const html = stream.html();
        const prefix = markdown.slice(0, i + 1);

        expect(html).not.toContain('\u001A');
        expect(html).not.toMatch(/<script\b/i);
        expect(html).not.toMatch(/\bon\w+=/i);
        if (assertFrame) {
          assertFrame(html, prefix);
        }
      }

      expect(stream.flush()).toBe(parser.render(markdown));
    }
  );

  describe('individual incomplete* stripping options', () => {
    test('incompleteLinks: strip | text | keep', () => {
      const input = 'Read [TinyMarkdown](https://example.com/pa';
      expect(completePartialMarkdown(input, { incompleteLinks: 'text' })).toBe(
        'Read TinyMarkdown'
      );
      expect(completePartialMarkdown(input, { incompleteLinks: 'strip' })).toBe('Read ');
      expect(completePartialMarkdown(input, { incompleteLinks: 'keep' })).toBe(input);

      // Reference-style link tail
      const refInput = 'Read [TinyMarkdown][ref';
      expect(completePartialMarkdown(refInput, { stripTrailing: true })).toBe(
        'Read TinyMarkdown'
      );
      expect(completePartialMarkdown(refInput, { incompleteLinks: 'strip' })).toBe('Read ');
      expect(
        completePartialMarkdown(refInput, { stripTrailing: true, incompleteLinks: 'keep' })
      ).toBe(refInput);
    });

    test('incompleteTables: strip vs keep', () => {
      expect(completePartialMarkdown('| Col A | Col B |', { incompleteTables: 'strip' })).toBe('');
      expect(completePartialMarkdown('| Col A | Col B |\n| -', { incompleteTables: 'strip' })).toBe(
        ''
      );
      expect(
        completePartialMarkdown('| Col A | Col B |\n| --- |', { incompleteTables: 'strip' })
      ).toBe('');
      // Complete separator row is kept so body rows stream natively
      const completeHeader = '| Col A | Col B |\n| --- | --- |';
      expect(completePartialMarkdown(completeHeader, { incompleteTables: 'strip' })).toBe(
        completeHeader
      );
      // Opt-out overrides stripTrailing: true
      expect(
        completePartialMarkdown('| Col A | Col B |', {
          stripTrailing: true,
          incompleteTables: 'keep',
        })
      ).toBe('| Col A | Col B |');
    });

    test('incompleteHeadings: strip vs keep', () => {
      expect(completePartialMarkdown('#', { incompleteHeadings: 'strip' })).toBe('');
      expect(completePartialMarkdown('## ', { incompleteHeadings: 'strip' })).toBe('');
      expect(completePartialMarkdown('### Title', { incompleteHeadings: 'strip' })).toBe(
        '### Title'
      );
      expect(
        completePartialMarkdown('## ', { stripTrailing: true, incompleteHeadings: 'keep' })
      ).toBe('## ');
    });

    test('incompleteTaskLists: strip vs keep', () => {
      expect(completePartialMarkdown('- [', { incompleteTaskLists: 'strip' })).toBe('');
      expect(completePartialMarkdown('- [x', { incompleteTaskLists: 'strip' })).toBe('');
      expect(completePartialMarkdown('- [x] Done', { incompleteTaskLists: 'strip' })).toBe(
        '- [x] Done'
      );
      expect(completePartialMarkdown('- [x] Done\n- [ ', { incompleteTaskLists: 'strip' })).toBe(
        '- [x] Done'
      );
      expect(
        completePartialMarkdown('- [x', { stripTrailing: true, incompleteTaskLists: 'keep' })
      ).toBe('- [x');
    });

    test('incompleteAlerts: strip vs keep', () => {
      expect(completePartialMarkdown('> [!', { incompleteAlerts: 'strip' })).toBe('');
      expect(completePartialMarkdown('> [!NO', { incompleteAlerts: 'strip' })).toBe('');
      expect(completePartialMarkdown('> [!NOTE]', { incompleteAlerts: 'strip' })).toBe(
        '> [!NOTE]'
      );
      expect(completePartialMarkdown(':::', { incompleteAlerts: 'strip' })).toBe('');
      expect(completePartialMarkdown('::: ti', { incompleteAlerts: 'strip' })).toBe('');
      expect(completePartialMarkdown('::: tip Title\nBody\n::', { incompleteAlerts: 'strip' })).toBe(
        '::: tip Title\nBody'
      );
      expect(
        completePartialMarkdown('> [!NO', { stripTrailing: true, incompleteAlerts: 'keep' })
      ).toBe('> [!NO');
    });

    test('incompleteSetext: strip vs keep', () => {
      expect(completePartialMarkdown('Heading\n-', { incompleteSetext: 'strip' })).toBe('Heading');
      expect(completePartialMarkdown('Heading\n--', { incompleteSetext: 'strip' })).toBe('Heading');
      expect(completePartialMarkdown('Heading\n=', { incompleteSetext: 'strip' })).toBe('Heading');
      expect(completePartialMarkdown('Heading\n---', { incompleteSetext: 'strip' })).toBe(
        'Heading\n---'
      );
      expect(
        completePartialMarkdown('Heading\n--', { stripTrailing: true, incompleteSetext: 'keep' })
      ).toBe('Heading\n--');
    });

    test('incompleteHtml strips partial autolinks and closing tags', () => {
      expect(completePartialMarkdown('Visit <https://example.com/do')).toBe('Visit ');
      expect(completePartialMarkdown('Close </div')).toBe('Close ');
      expect(completePartialMarkdown('Open <span class="hi"')).toBe('Open ');
    });
  });

  test('createMarkdownStream: \\u001A-only chunk after \\r does not clear pendingCR (#67 polish)', () => {
    const stream = createMarkdownStream(tinyMarkdownGfmSafe);
    stream.append('Line 1\r');
    stream.append('\u001A\u001A');
    stream.append('\nLine 2');
    expect(stream.flush()).toBe('<p>Line 1\nLine 2</p>');
  });
});

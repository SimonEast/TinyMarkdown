import { describe, it, expect, test, vi } from 'vitest';
import {
  tinyMarkdown,
  math,
  codeBlocks,
  indentedCodeBlocks,
  inlineCode,
  blockquotes,
  bold,
  italics,
  emphasis,
  strikethrough,
  links,
  images,
  autolink,
  htmlWhitelist,
  typography,
  brs,
  standardPreset,
  basicPreset,
} from '../../index';

describe('math module', () => {
  const md = tinyMarkdown(math());
  const mdFull = tinyMarkdown(
    codeBlocks,
    blockquotes,
    indentedCodeBlocks,
    inlineCode,
    math(),
    htmlWhitelist(),
    autolink(),
    links,
    images,
    emphasis,
    strikethrough,
    typography,
    brs
  );

  describe('inline math ($...$)', () => {
    test.each([
      ['simple equation', '$E = mc^2$', '<p><span class="math math-inline">E = mc^2</span></p>'],
      [
        'Pythagorean theorem in prose',
        'Given $a^2 + b^2 = c^2$, solve for $c$.',
        '<p>Given <span class="math math-inline">a^2 + b^2 = c^2</span>, solve for <span class="math math-inline">c</span>.</p>',
      ],
      [
        'single character variable',
        'Let $x$ be real.',
        '<p>Let <span class="math math-inline">x</span> be real.</p>',
      ],
      [
        'TeX commands with backslashes',
        '$\\frac{a}{b} + \\sqrt{x}$',
        '<p><span class="math math-inline">\\frac{a}{b} + \\sqrt{x}</span></p>',
      ],
      [
        'escaped dollar sign inside math does not close span',
        '$\\$5 + \\$10 = \\$15$',
        '<p><span class="math math-inline">\\$5 + \\$10 = \\$15</span></p>',
      ],
      [
        'double backslash before opening dollar opens math',
        '\\\\$x$',
        '<p>\\<span class="math math-inline">x</span></p>',
      ],
      [
        'soft line break inside inline math',
        '$a +\nb$',
        '<p><span class="math math-inline">a +\nb</span></p>',
      ],
      [
        'comparison operators HTML-escaped',
        '$a < b$ and $c > d$ and $x & y$',
        '<p><span class="math math-inline">a &lt; b</span> and <span class="math math-inline">c &gt; d</span> and <span class="math math-inline">x &amp; y</span></p>',
      ],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('display math blocks ($$...$$)', () => {
    test.each([
      [
        'multi-line display block',
        '$$\n\\int_0^\\infty e^{-x^2}\\,dx = \\frac{\\sqrt{\\pi}}{2}\n$$',
        '<div class="math math-display">\\int_0^\\infty e^{-x^2}\\,dx = \\frac{\\sqrt{\\pi}}{2}</div>',
      ],
      [
        'multi-line display block with multiple body lines',
        '$$\na = b + c\nd = e + f\n$$',
        '<div class="math math-display">a = b + c\nd = e + f</div>',
      ],
      [
        'single-line display math on its own paragraph',
        '$$E = mc^2$$',
        '<div class="math math-display">E = mc^2</div>',
      ],
      [
        'single-line display math with 3 leading spaces and trailing tabs/spaces',
        '   $$E = mc^2$$  \t',
        '<div class="math math-display">E = mc^2</div>',
      ],
      [
        'display math embedded between prose lines in same paragraph',
        'Before:\n$$\nE = mc^2\n$$\nAfter.',
        '<p>Before:</p>\n<div class="math math-display">E = mc^2</div>\n<p>After.</p>',
      ],
      [
        'single-line display math embedded between prose lines',
        'Before:\n$$E = mc^2$$\nAfter.',
        '<p>Before:</p>\n<div class="math math-display">E = mc^2</div>\n<p>After.</p>',
      ],
      [
        'display math with HTML characters escaped',
        '$$\nx < y & z > 0\n$$',
        '<div class="math math-display">x &lt; y &amp; z &gt; 0</div>',
      ],
      [
        'empty $$$$ stays literal text',
        '$$$$',
        '<p>$$$$</p>',
      ],
      [
        'empty multi-line $$ block stays literal text',
        '$$\n$$',
        '<p>$$\n$$</p>',
      ],
      [
        'two $$...$$ expressions on one line do not merge into broken display block',
        '$$a$$ and $$b$$',
        '<p>$$a$$ and $$b$$</p>',
      ],
      [
        'single-line display math with escaped \\$$ inside body',
        '$$a + \\$$ + b$$',
        '<div class="math math-display">a + \\$$ + b</div>',
      ],
      [
        'whitespace-only single-line $$   $$ stays literal text',
        '$$   $$',
        '<p>$$   $$</p>',
      ],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });

    it('renders display math inside blockquotes', () => {
      const input = '> $$\n> E = mc^2\n> $$';
      expect(mdFull(input).html()).toBe(
        '<blockquote>\n<div class="math math-display">E = mc^2</div>\n</blockquote>'
      );
    });

    it('does not swallow the rest of the document on an unclosed $$ block', () => {
      const input = '$$\nunclosed math\n\nNormal **bold** paragraph.\n\n$$\nE = mc^2\n$$';
      const html = mdFull(input).html();
      expect(html).toContain('<p>$$\nunclosed math</p>');
      expect(html).toContain('<p>Normal <strong>bold</strong> paragraph.</p>');
      expect(html).toContain('<div class="math math-display">E = mc^2</div>');
    });
  });

  describe('currency-safe Pandoc/GitHub non-interference', () => {
    test.each([
      ['two dollar amounts with and', '$5 and $10', '<p>$5 and $10</p>'],
      ['dollar range with to', 'Costs $5 to $10 today.', '<p>Costs $5 to $10 today.</p>'],
      ['single dollar amount', 'Total is $100.', '<p>Total is $100.</p>'],
      ['multiple currency amounts', 'Prices: $5, $10, and $20.', '<p>Prices: $5, $10, and $20.</p>'],
      ['decimal currency amounts', 'From $5.99 to $12.50.', '<p>From $5.99 to $12.50.</p>'],
      ['space after opening $', '$ 5 + 5$', '<p>$ 5 + 5$</p>'],
      ['space before closing $', '$5 + 5 $', '<p>$5 + 5 $</p>'],
      ['space on both sides', '$ x $', '<p>$ x $</p>'],
      ['ASCII digit immediately after closing $', '$x$1', '<p>$x$1</p>'],
      ['backslash-escaped dollars', '\\$E = mc^2\\$', '<p>$E = mc^2$</p>'],
      ['escaped opening $ before unescaped $', '\\$5 and $x', '<p>$5 and $x</p>'],
      ['unclosed double $$ does not open single $ math', '$$5 and $x$', '<p>$$5 and <span class="math math-inline">x</span></p>'],
      [
        'currency amount followed by real inline math in same sentence',
        'It costs $5 to compute $x + y$.',
        '<p>It costs $5 to compute <span class="math math-inline">x + y</span>.</p>',
      ],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('Markdown inline syntax protection', () => {
    const mdWithBoldItalics = tinyMarkdown(
      math(),
      bold,
      italics,
      strikethrough,
      typography,
      htmlWhitelist(),
      autolink()
    );

    test.each([
      [
        'underscores in subscripts do not become <em>',
        '$x_1 + x_2 = x_3$',
        '<p><span class="math math-inline">x_1 + x_2 = x_3</span></p>',
      ],
      [
        'asterisks in multiplication do not become <em>',
        '$a * b * c$',
        '<p><span class="math math-inline">a * b * c</span></p>',
      ],
      [
        'double asterisks do not become <strong>',
        '$a ** b ** c$',
        '<p><span class="math math-inline">a ** b ** c</span></p>',
      ],
      [
        'tildes do not become <del>',
        '$a ~~ b ~~ c$',
        '<p><span class="math math-inline">a ~~ b ~~ c</span></p>',
      ],
      [
        'typography quotes and dashes are untouched inside math',
        '$a -- b --- c "x"$',
        '<p><span class="math math-inline">a -- b --- c "x"</span></p>',
      ],
      [
        'angle brackets across two inline math spans are not eaten by htmlWhitelist',
        '$a < b$ and $c > d$',
        '<p><span class="math math-inline">a &lt; b</span> and <span class="math math-inline">c &gt; d</span></p>',
      ],
      [
        'display math protects underscores, asterisks, backslashes, and typography',
        '$$\nx_1 * x_2 -- \\alpha\n$$',
        '<div class="math math-display">x_1 * x_2 -- \\alpha</div>',
      ],
    ])('%s', (_, input, expected) => {
      expect(mdWithBoldItalics(input).html()).toBe(expected);
      expect(mdFull(input).html()).toBe(expected);
    });
  });

  describe('code block and inline code exclusion', () => {
    test.each([
      [
        'inline code span containing inline math',
        'Use `$E = mc^2$` in TeX.',
        '<p>Use <code>$E = mc^2$</code> in TeX.</p>',
      ],
      [
        'fenced code block containing display and inline math',
        '```\n$$\nE = mc^2\n$$\n$a + b$\n```',
        '<pre><code>$$\nE = mc^2\n$$\n$a + b$\n</code></pre>',
      ],
      [
        '4-space indented code block containing display math',
        '    $$\n    E = mc^2\n    $$',
        '<pre><code>$$\nE = mc^2\n$$\n</code></pre>',
      ],
      [
        '4-space indented single-line $$ stays indented code block',
        '    $$E = mc^2$$',
        '<pre><code>$$E = mc^2$$\n</code></pre>',
      ],
      [
        '4-space indented inline math stays indented code block',
        '    $E = mc^2$',
        '<pre><code>$E = mc^2$\n</code></pre>',
      ],
    ])('%s', (_, input, expected) => {
      expect(mdFull(input).html()).toBe(expected);
    });
  });

  describe('options: delimiters, classPrefix, and render callback', () => {
    it('wraps escaped TeX in \\(...\\) and \\[...\\] when delimiters: true', () => {
      const mdDelim = tinyMarkdown(math({ delimiters: true }));
      expect(mdDelim('$E = mc^2$').html()).toBe(
        '<p><span class="math math-inline">\\(E = mc^2\\)</span></p>'
      );
      expect(mdDelim('$$\nx < y\n$$').html()).toBe(
        '<div class="math math-display">\\[x &lt; y\\]</div>'
      );
    });

    it('applies custom classPrefix to inline and display elements', () => {
      const mdPrefix = tinyMarkdown(math({ classPrefix: 'katex_box-1' }));
      expect(mdPrefix('$x$').html()).toBe(
        '<p><span class="katex_box-1 katex_box-1-inline">x</span></p>'
      );
      expect(mdPrefix('$$x$$').html()).toBe(
        '<div class="katex_box-1 katex_box-1-display">x</div>'
      );
    });

    test.each([
      ['empty string', ''],
      ['contains space', 'math extra'],
      ['attribute breakout quote', 'math" onclick="alert(1)'],
      ['angle brackets', '<script>'],
      ['slash character', 'math/inline'],
    ])('rejects invalid classPrefix (%s)', (_, badPrefix) => {
      expect(() => math({ classPrefix: badPrefix })).toThrow(TypeError);
    });

    it('invokes custom render(tex, displayMode) with raw TeX for inline and display math', () => {
      const render = vi.fn(
        (tex: string, displayMode: boolean) =>
          `<math display="${displayMode ? 'block' : 'inline'}">${tex}</math>`
      );
      const mdCustom = tinyMarkdown(math({ render, delimiters: true }));

      const html = mdCustom('Inline $a < b$ and:\n\n$$\n\\frac{1}{2}\n$$').html();

      expect(render).toHaveBeenCalledTimes(2);
      expect(render).toHaveBeenNthCalledWith(1, '\\frac{1}{2}', true);
      expect(render).toHaveBeenNthCalledWith(2, 'a < b', false);
      expect(html).toBe(
        '<p>Inline <span class="math math-inline"><math display="inline">a < b</math></span> and:</p>\n' +
          '<div class="math math-display"><math display="block">\\frac{1}{2}</math></div>'
      );
    });
  });

  describe('opt-in isolation from presets', () => {
    it('is not enabled by default in basicPreset or standardPreset', () => {
      expect(tinyMarkdown(basicPreset)('$E = mc^2$').html()).toBe('<p>$E = mc^2$</p>');
      expect(tinyMarkdown(standardPreset)('$E = mc^2$').html()).toBe('<p>$E = mc^2$</p>');
    });
  });

  describe('security: XSS, sentinel isolation, and ReDoS', () => {
    test.each([
      [
        'inline XSS payload escaped in default mode',
        '$<script>alert(1)</script>$',
        '<p><span class="math math-inline">&lt;script&gt;alert(1)&lt;/script&gt;</span></p>',
      ],
      [
        'display XSS payload escaped in default mode',
        '$$\n<img src=x onerror=alert(1)>\n$$',
        '<div class="math math-display">&lt;img src=x onerror=alert(1)&gt;</div>',
      ],
      [
        'literal sentinel char stripped before math parsing',
        '$\u001A0\u001A$',
        '<p><span class="math math-inline">0</span></p>',
      ],
    ])('%s', (_, input, expected) => {
      const html = mdFull(input).html();
      expect(html).toBe(expected);
      expect(html).not.toContain('\u001A');
      expect(html).not.toContain('<script>');
    });

    it('never nests or leaks \\u001A sentinels when math spans an inlineCode token', () => {
      const html = mdFull('$a + `b` + c$').html();
      expect(html).not.toContain('\u001A');
      expect(html).toContain('<code>b</code>');
    });

    it('prevents attribute breakout when math appears inside link URL or image alt', () => {
      const imgHtml = mdFull('![$"onerror="alert(1)$](https://example.com/a.png)').html();
      expect(imgHtml).not.toContain('\u001A');
      expect(imgHtml).not.toMatch(/\sonerror=/i);

      const linkHtml = mdFull('[click](https://example.com/$"onclick="alert(1)$)').html();
      expect(linkHtml).not.toContain('\u001A');
      expect(linkHtml).not.toMatch(/\sonclick=/i);
    });

    test.each([
      ['10k currency tokens', '$1 '.repeat(10000)],
      ['10k unclosed $a tokens', '$a '.repeat(10000)],
      ['10k unclosed $$ lines', '$$\n'.repeat(10000)],
      ['10k backslashes before $x$', '\\'.repeat(10000) + '$x$'],
      ['5k single-line $$ blocks', '$$a$$\n'.repeat(5000)],
    ])('ReDoS / linear-time guard (%s) completes in < 150ms', (_, payload) => {
      const start = performance.now();
      const html = mdFull(payload).html();
      const elapsed = performance.now() - start;
      expect(elapsed).toBeLessThan(150);
      expect(html).not.toContain('\u001A');
    });
  });
});

import { describe, expect, test } from 'vitest';
import {
  tinyMarkdown,
  headings,
  headingIds,
  toc,
  bold,
  italics,
  inlineCode,
  links,
  referenceLinks,
  lists,
  footnotes,
  codeBlocks,
  indentedCodeBlocks,
  htmlWhitelist,
  htmlUnrestricted,
  basicPreset,
  standardPreset,
} from '../../index';

describe('toc module', () => {
  test.each(['[[toc]]', '[[TOC]]', '[[Toc]]', '[TOC]', '[toc]', '[Toc]', '   [[toc]]  ', '  [TOC]\t'])(
    'recognizes standalone marker %j',
    (marker) => {
      const md = tinyMarkdown(headings, toc());
      const html = md.render(`${marker}\n\n## Alpha\n\n### Beta`);
      expect(html).toBe(
        [
          '<nav class="table-of-contents">',
          '<ul>',
          '<li><a href="#alpha">Alpha</a>',
          '<ul>',
          '<li><a href="#beta">Beta</a></li>',
          '</ul>',
          '</li>',
          '</ul>',
          '</nav>',
          '<h2 id="alpha">Alpha</h2>',
          '<h3 id="beta">Beta</h3>',
        ].join('\n')
      );
    }
  );

  test('splits surrounding lines when marker is on its own line inside a paragraph block', () => {
    const md = tinyMarkdown(headings, toc());
    const html = md.render('Intro line\n[TOC]\nOutro line\n\n## Section');
    expect(html).toBe(
      [
        '<p>Intro line</p>',
        '<nav class="table-of-contents">',
        '<ul>',
        '<li><a href="#section">Section</a></li>',
        '</ul>',
        '</nav>',
        '<p>Outro line</p>',
        '<h2 id="section">Section</h2>',
      ].join('\n')
    );
  });

  test('replaces multiple TOC markers in the same document', () => {
    const md = tinyMarkdown(headings, toc());
    const html = md.render('[[toc]]\n\n## One\n\n[TOC]');
    expect(html.match(/<nav class="table-of-contents">/g)).toHaveLength(2);
  });

  test('ignores markers inside fenced/indented code blocks, inline code, and inline sentences', () => {
    const md = tinyMarkdown(codeBlocks, indentedCodeBlocks, inlineCode, headings, toc());
    const input = [
      'Use [[toc]] or [TOC] or `[[toc]]` in prose.',
      '',
      '```markdown',
      '[[toc]]',
      '[TOC]',
      '```',
      '',
      '    [[toc]]',
      '    [TOC]',
      '',
      '## Real Section',
    ].join('\n');

    const html = md.render(input);
    expect(html).not.toContain('<nav');
    expect(html).toContain('<p>Use [[toc]] or [TOC] or <code>[[toc]]</code> in prose.</p>');
    expect(html).toContain('<pre><code class="language-markdown">[[toc]]\n[TOC]\n</code></pre>');
    expect(html).toContain('<pre><code>[[toc]]\n[TOC]\n</code></pre>');
    // Standalone toc() must not mutate headings when no active TOC marker exists
    expect(html).toContain('<h2>Real Section</h2>');
  });

  test('removes TOC marker cleanly when no headings match the configured level range', () => {
    const md = tinyMarkdown(headings, toc());
    expect(md.render('# Only H1\n\n[[toc]]\n\n#### Only H4')).toBe(
      '<h1>Only H1</h1>\n<h4>Only H4</h4>'
    );
  });

  describe('level filtering, listType, and className options', () => {
    test('defaults to minLevel: 2, maxLevel: 3 (excluding h1 and h4–h6)', () => {
      const md = tinyMarkdown(headings, toc());
      const html = md.render('[[toc]]\n\n# H1\n\n## H2\n\n### H3\n\n#### H4');
      expect(html).toContain('<h1>H1</h1>');
      expect(html).toContain('<h2 id="h2">H2</h2>');
      expect(html).toContain('<h3 id="h3">H3</h3>');
      expect(html).toContain('<h4>H4</h4>');
      expect(html).not.toContain('#h1');
      expect(html).not.toContain('#h4');
    });

    test('supports custom minLevel, maxLevel, listType: "ol", and custom className', () => {
      const md = tinyMarkdown(
        headings,
        toc({ minLevel: 1, maxLevel: 4, listType: 'ol', className: 'doc-toc' })
      );
      const html = md.render('[TOC]\n\n# Title\n\n## Sub\n\n#### Deep\n\n### Mid\n\n## Sibling');
      expect(html).toBe(
        [
          '<nav class="doc-toc">',
          '<ol>',
          '<li><a href="#title">Title</a>',
          '<ol>',
          '<li><a href="#sub">Sub</a>',
          '<ol>',
          '<li><a href="#deep">Deep</a></li>',
          '</ol>',
          '<ol>',
          '<li><a href="#mid">Mid</a></li>',
          '</ol>',
          '</li>',
          '<li><a href="#sibling">Sibling</a></li>',
          '</ol>',
          '</li>',
          '</ol>',
          '</nav>',
          '<h1 id="title">Title</h1>',
          '<h2 id="sub">Sub</h2>',
          '<h4 id="deep">Deep</h4>',
          '<h3 id="mid">Mid</h3>',
          '<h2 id="sibling">Sibling</h2>',
        ].join('\n')
      );
    });

    test('handles document starting with a deeper heading (h3 then h2 then h3)', () => {
      const md = tinyMarkdown(headings, toc());
      const html = md.render('[[toc]]\n\n### Early Sub\n\n## Main\n\n### Child');
      expect(html).toBe(
        [
          '<nav class="table-of-contents">',
          '<ul>',
          '<li><a href="#early-sub">Early Sub</a></li>',
          '<li><a href="#main">Main</a>',
          '<ul>',
          '<li><a href="#child">Child</a></li>',
          '</ul>',
          '</li>',
          '</ul>',
          '</nav>',
          '<h3 id="early-sub">Early Sub</h3>',
          '<h2 id="main">Main</h2>',
          '<h3 id="child">Child</h3>',
        ].join('\n')
      );
    });

    test('omits class attribute when className is empty string and handles inverted levels', () => {
      const mdEmptyClass = tinyMarkdown(headings, toc({ className: '' }));
      expect(mdEmptyClass.render('[[toc]]\n\n## Item')).toContain('<nav>\n<ul>');

      const mdInverted = tinyMarkdown(headings, toc({ minLevel: 4, maxLevel: 2 }));
      expect(mdInverted.render('[[toc]]\n\n## Item')).toBe('<h2>Item</h2>');
    });
  });

  describe('composition with headingIds() and other plugins', () => {
    test('reuses headingIds() prefix, custom slugify, and omits anchor symbols from TOC labels', () => {
      const md = tinyMarkdown(
        headings,
        bold,
        inlineCode,
        links,
        toc(), // registered before headingIds to verify priority-based ordering
        headingIds({ prefix: 'doc-', anchor: true })
      );
      const html = md.render('[[toc]]\n\n## **Install** `pkg` [Now](https://example.com)');
      expect(html).toContain('<a href="#doc-install-pkg-now">Install pkg Now</a>');
      expect(html).toContain(
        '<h2 id="doc-install-pkg-now"><strong>Install</strong> <code>pkg</code> <a href="https://example.com">Now</a> <a class="header-anchor" href="#doc-install-pkg-now" aria-hidden="true">#</a></h2>'
      );
      // Anchor symbol must not leak into TOC text
      expect(html).not.toContain('Install pkg Now #');
    });

    test('deduplicates repeated headings in standalone mode and preserves existing IDs', () => {
      const md = tinyMarkdown(
        headings,
        htmlWhitelist({ globalAttributes: ['id'] }),
        toc()
      );
      const html = md.render('[[toc]]\n\n<h2 id="keep">Keep</h2>\n\n## Repeat\n\n## Repeat');
      expect(html).toContain('<a href="#keep">Keep</a>');
      expect(html).toContain('<a href="#repeat">Repeat</a>');
      expect(html).toContain('<a href="#repeat-1">Repeat</a>');
      expect(html).toContain('<h2 id="repeat">Repeat</h2>');
      expect(html).toContain('<h2 id="repeat-1">Repeat</h2>');
    });

    test('composes cleanly with lists, footnotes, and referenceLinks', () => {
      const md = tinyMarkdown(headings, lists, footnotes, referenceLinks, toc());
      const input = [
        '[TOC]',
        '',
        '## First',
        '',
        '- item 1',
        '  - nested',
        '',
        'See [TOC] inline[^1].',
        '',
        '[toc]: https://example.com/toc',
        '[^1]: Footnote text',
      ].join('\n');

      const html = md.render(input);
      expect(html).toContain('<nav class="table-of-contents">\n<ul>\n<li><a href="#first">First</a></li>\n</ul>\n</nav>');
      expect(html).toContain('<li>item 1\n<ul>\n<li>nested</li>\n</ul>\n</li>');
      expect(html).toContain('<a href="https://example.com/toc">TOC</a>');
      expect(html).toContain('<section class="footnotes">');
    });

    test('is strictly opt-in and excluded from basicPreset and standardPreset', () => {
      const basic = tinyMarkdown(basicPreset);
      const standard = tinyMarkdown(standardPreset);
      expect(basic.render('[[toc]]\n\n## Section')).toBe('<p>[[toc]]</p>\n<h2>Section</h2>');
      expect(standard.render('[TOC]\n\n## Section')).toBe('<p>[TOC]</p>\n<h2>Section</h2>');
    });
  });

  describe('XSS & security hardening', () => {
    test('escapes malicious HTML in headings and className', () => {
      const md = tinyMarkdown(
        headings,
        toc({ className: 'toc" onmouseover="alert(1)' })
      );
      const html = md.render('[[toc]]\n\n## <script>alert(1)</script> & <img src=x onerror=alert(2)>');
      expect(html).not.toContain('<script>');
      expect(html).not.toContain('<img');
      expect(html).not.toContain('onmouseover="alert(1)"');
      expect(html).toContain('class="toc&quot; onmouseover=&quot;alert(1)"');
      expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt; &amp; &lt;img src=x onerror=alert(2)&gt;');
    });

    test('strips raw HTML tags injected via htmlUnrestricted from TOC labels', () => {
      const md = tinyMarkdown(headings, htmlUnrestricted, toc());
      const html = md.render('[[toc]]\n\n## Safe <img src=x onerror=alert(1)> Title');
      expect(html).toContain('<li><a href="#safe-title">Safe  Title</a></li>');
    });
  });

  describe('ReDoS & algorithmic DoS safety', () => {
    test('processes 1,000 headings and adversarial bracket/tag runs in linear time (< 150ms)', () => {
      const md = tinyMarkdown(headings, htmlUnrestricted, headingIds(), toc({ minLevel: 1, maxLevel: 6 }));
      const manyHeadings = '[[toc]]\n\n' + Array.from({ length: 1_000 }, (_, i) => `## Section ${i}`).join('\n\n');
      const adversarial = '[[toc]]\n\n' + '['.repeat(10_000) + ']'.repeat(10_000) + '\n\n' + '<h2 '.repeat(5_000);

      const t0 = performance.now();
      const out = md.render(manyHeadings);
      md.render(adversarial);
      const elapsed = performance.now() - t0;

      expect(out).toContain('href="#section-999"');
      expect(elapsed).toBeLessThan(150);
    });
  });
});

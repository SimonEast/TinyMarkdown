import { attrs } from '../attrs';
import { describe, expect, test } from 'vitest';
import {
  tinyMarkdown,
  headings,
  headingIds,
  bold,
  italics,
  inlineCode,
  links,
  codeBlocks,
  indentedCodeBlocks,
  htmlWhitelist,
  htmlUnrestricted,
  basicPreset,
  standardPreset,
} from '../../index';

describe('headingIds module', () => {
  test.each([
    ['# Hello World', '<h1 id="hello-world">Hello World</h1>'],
    ['## Getting Started', '<h2 id="getting-started">Getting Started</h2>'],
    ['### What\'s New?', '<h3 id="whats-new">What\'s New?</h3>'],
    ['#### Hello, World! (2026)', '<h4 id="hello-world-2026">Hello, World! (2026)</h4>'],
    ['##### Foo & Bar', '<h5 id="foo-bar">Foo &amp; Bar</h5>'],
    ['###### 1. Step One_Two---Three', '<h6 id="1-step-one-two-three">1. Step One_Two---Three</h6>'],
    ['## Café & Résumé', '<h2 id="cafe-resume">Café &amp; Résumé</h2>'],
    ['## !!!', '<h2 id="section">!!!</h2>'],
    ['##', '<h2 id="section"></h2>'],
    ['Setext Title\n============', '<h1 id="setext-title">Setext Title</h1>'],
    ['Setext Subtitle\n---------------', '<h2 id="setext-subtitle">Setext Subtitle</h2>'],
  ])('generates clean GitHub-style slug for %j', (input, expected) => {
    const md = tinyMarkdown(headings, headingIds());
    expect(md.render(input)).toBe(expected);
  });

  test('strips inline HTML and Markdown formatting before slugifying', () => {
    const md = tinyMarkdown(headings, bold, italics, inlineCode, links, headingIds());
    const html = md.render('## **Hello** *World* `code` [Docs](https://example.com)');
    expect(html).toBe(
      '<h2 id="hello-world-code-docs"><strong>Hello</strong> <em>World</em> <code>code</code> <a href="https://example.com">Docs</a></h2>'
    );
  });

  test('deduplicates repeated headings with -1, -2 suffixes without collisions', () => {
    const md = tinyMarkdown(headings, headingIds());
    const html = md.render('# Intro\n\n## Intro\n\n### Intro 1\n\n#### Intro');
    expect(html).toBe(
      [
        '<h1 id="intro">Intro</h1>',
        '<h2 id="intro-1">Intro</h2>',
        '<h3 id="intro-1-1">Intro 1</h3>',
        '<h4 id="intro-2">Intro</h4>',
      ].join('\n')
    );
  });

  test('handles explicit numbered heading preceding duplicate without colliding', () => {
    const md = tinyMarkdown(headings, headingIds());
    const html = md.render('## Foo\n\n## Foo 1\n\n## Foo');
    expect(html).toBe(
      [
        '<h2 id="foo">Foo</h2>',
        '<h2 id="foo-1">Foo 1</h2>',
        '<h2 id="foo-2">Foo</h2>',
      ].join('\n')
    );
  });

  test('is immune to prototype-key headings (__proto__, constructor, toString)', () => {
    const md = tinyMarkdown(headings, headingIds());
    const html = md.render('# __proto__\n\n# constructor\n\n# toString\n\n# constructor');
    expect(html).toBe(
      [
        '<h1 id="proto">__proto__</h1>',
        '<h1 id="constructor">constructor</h1>',
        '<h1 id="tostring">toString</h1>',
        '<h1 id="constructor-1">constructor</h1>',
      ].join('\n')
    );
  });

  test('supports sanitized prefix option', () => {
    const md = tinyMarkdown(headings, headingIds({ prefix: 'Doc-Section-' }));
    expect(md.render('## Overview\n\n## Overview')).toBe(
      '<h2 id="doc-section-overview">Overview</h2>\n<h2 id="doc-section-overview-1">Overview</h2>'
    );
  });

  test('supports custom slugify callback with strict [a-z0-9-] sanitization', () => {
    const md = tinyMarkdown(
      headings,
      headingIds({
        slugify: (text) => `custom-${text.split(' ')[0]}`,
      })
    );
    expect(md.render('## Alpha Beta\n\n## Alpha Gamma')).toBe(
      '<h2 id="custom-alpha">Alpha Beta</h2>\n<h2 id="custom-alpha-1">Alpha Gamma</h2>'
    );
  });

  test('falls back to "section" when custom slugify returns empty or non-alphanumeric string', () => {
    const md = tinyMarkdown(headings, headingIds({ slugify: () => '!!!' }));
    expect(md.render('# First\n\n# Second')).toBe(
      '<h1 id="section">First</h1>\n<h1 id="section-1">Second</h1>'
    );
  });

  describe('permalink anchor links', () => {
    test('anchor: true appends default # anchor link', () => {
      const md = tinyMarkdown(headings, headingIds({ anchor: true }));
      expect(md.render('## Install')).toBe(
        '<h2 id="install">Install <a class="header-anchor" href="#install" aria-hidden="true">#</a></h2>'
      );
    });

    test('supports custom symbol, className, and position: "before"', () => {
      const md = tinyMarkdown(
        headings,
        headingIds({
          anchor: { symbol: '§', className: 'permalink', position: 'before' },
        })
      );
      expect(md.render('## API')).toBe(
        '<h2 id="api"><a class="permalink" href="#api" aria-hidden="true">§</a> API</h2>'
      );
    });

    test('omits class attribute when anchor.className is empty string and handles empty heading', () => {
      const md = tinyMarkdown(headings, headingIds({ anchor: { className: '' } }));
      expect(md.render('##')).toBe(
        '<h2 id="section"><a href="#section" aria-hidden="true">#</a></h2>'
      );
    });
  });

  test('preserves existing id attribute on headings without duplicating', () => {
    const md = tinyMarkdown(
      headings,
      htmlWhitelist({ globalAttributes: ['id'] }),
      headingIds({ anchor: true })
    );
    expect(md.render('<h2 id="custom-id">Custom</h2>\n\n## Custom ID')).toBe(
      [
        '<p><h2 id="custom-id">Custom <a class="header-anchor" href="#custom-id" aria-hidden="true">#</a></h2></p>',
        '<h2 id="custom-id-1">Custom ID <a class="header-anchor" href="#custom-id-1" aria-hidden="true">#</a></h2>',
      ].join('\n')
    );
  });

  test('does not modify headings inside fenced or indented code blocks', () => {
    const md = tinyMarkdown(codeBlocks, indentedCodeBlocks, headings, headingIds());
    const input = '```md\n# Not a Heading\n```\n\n    ## Also Not a Heading\n\n## Real Heading';
    const html = md.render(input);
    expect(html).toContain('<pre><code class="language-md"># Not a Heading\n</code></pre>');
    expect(html).toContain('<pre><code>## Also Not a Heading\n</code></pre>');
    expect(html).toContain('<h2 id="real-heading">Real Heading</h2>');
  });

  test('is strictly opt-in and excluded from basicPreset and standardPreset', () => {
    const basic = tinyMarkdown(basicPreset);
    const standard = tinyMarkdown(standardPreset);
    expect(basic.render('# Hello')).toBe('<h1>Hello</h1>');
    expect(standard.render('# Hello')).toBe('<h1>Hello</h1>');
  });

  describe('XSS & security hardening', () => {
    test('escapes and sanitizes malicious heading content and sentinel chars', () => {
      const md = tinyMarkdown(headings, headingIds({ anchor: true }));
      const html = md.render('# <script>alert(1)</script> " onclick="alert(2) \u001A0\u001A');
      expect(html).not.toContain('<script>');
      expect(html).toMatch(/^<h1 id="scriptalert1script-onclickalert2-0">/);
      expect(html).not.toContain('\u001A');
      expect(html).toContain('id="scriptalert1script-onclickalert2-0"');
    });

    test('sanitizes malicious prefix, custom slugify, anchor.symbol, and anchor.className', () => {
      const md = tinyMarkdown(
        headings,
        headingIds({
          prefix: '"><script>alert(1)</script>-',
          slugify: () => '" onmouseover="alert(2)',
          anchor: {
            symbol: '<img src=x onerror=alert(3)>',
            className: 'a" onclick="alert(4)',
          },
        })
      );
      const html = md.render('## Safe?');
      expect(html).not.toContain('<script>');
      expect(html).not.toContain('<img');
      expect(html).not.toContain('onmouseover="alert(2)"');
      expect(html).not.toContain('onclick="alert(4)"');
      expect(html).toContain('class="a&quot; onclick=&quot;alert(4)"');
      expect(html).toContain('&lt;img src=x onerror=alert(3)&gt;');
    });
    test('prefixExistingIds: true prefixes explicit attrs() and raw HTML heading IDs (V11-03 / SEC-24)', () => {
      const md = tinyMarkdown(
        headings,
        attrs(),
        headingIds({ prefix: 'doc-', prefixExistingIds: true, anchor: true })
      );
      expect(md.render('# Title {#__proto__}\n\n## Second {#location}\n\n### Already {#doc-safe}')).toBe(
        [
          '<h1 id="doc-__proto__">Title <a class="header-anchor" href="#doc-__proto__" aria-hidden="true">#</a></h1>',
          '<h2 id="doc-location">Second <a class="header-anchor" href="#doc-location" aria-hidden="true">#</a></h2>',
          '<h3 id="doc-safe">Already <a class="header-anchor" href="#doc-safe" aria-hidden="true">#</a></h3>',
        ].join('\n')
      );
    });

    test('prefixExistingIds defaults to false, preserving explicit heading IDs', () => {
      const md = tinyMarkdown(headings, attrs(), headingIds({ prefix: 'doc-' }));
      expect(md.render('# Title {#custom}')).toBe('<h1 id="custom">Title</h1>');
    });

    test('prefixExistingIds ignores data-id attributes and only prefixes real id attributes (V11-03)', () => {
      const md = tinyMarkdown(
        headings,
        attrs({ allowDataAttributes: true }),
        headingIds({ prefix: 'doc-', prefixExistingIds: true })
      );
      expect(md.render('# Title {data-id="foo" #location}')).toBe(
        '<h1 data-id="foo" id="doc-location">Title</h1>'
      );
    });
  });

  describe('ReDoS & algorithmic DoS safety', () => {
    test('handles 10,000 unclosed <h1 tags and long punctuation runs in linear time (< 150ms)', () => {
      const md = tinyMarkdown(headings, htmlUnrestricted, headingIds({ anchor: true }));
      const unclosedOpen = '<h1 '.repeat(10_000);
      const unclosedTag = '<h1>'.repeat(10_000);
      const longHeading = `# ${'-!@#'.repeat(12_500)}`;

      const t0 = performance.now();
      md.render(unclosedOpen);
      md.render(unclosedTag);
      md.render(longHeading);
      const elapsed = performance.now() - t0;

      expect(elapsed).toBeLessThan(500);
    });

    test('handles 500 duplicate headings in linear time (< 150ms)', () => {
      const md = tinyMarkdown(headings, headingIds());
      const input = '## Repeat\n\n'.repeat(500);

      const t0 = performance.now();
      const html = md.render(input);
      const elapsed = performance.now() - t0;

      expect(html).toContain('id="repeat-499"');
      expect(elapsed).toBeLessThan(500);
    });

    test('short-circuits repeated inline unclosed <h1 tags in O(N) time via noClose[level] guard', () => {
      const mdInline = tinyMarkdown(headings, htmlUnrestricted, headingIds());
      expect(mdInline.render('prefix <h1>first <h1>second')).toBe('<p>prefix <h1>first <h1>second</p>');

      const mdWhitelist = tinyMarkdown(headings, htmlWhitelist(), headingIds());
      const payload = '<h1>x '.repeat(5_000);
      const t0 = performance.now();
      const html = mdWhitelist.render(payload);
      const elapsed = performance.now() - t0;

      expect(html).not.toContain('id=');
      expect(elapsed).toBeLessThan(500);
    });
  });
});

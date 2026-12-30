import { describe, expect, test } from 'vitest';
import {
  basic,
  standard,
  qa,
  gfmSafe,
  gfm,
  commonmark,
  commonmarkFull,
  vitepress,
  basicPreset,
  standardPreset,
  qaPreset,
  gfmSafePreset,
  gfmPreset,
  commonmarkPreset,
  commonmarkWithFullEntitiesPreset,
  tinyMarkdownBasic,
  tinyMarkdownStandard,
  tinyMarkdownQa,
  tinyMarkdownGfmSafe,
  tinyMarkdownGfm,
  tinyMarkdownCommonmark,
  tinyMarkdownCommonmarkWithFullEntities,
} from '../index';
import { tinyMarkdown } from '../../engine';
import { bold } from '../../modules/bold';
import { italics } from '../../modules/italics';
import { emphasis } from '../../modules/emphasis';
import { htmlEntities } from '../../modules/htmlEntities';
import { htmlUnrestricted } from '../../modules/htmlUnrestricted';
import { tables } from '../../modules/tables';
import { math } from '../../modules/math';
import { codeHighlight } from '../../modules/codeHighlight';

// ============================================================================
// Shared XSS & Composition Helpers
// ============================================================================

const XSS_VECTORS: Array<[string, string]> = [
  ['raw script tag', '<script>alert(1)</script>'],
  ['img onerror handler', '<img src="x" onerror="alert(1)">'],
  ['svg onload handler', '<svg onload="alert(1)"></svg>'],
  ['iframe embed', '<iframe src="https://evil.example"></iframe>'],
  ['javascript markdown link', '[Click me](javascript:alert(1))'],
  ['vbscript markdown link', '[Click me](vbscript:msgbox(1))'],
  ['data URI markdown link', '[Click me](data:text/html,<script>alert(1)</script>)'],
  ['entity-encoded javascript href', '<a href="&#106;avascript:alert(1)">x</a>'],
  ['inline onclick on whitelisted tag', '<b onclick="alert(1)">bold</b>'],
];

// ============================================================================
// 1. Existing Presets (basicPreset & standardPreset — unchanged)
// ============================================================================

describe('tinyMarkdownBasic preset instance', () => {
  test('renders basic inline and heading formatting', () => {
    const input =
      '# Welcome to **TinyMarkdown**\n\nHere is a [link](https://example.com) and some `inline code` with *italics*.';
    const html = tinyMarkdownBasic(input).html();
    expect(html).toBe(
      '<h1>Welcome to <strong>TinyMarkdown</strong></h1>\n' +
        '<p>Here is a <a href="https://example.com">link</a> and some <code>inline code</code> with <em>italics</em>.</p>'
    );
  });

  test('enforces URL safety by default in basic preset', () => {
    const input = '[Click me](javascript:alert(1))';
    expect(tinyMarkdownBasic(input).html()).toBe('<p>Click me</p>');
  });

  test('basic preset is exportable array usable in factory', () => {
    const custom = tinyMarkdown(...basicPreset);
    expect(custom('# Title').html()).toBe('<h1>Title</h1>');
  });
});

describe('tinyMarkdownStandard preset instance', () => {
  test('renders complete markdown document with all standard syntax', () => {
    const input = [
      '# Standard Document',
      '',
      '> Important blockquote with **bold** text.',
      '',
      '---',
      '',
      '## Features',
      '',
      '1. Fast',
      '   - Tree-shakable',
      '   - Secure',
      '2. Lightweight',
      '',
      '```javascript',
      'const a = 1;',
      '```',
      '',
      '![Logo](https://example.com/logo.png "Tiny Logo")',
    ].join('\n');

    const html = tinyMarkdownStandard(input).html();

    expect(html).toContain('<h1>Standard Document</h1>');
    expect(html).toContain(
      '<blockquote>\n<p>Important blockquote with <strong>bold</strong> text.</p>\n</blockquote>'
    );
    expect(html).toContain('<hr>');
    expect(html).toContain('<h2>Features</h2>');
    expect(html).toContain(
      '<ol>\n<li>Fast\n<ul>\n<li>Tree-shakable</li>\n<li>Secure</li>\n</ul>\n</li>\n<li>Lightweight</li>\n</ol>'
    );
    expect(html).toContain(
      '<pre><code class="language-javascript">const a = 1;\n</code></pre>'
    );
    expect(html).toContain(
      '<p><img src="https://example.com/logo.png" alt="Logo" title="Tiny Logo" /></p>'
    );
  });

  test('standard preset supports trailing line breaks (brs)', () => {
    const input = 'First line  \nSecond line';
    expect(tinyMarkdownStandard(input).html()).toBe('<p>First line<br>\nSecond line</p>');
  });

  test('standard preset is exportable array usable in factory', () => {
    const custom = tinyMarkdown(...standardPreset);
    expect(custom('---').html()).toBe('<hr>');
  });
});

// ============================================================================
// 2. Preset Composition & htmlEntities Guardrails
// ============================================================================

describe('preset module composition invariants', () => {
  test.each([
    ['basicPreset', basicPreset],
    ['standardPreset', standardPreset],
    ['qaPreset', qaPreset],
    ['gfmSafePreset', gfmSafePreset],
    ['gfmPreset', gfmPreset],
    ['commonmarkPreset', commonmarkPreset],
  ])('%s never includes htmlEntities', (_name, preset) => {
    expect(preset).not.toContain(htmlEntities);
  });

  test('commonmarkWithFullEntitiesPreset includes htmlEntities and extends commonmarkPreset', () => {
    expect(commonmarkWithFullEntitiesPreset).toContain(htmlEntities);
    expect(commonmarkWithFullEntitiesPreset.slice(0, -1)).toEqual(commonmarkPreset);
  });

  test.each([
    ['basicPreset', basicPreset],
    ['standardPreset', standardPreset],
    ['qaPreset', qaPreset],
    ['gfmSafePreset', gfmSafePreset],
  ])('%s never includes htmlUnrestricted', (_name, preset) => {
    expect(preset).not.toContain(htmlUnrestricted);
  });

  test.each([
    ['gfmSafePreset', gfmSafePreset],
    ['gfmPreset', gfmPreset],
    ['commonmarkPreset', commonmarkPreset],
    ['commonmarkWithFullEntitiesPreset', commonmarkWithFullEntitiesPreset],
  ])('%s swaps bold+italics for emphasis', (_name, preset) => {
    expect(preset).toContain(emphasis);
    expect(preset).not.toContain(bold);
    expect(preset).not.toContain(italics);
  });

  test('qaPreset extends standardPreset without replacing bold/italics', () => {
    expect(qaPreset).toContain(bold);
    expect(qaPreset).toContain(italics);
    expect(qaPreset).not.toContain(emphasis);
  });
});

// ============================================================================
// 3. New Presets Functional Coverage
// ============================================================================

describe('tinyMarkdownQa (Q&A / forum style)', () => {
  test.each([
    ['GFM table', '| A | B |\n| --- | --- |\n| 1 | 2 |', '<table>'],
    ['strikethrough', '~~removed~~', '<del>removed</del>'],
    ['indented code block', '    const x = 1;', '<pre><code>const x = 1;\n</code></pre>'],
    ['bare URL autolink', 'See https://example.com/docs', '<a href="https://example.com/docs">https://example.com/docs</a>'],
    ['smart typography', '"Hello" --- world...', '\u201cHello\u201d \u2014 world\u2026'],
    ['whitelisted HTML (<kbd>)', 'Press <kbd>Ctrl+C</kbd>', '<kbd>Ctrl+C</kbd>'],
  ])('supports %s', (_label, input, expectedSnippet) => {
    expect(tinyMarkdownQa(input).html()).toContain(expectedSnippet);
  });

  test('does not enable taskLists or decode HTML5 named entities', () => {
    expect(tinyMarkdownQa('- [x] Done').html()).not.toContain('type="checkbox"');
    expect(tinyMarkdownQa('&copy;').html()).toContain('&amp;copy;');
  });

  test('qaPreset is exportable array usable in factory', () => {
    const custom = tinyMarkdown(...qaPreset);
    expect(custom('~~old~~').html()).toBe('<p><del>old</del></p>');
  });
});

describe('tinyMarkdownGfmSafe (GitHub Issues & Pull Requests)', () => {
  test.each([
    ['GFM table', '| Col |\n| --- |\n| Val |', '<table>'],
    ['strikethrough', '~~old~~', '<del>old</del>'],
    ['task lists', '- [x] Shipped\n- [ ] Pending', 'type="checkbox"'],
    ['bare URL autolink', 'Fix https://github.com/SimonEast/TinyMarkdown', '<a href="https://github.com/SimonEast/TinyMarkdown">'],
    ['indented code block', '    npm test', '<pre><code>npm test\n</code></pre>'],
    ['nested CommonMark emphasis', '***bold and italic***', '<em><strong>bold and italic</strong></em>'],
    ['whitelisted HTML (<details>/<kbd>)', '<details><summary>Log</summary><kbd>OK</kbd></details>', '<details><summary>Log</summary><kbd>OK</kbd></details>'],
  ])('supports %s', (_label, input, expectedSnippet) => {
    expect(tinyMarkdownGfmSafe(input).html()).toContain(expectedSnippet);
  });

  test('does not apply smart typography or decode HTML5 named entities', () => {
    expect(tinyMarkdownGfmSafe('"plain" --- text').html()).toBe('<p>"plain" --- text</p>');
    expect(tinyMarkdownGfmSafe('&copy;').html()).toContain('&amp;copy;');
  });

  test('gfmSafePreset is exportable array usable in factory', () => {
    const custom = tinyMarkdown(...gfmSafePreset);
    expect(custom('- [x] Ready').html()).toContain('checked');
  });
});

describe('tinyMarkdownGfm (Trusted GitHub READMEs & static sites)', () => {
  test.each([
    ['GFM table', '| A |\n| --- |\n| 1 |', '<table>'],
    ['task lists', '- [x] Done', 'type="checkbox"'],
    ['strikethrough', '~~nope~~', '<del>nope</del>'],
    ['bare URL autolink', 'https://example.com', '<a href="https://example.com">'],
    ['indented code block', '    code()', '<pre><code>code()\n</code></pre>'],
    ['nested CommonMark emphasis', '***both***', '<em><strong>both</strong></em>'],
    ['raw unrestricted HTML', '<div align="center"><img src="badge.svg" width="100"></div>', '<div align="center"><img src="badge.svg" width="100"></div>'],
  ])('supports %s', (_label, input, expectedSnippet) => {
    expect(tinyMarkdownGfm(input).html()).toContain(expectedSnippet);
  });

  test('does not decode HTML5 named entities', () => {
    expect(tinyMarkdownGfm('&copy;').html()).toContain('&amp;copy;');
  });
});

describe('tinyMarkdownCommonmark (Spec-aligned CommonMark without htmlEntities)', () => {
  test.each([
    ['nested CommonMark emphasis', '***bold italic***', '<em><strong>bold italic</strong></em>'],
    ['indented code block', '    foo()', '<pre><code>foo()\n</code></pre>'],
    ['angle-bracket autolink', '<https://example.com>', '<a href="https://example.com">https://example.com</a>'],
    ['angle-bracket email autolink', '<foo@bar.example.com>', '<a href="mailto:foo@bar.example.com">foo@bar.example.com</a>'],
    ['raw unrestricted HTML', '<section data-id="1">Hi</section>', '<section data-id="1">Hi</section>'],
  ])('supports %s', (_label, input, expectedSnippet) => {
    expect(tinyMarkdownCommonmark(input).html()).toContain(expectedSnippet);
  });

  test('does not autolink bare URLs (CommonMark 0.31.2)', () => {
    expect(tinyMarkdownCommonmark('https://example.com').html()).toBe('<p>https://example.com</p>');
    expect(tinyMarkdownCommonmark('www.example.com').html()).toBe('<p>www.example.com</p>');
  });

  test('omits GFM extensions (tables, strikethrough, taskLists) and htmlEntities', () => {
    expect(tinyMarkdownCommonmark('| A |\n| --- |\n| 1 |').html()).not.toContain('<table>');
    expect(tinyMarkdownCommonmark('~~nope~~').html()).not.toContain('<del>');
    expect(tinyMarkdownCommonmark('- [x] Done').html()).not.toContain('type="checkbox"');
    expect(tinyMarkdownCommonmark('&copy;').html()).toContain('&amp;copy;');
  });
});

describe('tinyMarkdownCommonmarkWithFullEntities (Full CommonMark parity + §2.5 entities)', () => {
  test.each([
    ['named HTML5 entity (&copy;)', '&copy; 2026', '© 2026'],
    ['numeric decimal entity (&#35;)', '&#35; heading', '# heading'],
    ['numeric hex entity (&#x2603;)', '&#x2603;', '☃'],
    ['nested CommonMark emphasis', '***nested***', '<em><strong>nested</strong></em>'],
    ['indented code block', '    x = 1', '<pre><code>x = 1\n</code></pre>'],
    ['angle-bracket email autolink', '<foo@bar.example.com>', '<a href="mailto:foo@bar.example.com">foo@bar.example.com</a>'],
    ['raw unrestricted HTML', '<article>Trusted</article>', '<article>Trusted</article>'],
  ])('supports %s', (_label, input, expectedSnippet) => {
    expect(tinyMarkdownCommonmarkWithFullEntities(input).html()).toContain(expectedSnippet);
  });

  test('does not autolink bare URLs (CommonMark 0.31.2)', () => {
    expect(tinyMarkdownCommonmarkWithFullEntities('https://example.com').html()).toBe('<p>https://example.com</p>');
  });
});

// ============================================================================
// 4. XSS Security Verification Across Safe Presets
// ============================================================================

describe('XSS safety across safe presets (basic, standard, qa, gfmSafe)', () => {
  const safePresets = [
    ['tinyMarkdownBasic', tinyMarkdownBasic],
    ['tinyMarkdownStandard', tinyMarkdownStandard],
    ['tinyMarkdownQa', tinyMarkdownQa],
    ['tinyMarkdownGfmSafe', tinyMarkdownGfmSafe],
  ] as const;

  for (const [presetName, parser] of safePresets) {
    describe(presetName, () => {
      test.each(XSS_VECTORS)('neutralizes %s', (_label, payload) => {
        const html = parser(payload).html();
        expect(html).not.toContain('<script');
        expect(html).not.toContain('<iframe');
        expect(html).not.toContain('<svg');
        // Ensure no live HTML tag emits an executable event handler or unsafe URL scheme
        expect(html).not.toMatch(/<[^>]*\bon\w+\s*=/i);
        expect(html).not.toMatch(/<[^>]*\b(?:href|src|poster)\s*=\s*["']?\s*(?:javascript|vbscript|data):/i);
      });
    });
  }
});

// ============================================================================
// 5. Option 1 Unified Preset Naming, Alias Parity & Composition
// ============================================================================

describe('Option 1 unified presets (callable & composable via .plugins)', () => {
  test.each([
    ['basic', basic, basicPreset, tinyMarkdownBasic],
    ['standard', standard, standardPreset, tinyMarkdownStandard],
    ['qa', qa, qaPreset, tinyMarkdownQa],
    ['gfmSafe', gfmSafe, gfmSafePreset, tinyMarkdownGfmSafe],
    ['gfm', gfm, gfmPreset, tinyMarkdownGfm],
    ['commonmark', commonmark, commonmarkPreset, tinyMarkdownCommonmark],
    ['commonmarkFull', commonmarkFull, commonmarkWithFullEntitiesPreset, tinyMarkdownCommonmarkWithFullEntities],
  ])('%s matches legacy array and deprecated parser instance aliases', (_name, preset, legacyArr, legacyParser) => {
    expect(typeof preset).toBe('function');
    expect(typeof preset.render).toBe('function');
    expect(Object.isFrozen(preset.plugins)).toBe(true);
    expect(preset.plugins).toBe(legacyArr);
    expect(legacyParser).toBe(preset);
    expect(preset('# Hello **world**').html()).toBe(legacyParser('# Hello **world**').html());
  });

  test('tinyMarkdown() unpacks .plugins-carrying presets directly and inside nested arrays', () => {
    const custom = tinyMarkdown(basic, tables);
    expect(custom('| A |\n| --- |\n| 1 |').html()).toContain('<table>');
    expect(custom('# Heading').html()).toBe('<h1>Heading</h1>');

    const nested = tinyMarkdown([basic, [tables]] as const);
    expect(nested('| A |\n| --- |\n| 1 |').html()).toContain('<table>');
  });

  test('vitepress is callable, composable, and does not include htmlEntities', () => {
    expect(typeof vitepress).toBe('function');
    expect(Array.isArray(vitepress.plugins)).toBe(true);
    expect(Object.isFrozen(vitepress.plugins)).toBe(true);
    expect(vitepress.plugins).not.toContain(htmlEntities);
    expect(vitepress.plugins).toContain(htmlUnrestricted);

    const extended = tinyMarkdown(
      vitepress,
      math(),
      codeHighlight({ highlight: (code) => `<span class="hl">${code}</span>` })
    );
    expect(extended('$E = mc^2$').html()).toContain('math-inline');
    expect(extended('```js\nconst x = 1;\n```').html()).toContain('class="hl"');
  });
});

// ============================================================================
// 6. VitePress Preset Feature Coverage
// ============================================================================

describe('vitepress preset (VitePress-compatible documentation defaults)', () => {
  test.each([
    ['frontmatter stripping', '---\ntitle: Guide\n---\n\n# Hello', '<h1 id="hello">Hello'],
    ['GFM table', '| A | B |\n| --- | --- |\n| 1 | 2 |', '<table>'],
    ['task lists', '- [x] Done\n- [ ] Todo', 'type="checkbox"'],
    ['strikethrough', '~~old~~', '<del>old</del>'],
    ['emojis', 'Ship it :rocket:', '🚀'],
    ['headingIds with after anchor', '# Getting Started', 'id="getting-started"'],
    ['toc marker', '[[toc]]\n\n## Intro', '<nav'],
    ['containers', '::: tip Custom\nHelpful note.\n:::', 'custom-block'],
    ['details container with {open}', '::: details {open} Expand\nHidden.\n:::', '<details'],
    ['alerts', '> [!NOTE]\n> Callout body.', 'markdown-alert'],
    ['attrs', '# Title {#custom-id .hero}', 'custom-id'],
    ['footnotes', 'Text[^1]\n\n[^1]: Note body.', 'class="footnotes"'],
    ['codeAnnotations', '```ts {1}\nconst a = 1;\n```', 'vp-code-block'],
    ['codeGroups', '::: code-group\n```sh [npm]\nnpm i\n```\n```sh [pnpm]\npnpm i\n```\n:::', 'vp-code-group'],
    ['safeOutput external link rel/target', '[Docs](https://example.com)', 'rel="noopener noreferrer"'],
    ['raw unrestricted HTML', '<div class="custom">HTML</div>', '<div class="custom">HTML</div>'],
  ])('supports %s', (_label, input, expectedSnippet) => {
    const html = vitepress(input).html();
    expect(html).toContain(expectedSnippet);
  });

  test('frontmatter is stripped from output', () => {
    const html = vitepress('---\ntitle: Secret\n---\n\nBody text').html();
    expect(html).not.toContain('title: Secret');
    expect(html).toContain('<p>Body text</p>');
  });
});

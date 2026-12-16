import { describe, expect, test } from 'vitest';
import {
  basicPreset,
  standardPreset,
  tinyMarkdownBasic,
  tinyMarkdownStandard,
} from '../index';
import { tinyMarkdown } from '../../engine';

describe('tinyMarkdownBasic preset instance', () => {
  test('renders basic inline and heading formatting', () => {
    const input = '# Welcome to **TinyMarkdown**\n\nHere is a [link](https://example.com) and some `inline code` with *italics*.';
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
    expect(html).toContain('<blockquote>\n<p>Important blockquote with <strong>bold</strong> text.</p>\n</blockquote>');
    expect(html).toContain('<hr>');
    expect(html).toContain('<h2>Features</h2>');
    expect(html).toContain('<ol>\n<li>Fast\n<ul>\n<li>Tree-shakable</li>\n<li>Secure</li>\n</ul>\n</li>\n<li>Lightweight</li>\n</ol>');
    expect(html).toContain('<pre><code class="language-javascript">const a = 1;\n</code></pre>');
    expect(html).toContain('<p><img src="https://example.com/logo.png" alt="Logo" title="Tiny Logo" /></p>');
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

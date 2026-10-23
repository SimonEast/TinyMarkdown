import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { htmlUnrestricted } from '../htmlUnrestricted';
import { bold } from '../bold';
import { headings } from '../headings';

describe('htmlUnrestricted plugin', () => {
  const md = tinyMarkdown(htmlUnrestricted);

  test('permits arbitrary standard HTML tags', () => {
    const input = '<div class="container"><span id="txt">Hello World</span></div>';
    expect(md(input).html()).toBe(
      '<p><div class="container"><span id="txt">Hello World</span></div></p>'
    );
  });

  test('permits raw script and iframe tags verbatim', () => {
    const input = '<script>console.log("unrestricted");</script><iframe src="https://example.com"></iframe>';
    expect(md(input).html()).toBe(
      '<p><script>console.log("unrestricted");</script><iframe src="https://example.com"></iframe></p>'
    );
  });

  test('preserves inline style attributes and event handlers', () => {
    const input = '<button onclick="handleClick(event)" style="color: red; font-size: 14px;">Submit</button>';
    expect(md(input).html()).toBe(
      '<p><button onclick="handleClick(event)" style="color: red; font-size: 14px;">Submit</button></p>'
    );
  });

  test('preserves self-closing and void HTML tags', () => {
    const input = '<img src="avatar.png" alt="Avatar" /><hr><br>';
    expect(md(input).html()).toBe(
      '<p><img src="avatar.png" alt="Avatar" /><hr><br></p>'
    );
  });

  test('preserves HTML comments verbatim', () => {
    const input = 'Before <!-- This is an HTML comment --> After';
    expect(md(input).html()).toBe(
      '<p>Before <!-- This is an HTML comment --> After</p>'
    );
  });

  test('preserves custom Web Component elements', () => {
    const input = '<user-card user-id="123" theme="dark"></user-card>';
    expect(md(input).html()).toBe(
      '<p><user-card user-id="123" theme="dark"></user-card></p>'
    );
  });
});

describe('htmlUnrestricted integration with markdown formatting', () => {
  const md = tinyMarkdown(htmlUnrestricted, headings, bold);

  test('formats markdown syntax inside and alongside raw HTML tags', () => {
    const input = [
      '# Document Title',
      '',
      '<div class="callout">**Bold emphasis** inside raw div.</div>',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<h1>Document Title</h1>\n' +
      '<p><div class="callout"><strong>Bold emphasis</strong> inside raw div.</div></p>'
    );
  });
});

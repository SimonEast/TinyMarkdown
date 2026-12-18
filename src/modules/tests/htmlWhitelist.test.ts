import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { htmlWhitelist } from '../htmlWhitelist';
import { bold } from '../bold';

describe('htmlWhitelist plugin - defaults', () => {
  const md = tinyMarkdown(htmlWhitelist());

  test.each([
    ['<kbd>Ctrl</kbd>', '<p><kbd>Ctrl</kbd></p>'],
    ['<b>Bold</b> and <i>Italic</i>', '<p><b>Bold</b> and <i>Italic</i></p>'],
    ['<mark title="highlight">Marked</mark>', '<p><mark title="highlight">Marked</mark></p>'],
    ['<sub>sub</sub> and <sup>sup</sup>', '<p><sub>sub</sub> and <sup>sup</sup></p>'],
    ['<del>deleted</del> and <ins>inserted</ins>', '<p><del>deleted</del> and <ins>inserted</ins></p>'],
    [
      '<details open><summary>Summary</summary>Details text</details>',
      '<p><details open><summary>Summary</summary>Details text</details></p>',
    ],
    ['<a href="https://example.com" target="_blank" title="Site">Link</a>', '<p><a href="https://example.com" target="_blank" title="Site" rel="noopener">Link</a></p>'],
    ['<img src="https://example.com/img.png" alt="Photo" width="100" height="50" />', '<p><img src="https://example.com/img.png" alt="Photo" width="100" height="50" /></p>'],
    ['<div dir="ltr" lang="en" title="Main"><span>Text</span></div>', '<p><div dir="ltr" lang="en" title="Main"><span>Text</span></div></p>'],
    ['<h1>Title</h1><p>Body</p><hr>', '<p><h1>Title</h1><p>Body</p><hr></p>'],
    ['<video src="https://example.com/video.mp4" controls><source src="https://example.com/video.mp4" type="video/mp4" /></video>', '<p><video src="https://example.com/video.mp4" controls><source src="https://example.com/video.mp4" type="video/mp4" /></video></p>'],
  ])('permits whitelisted semantic tags: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  test.each([
    ['<script>alert(1)</script>', '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>'],
    ['<iframe src="evil.com"></iframe>', '<p>&lt;iframe src="evil.com"&gt;&lt;/iframe&gt;</p>'],
    ['<style>body{color:red}</style>', '<p>&lt;style&gt;body{color:red}&lt;/style&gt;</p>'],
    ['<object data="evil.swf"></object>', '<p>&lt;object data="evil.swf"&gt;&lt;/object&gt;</p>'],
    ['<embed src="evil.swf">', '<p>&lt;embed src="evil.swf"&gt;</p>'],
  ])('neutralizes disallowed HTML tags: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  test.each([
    ['<kbd onclick="alert(1)">Key</kbd>', '<p><kbd>Key</kbd></p>'],
    ['<b style="color:red">Bold</b>', '<p><b>Bold</b></p>'],
    ['<mark onmouseover="alert(1)" class="badge" id="m1" title="ok">Text</mark>', '<p><mark title="ok">Text</mark></p>'],
    ['<div href="https://example.com">No href on div</div>', '<p><div>No href on div</div></p>'],
    ['<span open>No open on span</span>', '<p><span>No open on span</span></p>'],
    ['<p src="https://example.com/img.png">No src on p</p>', '<p><p>No src on p</p></p>'],
    ['<a href="javascript:alert(1)">Evil JS Link</a>', '<p><a>Evil JS Link</a></p>'],
    ['<a href="data:text/html,<script>alert(1)</script>">Evil Data Link</a>', '<p><a>Evil Data Link</a></p>'],
    ['<img src="javascript:alert(1)" alt="Evil Pic">', '<p><img alt="Evil Pic"></p>'],
  ])('strips disallowed attributes and event handlers: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  test.each([
    [
      'preserves safe rel attribute without target="_blank"',
      '<a href="https://example.com" rel="nofollow">Link</a>',
      '<p><a href="https://example.com" rel="nofollow">Link</a></p>',
    ],
    [
      'ignores valueless boolean rel attribute',
      '<a href="https://example.com" rel>Link</a>',
      '<p><a href="https://example.com">Link</a></p>',
    ],
    [
      'strips rel="opener" without emitting empty rel="" (RT-07)',
      '<a href="https://example.com" rel="opener">Link</a>',
      '<p><a href="https://example.com">Link</a></p>',
    ],
    [
      'deduplicates pre-existing noopener on target="_blank"',
      '<a href="https://example.com" target="_blank" rel="noopener">Link</a>',
      '<p><a href="https://example.com" target="_blank" rel="noopener">Link</a></p>',
    ],
    [
      'deduplicates pre-existing noreferrer on target="_blank"',
      '<a href="https://example.com" target="_blank" rel="noreferrer">Link</a>',
      '<p><a href="https://example.com" target="_blank" rel="noreferrer noopener">Link</a></p>',
    ],
    [
      'strips opener while preserving safe tokens and enforcing noopener on target="_blank"',
      '<a href="https://example.com" target="_blank" rel="opener nofollow">Link</a>',
      '<p><a href="https://example.com" target="_blank" rel="nofollow noopener">Link</a></p>',
    ],
  ])('handles anchor rel hardening (%s)', (_desc, input, expected) => {
    expect(md(input).html()).toBe(expected);
  });
});

describe('htmlWhitelist plugin - custom options', () => {
  test('respects custom tags and attributes allowlist', () => {
    const md = tinyMarkdown(
      htmlWhitelist({
        tags: ['span', 'div'],
        attributes: ['id', 'class'],
      })
    );

    expect(md('<span id="s1" class="custom">Span</span>').html()).toBe(
      '<p><span id="s1" class="custom">Span</span></p>'
    );

    // Tags not in custom list are neutralized
    expect(md('<b>Not in custom tags</b>').html()).toBe(
      '<p>&lt;b&gt;Not in custom tags&lt;/b&gt;</p>'
    );
  });

  test('validates safe URL schemes on custom href/src attributes', () => {
    const md = tinyMarkdown(
      htmlWhitelist({
        tags: ['a'],
        attributes: ['href', 'title'],
      })
    );

    // Safe URL
    expect(md('<a href="https://example.com" title="Example">Link</a>').html()).toBe(
      '<p><a href="https://example.com" title="Example">Link</a></p>'
    );

    // Dangerous javascript: URL is stripped
    expect(md('<a href="javascript:alert(1)">Click</a>').html()).toBe(
      '<p><a>Click</a></p>'
    );
  });

  test('supports custom tagAttributes and globalAttributes options', () => {
    const md = tinyMarkdown(
      htmlWhitelist({
        tags: ['button', 'dialog'],
        globalAttributes: ['id'],
        tagAttributes: {
          button: ['type', 'disabled'],
          dialog: ['open'],
        },
      })
    );

    // Allowed global and tag-specific attributes
    expect(md('<button id="b1" type="submit" disabled>Submit</button>').html()).toBe(
      '<p><button id="b1" type="submit" disabled>Submit</button></p>'
    );
    expect(md('<dialog id="d1" open>Hello</dialog>').html()).toBe(
      '<p><dialog id="d1" open>Hello</dialog></p>'
    );

    // Attribute not in tagAttributes for button is stripped
    expect(md('<button open>Button</button>').html()).toBe(
      '<p><button>Button</button></p>'
    );
  });
  test.each([
    [
      'allowOpener: true preserves rel="opener" and skips automatic noopener',
      { allowOpener: true },
      '<a href="https://example.com" target="_blank" rel="opener">Link</a>',
      '<p><a href="https://example.com" target="_blank" rel="opener">Link</a></p>',
    ],
    [
      'noreferrer: true adds noreferrer alongside noopener on target="_blank"',
      { noreferrer: true },
      '<a href="https://example.com" target="_blank">Link</a>',
      '<p><a href="https://example.com" target="_blank" rel="noopener noreferrer">Link</a></p>',
    ],
    [
      'nofollow: true adds nofollow to external http(s) links only',
      { nofollow: true },
      '<a href="https://example.com">Ext</a> <a href="/docs">Int</a>',
      '<p><a href="https://example.com" rel="nofollow">Ext</a> <a href="/docs">Int</a></p>',
    ],
    [
      'noreferrer + nofollow combined on target="_blank"',
      { noreferrer: true, nofollow: true },
      '<a href="https://example.com" target="_blank">Link</a>',
      '<p><a href="https://example.com" target="_blank" rel="noopener noreferrer nofollow">Link</a></p>',
    ],
  ])('supports opt-in link rel policy (%s)', (_desc, opts, input, expected) => {
    const customMd = tinyMarkdown(htmlWhitelist(opts));
    expect(customMd(input).html()).toBe(expected);
  });
});

describe('htmlWhitelist integration with markdown formatting', () => {
  const md = tinyMarkdown(htmlWhitelist(), bold);

  test('combines whitelisted tags with markdown bold', () => {
    expect(md('<kbd>**Ctrl**</kbd>').html()).toBe(
      '<p><kbd><strong>Ctrl</strong></kbd></p>'
    );
  });
});

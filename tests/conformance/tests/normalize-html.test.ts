import { describe, expect, test } from 'vitest';
import { normalizeHtml } from '../normalize-html.mjs';

describe('normalizeHtml (conformance harness)', () => {
  test.each([
    ['Normalizes XHTML <br /> to <br>', '<p>Hi<br />\nthere</p>\n', '<p>Hi<br>\nthere</p>'],
    ['Normalizes XHTML <hr /> to <hr>', '<hr />\n', '<hr>'],
    ['Collapses inter-block whitespace', '<ul>\n<li>a</li>\n</ul>\n', '<ul><li>a</li></ul>'],
    ['Preserves internal <pre> whitespace', '<pre><code>  a\n\n  b\n</code></pre>\n', '<pre><code>  a\n\n  b\n</code></pre>'],
    ['Normalizes &quot; to " in paragraph text nodes', '<p>a*&quot;foo&quot;*</p>', '<p>a*"foo"*</p>'],
    ['Normalizes &quot; to " inside <pre><code> text nodes', '<pre><code>[foo]: /url &quot;title&quot;\n</code></pre>', '<pre><code>[foo]: /url "title"\n</code></pre>'],
    ['Preserves &quot; strictly inside HTML tag attributes', '<p><a href="https://example.com" title="a &quot;quoted&quot; title">link</a></p>', '<p><a href="https://example.com" title="a &quot;quoted&quot; title">link</a></p>'],
    ['Normalizes text &quot; while preserving attribute &quot; on the same line', '<p>&quot;before&quot; <img src="x.png" alt="&quot;alt&quot;" /> &quot;after&quot;</p>', '<p>"before" <img src="x.png" alt="&quot;alt&quot;" /> "after"</p>'],
  ])('%s', (_label, input, expected) => {
    expect(normalizeHtml(input)).toBe(expected);
  });
});

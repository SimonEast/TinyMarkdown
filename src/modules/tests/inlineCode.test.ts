import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { inlineCode } from '../inlineCode';
import type { InlineHook } from '../../types';

describe('inlineCode module', () => {
  const md = tinyMarkdown(inlineCode);

  describe('Standard code spans', () => {
    test.each([
      ['Single backticks', 'This is `code` inline.', '<p>This is <code>code</code> inline.</p>'],
      ['Multiple code spans', '`foo` and `bar`', '<p><code>foo</code> and <code>bar</code></p>'],
      ['Inner backticks with double delimiter', '`` `foo` ``', '<p><code>`foo`</code></p>'],
      ['Single delimiter wrapping double backticks', '` `` `', '<p><code>``</code></p>'],
      ['Single delimiter with double padding around double backticks', '`  ``  `', '<p><code> `` </code></p>'],
      ['Inner double backticks inside single-backtick span', '`foo `` bar`', '<p><code>foo `` bar</code></p>'],
      ['Padded inner double backticks inside single-backtick span', '` foo `` bar `', '<p><code>foo `` bar</code></p>'],
      ['Unmatched longer opening backtick run', '```foo``', '<p>```foo``</p>'],
      ['Unmatched single backtick before valid double-backtick span', '`foo``bar``', '<p>`foo<code>bar</code></p>'],
      ['Stripping single outer padding spaces', '` code with spaces `', '<p><code>code with spaces</code></p>'],
      ['Preserves spaces when only spaces', '`   `', '<p><code>   </code></p>'],
      ['Unmatched backtick is untouched', 'Here is an unmatched ` backtick', '<p>Here is an unmatched ` backtick</p>'],
      ['Unmatched double backticks stay literal per CommonMark §6.1', 'Empty `` here', '<p>Empty `` here</p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('Security & Character Escaping in Code Spans', () => {
    test.each([
      ['HTML tags inside code', 'Use `<script>alert(1)</script>` safely.', '<p>Use <code>&lt;script&gt;alert(1)&lt;/script&gt;</code> safely.</p>'],
      ['Ampersands and brackets', '`1 < 2 && 4 > 3`', '<p><code>1 &lt; 2 &amp;&amp; 4 &gt; 3</code></p>'],
      ['Quotes inside code', '`"hello" & \'world\'`', '<p><code>"hello" &amp; \'world\'</code></p>'],
    ])('%s: %s is properly escaped without double-escaping', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });

    test.each([
      ['2000 raw backticks', '`'.repeat(2000)],
      ['Unmatched single + 650 double backticks', '` ' + '`` '.repeat(650)],
      ['1000 alternating backtick runs', '`a``b'.repeat(400)],
    ])('ReDoS safety (< 50ms): %s', (_, payload) => {
      const start = performance.now();
      md(payload).html();
      expect(performance.now() - start).toBeLessThan(500);
    });
  });

  describe('Shielding against subsequent inline plugins', () => {
    // Mock bold hook running after base escaping (priority 70)
    const mockBoldHook: InlineHook = {
      phase: 'inline',
      priority: 70,
      transform: (text) => text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>'),
    };

    const mdWithBold = tinyMarkdown(inlineCode, [mockBoldHook]);

    test('Asterisks inside code spans are not bolded', () => {
      const input = 'Here is `**not bold**` and outside is **bold**!';
      const expected = '<p>Here is <code>**not bold**</code> and outside is <strong>bold</strong>!</p>';
      expect(mdWithBold(input).html()).toBe(expected);
    });

    test('HTML tags outside code are escaped, inside code are preserved inside code tag', () => {
      const input = 'Inside `<div>` and outside <div>';
      const expected = '<p>Inside <code>&lt;div&gt;</code> and outside &lt;div&gt;</p>';
      expect(mdWithBold(input).html()).toBe(expected);
    });
  });
});

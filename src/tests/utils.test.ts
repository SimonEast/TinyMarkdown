import { describe, expect, test } from 'vitest';
import { escapeAttr, escapeHtml, formatTitleAttr, isEscaped, isSafeUrl } from '../utils';

describe('utils', () => {
  describe('escapeHtml()', () => {
    test.each([
      ['plain text unchanged', 'hello world', 'hello world'],
      ['escapes &, <, >', '<script>a & b</script>', '&lt;script&gt;a &amp; b&lt;/script&gt;'],
      ['leaves quotes untouched', '"quoted" \'single\'', '"quoted" \'single\''],
      ['empty string', '', ''],
    ])('%s', (_, input, expected) => {
      expect(escapeHtml(input)).toBe(expected);
    });
  });

  describe('escapeAttr()', () => {
    test.each([
      ['plain text unchanged', 'hello', 'hello'],
      ['escapes double quotes', 'a "quoted" value', 'a &quot;quoted&quot; value'],
      ['leaves single quotes untouched', "it's ok", "it's ok"],
    ])('%s', (_, input, expected) => {
      expect(escapeAttr(input)).toBe(expected);
    });
  });

  describe('isEscaped()', () => {
    test.each([
      ['index 0 has no preceding backslash', '`code`', 0, false],
      ['single preceding backslash is escaped', '\\`code`', 1, true],
      ['two preceding backslashes cancel out', '\\\\`code`', 2, false],
      ['three preceding backslashes are escaped', '\\\\\\`code`', 3, true],
      ['non-backslash preceding char is not escaped', 'a`code`', 1, false],
    ])('%s', (_, text, index, expected) => {
      expect(isEscaped(text, index)).toBe(expected);
    });
  });

  describe('isSafeUrl()', () => {
    test.each([
      ['https URL', 'https://example.com/path', true],
      ['http URL (uppercase)', 'HTTP://EXAMPLE.COM', true],
      ['mailto URL', 'mailto:user@example.com', true],
      ['tel URL', 'tel:+1-555-0100', true],
      ['relative path', '/docs/getting-started', true],
      ['fragment anchor', '#section-1', true],
      ['colon after slash in relative path', '/wiki/Category:Markdown', true],
      ['colon after query marker', '?filter=type:doc', true],
      ['colon after hash marker', '#item:42', true],
      ['javascript scheme', 'javascript:alert(1)', false],
      ['control-char obfuscated javascript scheme', 'java\t\n\x00script:alert(1)', false],
      ['vbscript scheme', 'vbscript:msgbox(1)', false],
      ['data scheme', 'data:text/html,<script>alert(1)</script>', false],
      ['file scheme', 'file:///etc/passwd', false],
    ])('%s', (_, url, expected) => {
      expect(isSafeUrl(url)).toBe(expected);
    });
  });

  describe('formatTitleAttr()', () => {
    test.each([
      ['undefined returns empty string', undefined, ''],
      ['empty string returns empty string', '', ''],
      ['simple title', 'My Title', ' title="My Title"'],
      ['escapes double quotes', 'Say "hello"', ' title="Say &quot;hello&quot;"'],
      ['resolves backslash-escaped quotes before escaping', 'Say \\"hi\\" and \\\'yo\\\'', ' title="Say &quot;hi&quot; and \'yo\'"'],
    ])('%s', (_, input, expected) => {
      expect(formatTitleAttr(input)).toBe(expected);
    });
  });
});

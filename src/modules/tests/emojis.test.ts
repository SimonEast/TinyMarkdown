import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { emojis } from '../emojis';
import { inlineCode } from '../inlineCode';
import { codeBlocks } from '../codeBlocks';
import { indentedCodeBlocks } from '../indentedCodeBlocks';
import { htmlWhitelist } from '../htmlWhitelist';
import { htmlUnrestricted } from '../htmlUnrestricted';
import { autolink } from '../autolink';
import { links } from '../links';
import { images } from '../images';
import { bold } from '../bold';
import { italics } from '../italics';
import { emphasis } from '../emphasis';
import { strikethrough } from '../strikethrough';
import { typography } from '../typography';
import { headings } from '../headings';
import { blockquotes } from '../blockquotes';
import { lists } from '../lists';
import { tables } from '../tables';
import { basicPreset, standardPreset } from '../../presets';

describe('emojis module', () => {
  const md = tinyMarkdown(emojis());

  // ---- Default curated shortcode matrix ----
  test.each([
    // Faces & emotions
    [':smile:', '<p>😄</p>'],
    [':grinning:', '<p>😀</p>'],
    [':joy:', '<p>😂</p>'],
    [':wink:', '<p>😉</p>'],
    [':yum:', '<p>😋</p>'],
    [':wink: :cry: :laughing: :yum:', '<p>😉 😢 😆 😋</p>'],
    [':thinking:', '<p>🤔</p>'],
    [':partying_face:', '<p>🥳</p>'],
    // Gestures & aliases
    [':thumbsup:', '<p>👍</p>'],
    [':+1:', '<p>👍</p>'],
    [':thumbsdown:', '<p>👎</p>'],
    [':-1:', '<p>👎</p>'],
    [':clap:', '<p>👏</p>'],
    [':wave:', '<p>👋</p>'],
    [':pray:', '<p>🙏</p>'],
    [':ok_hand:', '<p>👌</p>'],
    // Hearts & reactions
    [':heart:', '<p>❤️</p>'],
    [':broken_heart:', '<p>💔</p>'],
    [':100:', '<p>💯</p>'],
    [':eyes:', '<p>👀</p>'],
    // Celebration & emphasis
    [':fire:', '<p>🔥</p>'],
    [':rocket:', '<p>🚀</p>'],
    [':sparkles:', '<p>✨</p>'],
    [':tada:', '<p>🎉</p>'],
    [':star:', '<p>⭐</p>'],
    [':zap:', '<p>⚡</p>'],
    // Status, dev & docs
    [':check:', '<p>✅</p>'],
    [':white_check_mark:', '<p>✅</p>'],
    [':x:', '<p>❌</p>'],
    [':warning:', '<p>⚠️</p>'],
    [':info:', '<p>ℹ️</p>'],
    [':information_source:', '<p>ℹ️</p>'],
    [':bulb:', '<p>💡</p>'],
    [':memo:', '<p>📝</p>'],
    [':bug:', '<p>🐛</p>'],
    [':wrench:', '<p>🔧</p>'],
    [':hammer:', '<p>🔨</p>'],
    [':lock:', '<p>🔒</p>'],
    [':key:', '<p>🔑</p>'],
    [':link:', '<p>🔗</p>'],
    [':book:', '<p>📖</p>'],
    [':package:', '<p>📦</p>'],
    [':gear:', '<p>⚙️</p>'],
    [':hourglass:', '<p>⌛</p>'],
    [':calendar:', '<p>📅</p>'],
    [':pin:', '<p>📌</p>'],
    [':pushpin:', '<p>📌</p>'],
    [':bell:', '<p>🔔</p>'],
    [':megaphone:', '<p>📢</p>'],
    // Arrows & everyday
    [':arrow_right:', '<p>➡️</p>'],
    [':arrow_left:', '<p>⬅️</p>'],
    [':arrow_up:', '<p>⬆️</p>'],
    [':arrow_down:', '<p>⬇️</p>'],
    [':coffee:', '<p>☕</p>'],
    [':pizza:', '<p>🍕</p>'],
    [':checkered_flag:', '<p>🏁</p>'],
  ])('renders default shortcode %s -> %s', (input, expected) => {
    expect(md.render(input)).toBe(expected);
  });

  // ---- Adjacency, punctuation, unknown & case-sensitivity ----
  test.each([
    ['adjacent shortcodes', ':fire::rocket:', '<p>🔥🚀</p>'],
    ['three adjacent shortcodes', ':thumbsup::tada::100:', '<p>👍🎉💯</p>'],
    ['unknown shortcode stays literal', 'Hello :foo: world', '<p>Hello :foo: world</p>'],
    ['unknown followed by adjacent known', ':foo::rocket:', '<p>:foo:🚀</p>'],
    ['known followed by adjacent unknown', ':fire::bar:', '<p>🔥:bar:</p>'],
    ['surrounded by punctuation', 'Ready? (:rocket:)!', '<p>Ready? (🚀)!</p>'],
    ['uppercase shortcode stays literal', ':ROCKET: :Smile:', '<p>:ROCKET: :Smile:</p>'],
    ['timestamps remain untouched', 'Meet at 12:30:45 sharp', '<p>Meet at 12:30:45 sharp</p>'],
    ['empty colons remain literal', 'a::b and :::', '<p>a::b and :::</p>'],
    ['text without colons fast-paths', 'Plain text only', '<p>Plain text only</p>'],
  ])('%s', (_desc, input, expected) => {
    expect(md.render(input)).toBe(expected);
  });

  // ---- Custom & replacement map options ----
  test('emojis({ custom }) extends defaults and overrides specific keys without mutating shared defaults', () => {
    const customMd = tinyMarkdown(
      emojis({ custom: { party: '🎉', smile: '🙂', MyCustom: '🌟' } })
    );
    expect(customMd.render(':party: :smile: :rocket: :MyCustom:')).toBe('<p>🎉 🙂 🚀 🌟</p>');
    // Shared default map must remain unaffected for other parser instances
    expect(md.render(':party: :smile:')).toBe('<p>:party: 😄</p>');
  });

  test('emojis({ map }) replaces the default map completely', () => {
    const replacedMd = tinyMarkdown(emojis({ map: { hi: '👋', ok: '👌' } }));
    expect(replacedMd.render(':hi: :ok: :rocket:')).toBe('<p>👋 👌 :rocket:</p>');
  });

  test('emojis({ map, custom }) merges custom overrides on top of replacement map', () => {
    const combinedMd = tinyMarkdown(
      emojis({ map: { a: '🅰️', b: '🅱️' }, custom: { b: '✅', c: '©️' } })
    );
    expect(combinedMd.render(':a: :b: :c: :rocket:')).toBe('<p>🅰️ ✅ ©️ :rocket:</p>');
  });

  // ---- Boundaries & cross-plugin interactions ----
  describe('boundaries and cross-plugin safety', () => {
    const fullMd = tinyMarkdown(
      codeBlocks,
      indentedCodeBlocks,
      headings,
      blockquotes,
      lists,
      tables,
      inlineCode,
      htmlWhitelist(),
      autolink(),
      images,
      links,
      emphasis,
      bold,
      italics,
      strikethrough,
      typography,
      emojis()
    );

    test.each([
      ['inline code span is untouched', 'Use `:rocket:` in code', '<p>Use <code>:rocket:</code> in code</p>'],
      ['backslash-escaped opening colon stays literal', '\\:rocket:', '<p>:rocket:</p>'],
      ['backslash-escaped closing colon stays literal', ':rocket\\:', '<p>:rocket:</p>'],
      ['double backslash before shortcode renders backslash + emoji', '\\\\:rocket:', '<p>\\🚀</p>'],
      ['bare URL with shortcode-like path segment is untouched', 'See https://example.com/:rocket:/bar now', '<p>See <a href="https://example.com/:rocket:/bar">https://example.com/:rocket:/bar</a> now</p>'],
      ['angle-bracket autolink with shortcode path is untouched', 'See <https://example.com/:fire:/baz>', '<p>See <a href="https://example.com/:fire:/baz">https://example.com/:fire:/baz</a></p>'],
      ['Markdown link URL is untouched while label converts', '[Launch :rocket:](https://example.com/:fire:/path)', '<p><a href="https://example.com/:fire:/path">Launch 🚀</a></p>'],
      ['relative Markdown link URL is untouched while label converts', '[Docs :book:](/docs/:bug:/index)', '<p><a href="/docs/:bug:/index">Docs 📖</a></p>'],
      ['image src and alt attributes are untouched', '![alt :fire:](/img/:rocket:.png)', '<p><img src="/img/:rocket:.png" alt="alt :fire:" /></p>'],
      ['raw whitelisted HTML tag attributes are untouched while inner text converts', '<span title=":rocket:">Go :fire:</span>', '<p><span title=":rocket:">Go 🔥</span></p>'],
      ['bold and italics around shortcodes work', '**:fire:** and *:rocket:*', '<p><strong>🔥</strong> and <em>🚀</em></p>'],
      ['underscore shortcodes are not broken by italics/emphasis', 'Done :ok_hand: and :white_check_mark:!', '<p>Done 👌 and ✅!</p>'],
      ['strikethrough around shortcode works', '~~:bug:~~ fixed', '<p><del>🐛</del> fixed</p>'],
      ['heading with shortcode', '## Release :tada:', '<h2>Release 🎉</h2>'],
      ['blockquote with shortcode', '> :warning: Watch out', '<blockquote>\n<p>⚠️ Watch out</p>\n</blockquote>'],
      ['list item with shortcode', '- :white_check_mark: Shipped', '<ul>\n<li>✅ Shipped</li>\n</ul>'],
    ])('%s', (_desc, input, expected) => {
      expect(fullMd.render(input)).toBe(expected);
    });

    test('bare URLs are untouched even when autolink plugin is not loaded', () => {
      expect(md.render('Visit https://example.com/:rocket:/bar and :rocket:')).toBe(
        '<p>Visit https://example.com/:rocket:/bar and 🚀</p>'
      );
    });

    test('fenced and indented code blocks are untouched', () => {
      expect(fullMd.render('```\n:rocket: :fire:\n```')).toBe(
        '<pre><code>:rocket: :fire:\n</code></pre>'
      );
      expect(fullMd.render('    :rocket: :fire:')).toBe(
        '<pre><code>:rocket: :fire:\n</code></pre>'
      );
    });

    test('raw HTML blocks and inline tag attributes under htmlUnrestricted are untouched', () => {
      const unrestrictedMd = tinyMarkdown(htmlUnrestricted, emojis());
      expect(unrestrictedMd.render('<div data-emoji=":rocket:">:fire:</div>')).toBe(
        '<div data-emoji=":rocket:">:fire:</div>'
      );
      expect(unrestrictedMd.render('Hi <span data-emoji=":rocket:">:fire:</span>')).toBe(
        '<p>Hi <span data-emoji=":rocket:">🔥</span></p>'
      );
    });

    test('registration order does not matter (emojis registered before inlineCode/htmlWhitelist/links/autolink)', () => {
      const reverseOrderMd = tinyMarkdown(
        emojis(),
        typography,
        bold,
        links,
        autolink(),
        htmlWhitelist(),
        inlineCode
      );
      expect(
        reverseOrderMd.render(
          '`:rocket:` \\:fire: <span title=":star:">:tada:</span> https://example.com/:bug:/x'
        )
      ).toBe(
        '<p><code>:rocket:</code> :fire: <span title=":star:">🎉</span> <a href="https://example.com/:bug:/x">https://example.com/:bug:/x</a></p>'
      );
    });

    test('strictly opt-in: basicPreset and standardPreset do not convert shortcodes', () => {
      expect(tinyMarkdown(basicPreset).render(':rocket: :fire:')).toBe('<p>:rocket: :fire:</p>');
      expect(tinyMarkdown(standardPreset).render(':rocket: :fire:')).toBe('<p>:rocket: :fire:</p>');
    });
  });

  // ---- Security & XSS hardening ----
  describe('security hardening', () => {
    test.each([
      [':constructor:'],
      [':__proto__:'],
      [':toString:'],
      [':valueOf:'],
      [':hasOwnProperty:'],
      [':isPrototypeOf:'],
      [':propertyIsEnumerable:'],
    ])('prototype key %s never matches', (shortcode) => {
      expect(md.render(shortcode)).toBe(`<p>${shortcode}</p>`);

      const withCustom = tinyMarkdown(emojis({ custom: { safe: '✅' } }));
      expect(withCustom.render(shortcode)).toBe(`<p>${shortcode}</p>`);

      const withMap = tinyMarkdown(emojis({ map: { safe: '✅' } }));
      expect(withMap.render(shortcode)).toBe(`<p>${shortcode}</p>`);
    });

    test.each([
      ['script tag in custom', { xss: '<script>alert(1)</script>' }, ':xss:', '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>'],
      ['img onerror in custom', { img: '<img src=x onerror=alert(1)>' }, ':img:', '<p>&lt;img src=x onerror=alert(1)&gt;</p>'],
      ['quote breakout in custom', { q: '"><svg onload=alert(1)>' }, ':q:', '<p>&quot;&gt;&lt;svg onload=alert(1)&gt;</p>'],
      ['ampersand in custom', { amp: 'A & B' }, ':amp:', '<p>A &amp; B</p>'],
    ])('escapes HTML in custom emoji values (%s)', (_desc, custom, input, expected) => {
      const customMd = tinyMarkdown(emojis({ custom }));
      expect(customMd.render(input)).toBe(expected);

      const mapMd = tinyMarkdown(emojis({ map: custom }));
      expect(mapMd.render(input)).toBe(expected);
    });

    test('strips internal sentinel character \\u001A from custom emoji values (SEC-02)', () => {
      const sentinelMd = tinyMarkdown(
        inlineCode,
        emojis({ custom: { leak: '\u001A0\u001A' } })
      );
      expect(sentinelMd.render('`secret` and :leak:')).toBe(
        '<p><code>secret</code> and 0</p>'
      );
    });
  });

  // ---- ReDoS & linear-time performance ----
  describe('ReDoS and linear-time performance', () => {
    test.each([
      ['50k bare colons', ':'.repeat(50_000)],
      ['50k alternating :a', ':a'.repeat(50_000)],
      ['50k-char unclosed-length token', `:${'a'.repeat(50_000)}:`],
      ['5k unknown shortcodes', ':unknown_long_shortcode_name:'.repeat(5_000)],
      ['10k valid shortcodes', ':rocket:'.repeat(10_000)],
      ['5k shortcodes inside bare URL', `https://example.com/${':rocket:'.repeat(5_000)}`],
    ])('%s completes well under 500ms', (_desc, payload) => {
      const start = performance.now();
      const out = md.render(payload);
      const elapsed = performance.now() - start;
      expect(out.length).toBeGreaterThan(0);
      expect(elapsed).toBeLessThan(500);
    });
  });
});

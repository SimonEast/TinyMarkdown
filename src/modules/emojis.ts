import type { Plugin } from '../types';
import { escapeAttr, escapeHtml } from '../utils';

/**
 * Options configuration for the `emojis` plugin.
 */
export interface EmojisOptions {
  /**
   * Additional or overriding shortcode-to-emoji entries merged on top of the active map
   * (e.g. `{ party: '🎉', smile: '🙂' }`). Values are automatically HTML-escaped for XSS safety.
   */
  custom?: Record<string, string>;
  /**
   * Replacement shortcode-to-emoji map that completely replaces the built-in default table
   * (e.g. `{ hi: '👋', ok: '👌' }`). Values are automatically HTML-escaped for XSS safety.
   */
  map?: Record<string, string>;
}

/**
 * Matches protected segments that must never have shortcodes expanded:
 * HTML tags, stashed sentinel tokens, and bare HTTP(S) URLs.
 *
 * Subpattern breakdown:
 * - (<[^>]+>): Matches HTML tags and all their attributes (e.g. `<a href="/:rocket:">`, `<img alt=":fire:">`).
 * - \u001A\d+\u001A: Matches TinyMarkdown stash sentinels (inline code, raw HTML, backslash escapes, autolinks).
 * - https?:\/\/[^\s<"']+: Matches bare HTTP/HTTPS URLs in linear O(N) time even without `autolink`.
 */
const SKIP_REGEX = /(<[^>]+>|\u001A\d+\u001A|https?:\/\/[^\s<"']+)/g;

/**
 * Matches GitHub-style `:shortcode:` tokens in strict linear O(N) time (zero backtracking).
 *
 * Subpattern breakdown:
 * - :: Literal opening colon delimiter.
 * - ([a-zA-Z0-9_+-]{1,32}): Captures 1–32 shortcode name characters (disjoint from `:`).
 * - :: Literal closing colon delimiter.
 */
const SHORTCODE_REGEX = /:([a-zA-Z0-9_+-]{1,32}):/g;

/**
 * Compact curated table of the most common GitHub emoji shortcodes (110 emojis / 117 shortcodes with aliases).
 * Format: space-separated `alias1,alias2=emoji` entries lazily decoded into a prototype-safe `Map`.
 */
const DEFAULT_EMOJI_TABLE =
  'grinning=😀 smiley=😃 smile=😄 grin=😁 laughing=😆 joy=😂 rofl=🤣 wink=😉 blush=😊 yum=😋 heart_eyes=😍 sunglasses=😎 thinking=🤔 neutral_face=😐 sweat_smile=😅 cry=😢 sob=😭 scream=😱 angry=😠 rage=😡 exploding_head=🤯 partying_face=🥳 shrug=🤷 ' +
  'thumbsup,+1=👍 thumbsdown,-1=👎 clap=👏 wave=👋 pray=🙏 ok_hand=👌 raised_hands=🙌 muscle=💪 handshake=🤝 point_right=👉 point_left=👈 point_up=☝️ point_down=👇 v=✌️ ' +
  'heart=❤️ orange_heart=🧡 yellow_heart=💛 green_heart=💚 blue_heart=💙 purple_heart=💜 broken_heart=💔 100=💯 eyes=👀 ' +
  'fire=🔥 rocket=🚀 sparkles=✨ tada=🎉 star=⭐ star2=🌟 zap=⚡ boom=💥 trophy=🏆 medal=🥇 crown=👑 sun,sunny=☀️ cloud=☁️ rainbow=🌈 ' +
  'check,white_check_mark=✅ heavy_check_mark=✔️ x=❌ warning=⚠️ info,information_source=ℹ️ question=❓ exclamation=❗ no_entry=⛔ stop_sign=🛑 recycle=♻️ new=🆕 sos=🆘 red_circle=🔴 green_circle=🟢 blue_circle=🔵 checkered_flag=🏁 ' +
  'bulb=💡 memo=📝 pencil,pencil2=✏️ bug=🐛 wrench=🔧 hammer=🔨 gear=⚙️ lock=🔒 unlock=🔓 key=🔑 link=🔗 book=📖 books=📚 bookmark=🔖 folder=📁 package=📦 gift=🎁 mag=🔍 hourglass=⌛ clock=⏰ calendar=📅 pin,pushpin=📌 bell=🔔 megaphone=📢 ' +
  'arrow_right=➡️ arrow_left=⬅️ arrow_up=⬆️ arrow_down=⬇️ computer=💻 robot=🤖 coffee=☕ pizza=🍕 beer=🍺 cake=🎂';

/** Lazily populated prototype-safe singleton map for built-in emoji shortcodes. */
let defaultEmojiMap: Map<string, string> | undefined;

/**
 * Returns the lazily built prototype-safe `Map` of built-in GitHub emoji shortcodes.
 * Using `Map` prevents `Object.prototype` collisions (`__proto__`, `constructor`, `toString`).
 */
function getDefaultEmojiMap(): Map<string, string> {
  if (!defaultEmojiMap) {
    defaultEmojiMap = new Map();
    for (const entry of DEFAULT_EMOJI_TABLE.split(' ')) {
      const [names, emoji] = entry.split('=');
      for (const name of names.split(',')) {
        defaultEmojiMap.set(name, emoji);
      }
    }
  }
  return defaultEmojiMap;
}

/**
 * Builds the active prototype-safe lookup `Map` for a configured `emojis()` instance.
 * Custom/replacement values strip `\u001A` (SEC-02) and are escaped via `escapeAttr(escapeHtml(...))`.
 */
function buildEmojiMap({ map, custom }: EmojisOptions): Map<string, string> {
  if (!map && !custom) return getDefaultEmojiMap();

  const activeMap = map ? new Map<string, string>() : new Map(getDefaultEmojiMap());
  for (const source of [map, custom]) {
    if (source) {
      for (const [key, value] of Object.entries(source)) {
        activeMap.set(key, escapeAttr(escapeHtml(String(value).replace(/\u001A/g, ''))));
      }
    }
  }
  return activeMap;
}

/**
 * Opt-in GitHub-style shortcode emoji plugin module.
 * Converts `:shortcode:` tokens (such as `:rocket:`, `:fire:`, `:+1:`, `:white_check_mark:`, `:yum:`)
 * into Unicode emojis using a curated, compact default table (110 emojis / 117 shortcodes),
 * with optional `custom` extensions or full `map` replacement.
 *
 * Strictly opt-in and never bundled in Core Engine, `basicPreset`, or `standardPreset`.
 * Runs in Phase 5 at priority 95 (after `inlineCode`, `htmlWhitelist`/`htmlUnrestricted`,
 * `autolink`, `BACKSLASH_ESCAPE_HOOK`, `links`, `images`, `bold`, `italics`, and `typography`)
 * while skipping existing HTML tags/attributes, stashed sentinels, and bare HTTP(S) URLs.
 *
 * **Supported syntax:**
 * - Curated GitHub shortcodes (110 emojis / 117 shortcodes incl. aliases): `:rocket:` → `🚀`, `:fire:` → `🔥`, `:yum:` → `😋`, `:+1:` / `:thumbsup:` → `👍`, `:white_check_mark:` / `:check:` → `✅`, `:warning:` → `⚠️`
 * - Adjacent shortcodes & punctuation: `:fire::rocket:` → `🔥🚀`, `Ready? (:tada:)!` → `Ready? (🎉)!`
 * - Custom extensions & overrides via `emojis({ custom: { party: '🎉' } })` (HTML-escaped for XSS safety)
 * - Full table replacement via `emojis({ map: { hi: '👋' } })`
 *
 * **Not supported:**
 * - Full Unicode / GitHub 1,800+ emoji catalog or skin-tone modifiers (`:thumbsup::skin-tone-3:`) — intentionally omitted to keep bundle size ultra-lean; add any extra shortcodes via `emojis({ custom: { ... } })`
 * - ASCII emoticons (`:)`, `:-D`, `<3`) or case-insensitive matching (`:ROCKET:` stays literal)
 * - Shortcodes inside inline code spans (`` `:rocket:` `` → handled by `inlineCode`), code blocks (`codeBlocks` / `indentedCodeBlocks`), backslash escapes (`\:rocket:`), raw HTML tags/attributes (`htmlWhitelist` / `htmlUnrestricted`), Markdown link/image URLs (`links` / `images`), or bare URLs (`https://example.com/:rocket:/bar`)
 * - Raw HTML injection via custom emoji values — all `custom`/`map` values are HTML-escaped; for safe raw HTML tags use `htmlWhitelist`
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, emojis } from 'tinymkdown';
 * const md = tinyMarkdown(emojis({ custom: { party: '🎉' } }));
 * md('Ship it :rocket: :party:').html();
 * // '<p>Ship it 🚀 🎉</p>'
 * ```
 *
 * @param options - Optional emoji configuration (`custom`, `map`)
 * @returns Configured TinyMarkdown plugin
 */
export function emojis(options: EmojisOptions = {}): Plugin {
  const emojiMap = buildEmojiMap(options);

  return [
    {
      id: 'emojis',
      phase: 'inline',
      priority: 95, // Phase 5: after inlineCode (10), HTML (15), autolink (18/72), backslash escapes (20), links/images (65-68.5), formatting (69-75), typography (90)
      transform: (text) =>
        text.includes(':')
          ? text
              .split(SKIP_REGEX)
              .map((part, idx) =>
                idx & 1 || !part.includes(':')
                  ? part
                  : part.replace(SHORTCODE_REGEX, (match, name: string) => emojiMap.get(name) ?? match)
              )
              .join('')
          : text,
    },
  ];
}

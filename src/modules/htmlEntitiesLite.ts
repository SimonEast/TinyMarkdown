import type { Plugin } from '../types';
import { escapeAttr, escapeHtml } from '../utils';
import { ENTITY_DECODER_KEY } from '../internal/entityDecoder';

/**
 * Shared `context.data` key used by `referenceLinks` (Phase 2, priority 29)
 * to store parsed link reference definitions per render.
 */
const REF_DEFS_KEY = Symbol.for('tinymarkdown.referenceLinks.defs');

interface RefLinkDef {
  url: string;
  title?: string;
}

/**
 * Matches CommonMark §2.5 numeric decimal, numeric hexadecimal, and HTML5 named
 * character references. Every branch has a disjoint prefix and a strictly bounded
 * quantifier, guaranteeing O(N) linear-time matching with zero ReDoS risk.
 *
 * Subpattern breakdown:
 * - &: Literal ampersand opening delimiter.
 * - (?:#(\d{1,7})): Captures 1–7 decimal digits for `&#...;`.
 * - |#[xX]([\da-fA-F]{1,6}): Captures 1–6 hex digits for `&#x...;` / `&#X...;`.
 * - |([A-Za-z][A-Za-z\d]{1,31}): Captures 2–32 char HTML5 named entity identifier.
 * - ;: Mandatory terminating semicolon (CommonMark §2.5 rejects semicolon-less entities).
 */
const ENTITY_REGEX =
  /&(?:#(\d{1,7})|#[xX]([\da-fA-F]{1,6})|([A-Za-z][A-Za-z\d]{1,31}));/g;

/**
 * Curated 80-entry subset of HTML5 named character references stored as parallel
 * name/character strings for minimal bundle size:
 * - 37 security-critical & HTML/URL syntax entities (so protocol obfuscation like
 *   `javascript&colon;`, `java&Tab;script:`, `&sol;&sol;`, and attribute quotes `&quot;`
 *   are always decoded and validated before rendering).
 * - 43 everyday publishing, typography, currency, fraction, arrow, and math entities.
 */
const LITE_NAMES =
  'amp AMP lt LT gt GT quot QUOT apos colon Tab NewLine sol bsol semi num excl lpar rpar lsqb rsqb lcub rcub equals plus comma period quest commat lowbar grave Hat tilde vert ast dollar percnt ' +
  'nbsp copy COPY reg REG trade mdash ndash hellip lsquo rsquo ldquo rdquo laquo raquo bull middot times divide plusmn deg euro pound yen cent sect para frac12 frac14 frac34 larr rarr uarr darr harr minus infin ne le ge approx check cross';

const LITE_CHARS =
  '&&<<>>""\':\t\n/\\;#!()[]{}=+,.?@_`^\u02DC|*$%' +
  '\u00A0\u00A9\u00A9\u00AE\u00AE\u2122\u2014\u2013\u2026\u2018\u2019\u201C\u201D\u00AB\u00BB\u2022\u00B7\u00D7\u00F7\u00B1\u00B0\u20AC\u00A3\u00A5\u00A2\u00A7\u00B6\u00BD\u00BC\u00BE\u2190\u2192\u2191\u2193\u2194\u2212\u221E\u2260\u2264\u2265\u2248\u2713\u2717';

/** Lazily populated prototype-safe lookup map for the curated lite entity subset. */
let liteEntities: Map<string, string> | undefined;

/**
 * Decodes a single matched entity into its raw Unicode string, or returns `undefined`
 * if a named reference is outside the curated lite subset.
 * - Numeric code points `0`, UTF-16 surrogates (`0xD800`–`0xDFFF`), and values `> 0x10FFFF`
 *   become U+FFFD (`\uFFFD`) per CommonMark §2.5.
 * - `0x1A` (ASCII SUB, TinyMarkdown's internal stash sentinel) is stripped to `''` to
 *   preserve SEC-02 sentinel isolation (`docs/SECURITY.md`).
 * - Named lookups use a prototype-safe `Map` (never colliding with `__proto__`/`constructor`).
 */
function resolveEntity(
  dec: string | undefined,
  hex: string | undefined,
  named: string | undefined
): string | undefined {
  if (dec || hex) {
    const cp = dec ? +dec : parseInt(hex!, 16);
    if (!cp || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) return '\uFFFD';
    return cp === 0x1a ? '' : String.fromCodePoint(cp);
  }
  if (!liteEntities) {
    liteEntities = new Map();
    const names = LITE_NAMES.split(' ');
    for (let i = 0; i < names.length; i++) liteEntities.set(names[i], LITE_CHARS[i]);
  }
  return liteEntities.get(named!);
}

/**
 * Decodes numeric and curated lite named entities to raw Unicode characters.
 * Used only on Phase-2 `referenceLinks` definitions, which are subsequently validated by
 * `isSafeUrl()` and escaped via `escapeAttr(escapeHtml(...))` before HTML serialization.
 */
const decodeEntitiesRaw = (text: string): string =>
  text.includes('&')
    ? text.replace(ENTITY_REGEX, (match, dec, hex, named) => resolveEntity(dec, hex, named) ?? match)
    : text;

/**
 * Lightweight, strictly opt-in HTML entity and numeric character reference plugin module.
 *
 * **Bundle size benefit:** 86.9% smaller than full `htmlEntities` (1,022 bytes minified+gzipped
 * vs 7.63 KB / 7,818 bytes for `htmlEntities`), because it bundles only 80 curated security
 * and publishing named entities instead of the 2,125-entry WHATWG HTML5 table, while passing
 * unknown valid-syntax named entities (`&eacute;`, `&alpha;`) through cleanly for browsers to
 * render natively.
 *
 * Runs in Phase 3 at priority 25 (after `inlineCode`, `htmlWhitelist`/`htmlUnrestricted`,
 * angle-bracket `autolink`, and `BACKSLASH_ESCAPE_HOOK`, and before Phase-4 `escapeHtml`
 * and Phase-5 formatting) plus a Phase-2 hook at priority 29.5 for `referenceLinks` definitions.
 * Decoded characters are HTML- and attribute-escaped (`&`, `<`, `>`, `"`) and stashed via
 * sentinels so decoded entities can never inject raw HTML, break attributes, double-decode,
 * or falsely trigger Markdown syntax.
 *
 * **Supported syntax:**
 * - All numeric decimal character references (1–7 digits): `&#35;` → `#`, `&#128512;` → `😀`
 * - All numeric hexadecimal character references (1–6 hex digits): `&#x1F600;` → `😀`, `&#X22;` → `&quot;`
 * - CommonMark §2.5 invalid code point replacement: `&#0;`, surrogates (`&#xD800;`–`&#xDFFF;`), and out-of-range values (`> 0x10FFFF`) → U+FFFD (`\uFFFD`)
 * - 37 security-critical & HTML/URL syntax named entities (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&apos;`, `&colon;`, `&Tab;`, `&NewLine;`, `&sol;`, `&bsol;`, `&semi;`, `&num;`, `&excl;`, `&lpar;`, `&rpar;`, `&lsqb;`, `&rsqb;`, `&lcub;`, `&rcub;`, `&equals;`, `&plus;`, `&comma;`, `&period;`, `&quest;`, `&commat;`, `&lowbar;`, `&grave;`, `&Hat;`, `&tilde;`, `&vert;`, `&ast;`, `&dollar;`, `&percnt;`, plus uppercase `AMP`/`LT`/`GT`/`QUOT`) so URL obfuscation (`javascript&colon;`, `java&Tab;script:`, `&sol;&sol;`) is always decoded and caught by `isSafeUrl()`
 * - 43 everyday publishing, typography, currency, fraction, arrow, and math named entities (`&nbsp;`, `&copy;`, `&reg;`, `&trade;`, `&mdash;`, `&ndash;`, `&hellip;`, `&lsquo;`, `&rsquo;`, `&ldquo;`, `&rdquo;`, `&laquo;`, `&raquo;`, `&bull;`, `&middot;`, `&times;`, `&divide;`, `&plusmn;`, `&deg;`, `&euro;`, `&pound;`, `&yen;`, `&cent;`, `&sect;`, `&para;`, `&frac12;`, `&frac14;`, `&frac34;`, `&larr;`, `&rarr;`, `&uarr;`, `&darr;`, `&harr;`, `&minus;`, `&infin;`, `&ne;`, `&le;`, `&ge;`, `&approx;`, `&check;`, `&cross;`, plus uppercase `COPY`/`REG`)
 * - Pass-through for unknown valid-syntax named entities in body prose (`&eacute;`, `&alpha;`, `&clubs;`) without double-escaping to `&amp;eacute;`, allowing browsers to render them natively
 *
 * **Not supported:**
 * - Decoding of named entities outside the 80-entry lite subset (e.g., `&eacute;`, `&alpha;`, `&clubs;`): they pass through unchanged in HTML text nodes (where browsers still render them), **but** they are NOT decoded into raw Unicode inside Markdown `referenceLinks` URLs/titles, plain-text contexts (e.g., heading slugs or non-HTML consumers), or entity-obfuscated URLs outside the security subset → for full 2,125-entry HTML5 / CommonMark §2.5 parity, use `htmlEntities`
 * - Semicolon-less legacy HTML entities (`&copy`, `&nbsp`) or invalid syntax (`&#;`, `&__proto__;`) — intentionally left escaped per CommonMark §2.5
 * - Entities inside inline code spans (`` `&copy;` `` → handled by `inlineCode`), code blocks (`codeBlocks` / `indentedCodeBlocks`), raw HTML tags (`htmlWhitelist` / `htmlUnrestricted`), angle-bracket autolinks (`autolink`), or backslash-escaped `\&copy;`
 * - Raw HTML injection via entities (`&lt;script&gt;`, `&#60;script&#62;`) — always re-escaped to safe HTML output; for permitted raw HTML tags use `htmlWhitelist` or `htmlUnrestricted`
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, htmlEntitiesLite } from 'tinymkdown';
 * const md = tinyMarkdown(htmlEntitiesLite);
 * md('Copyright &copy; 2026 &mdash; caf&eacute; &#x1F600;').html();
 * // '<p>Copyright © 2026 — caf&eacute; 😀</p>'
 * ```
 */
export const htmlEntitiesLite: Plugin = [
  {
    phase: 'block',
    priority: 0, // Before commonmarkSpec (priority 1) so lite entity decoding also composes cleanly
    transform: (blocks, context) => {
      context.data.set(ENTITY_DECODER_KEY, decodeEntitiesRaw);
      return blocks;
    },
  },
  {
    phase: 'inline',
    priority: 25, // After inlineCode (10), htmlWhitelist/htmlUnrestricted (15), autolink (18), BACKSLASH_ESCAPE_HOOK (20)
    transform: (text, context) =>
      text.includes('&')
        ? text.replace(ENTITY_REGEX, (match, dec, hex, named) => {
            const decoded = resolveEntity(dec, hex, named);
            // Re-escape &, <, >, and " for decoded entities; pass unknown valid-syntax named
            // entities (e.g. &eacute;) through stashed as-is so Phase-4 does not double-escape them.
            return context.stash(
              decoded !== undefined ? escapeAttr(escapeHtml(decoded)) : match
            );
          })
        : text,
  },
  {
    phase: 'block',
    priority: 29.5, // Immediately after referenceLinks (29) so decoded URLs/titles still go through isSafeUrl() & escapeAttr()
    transform: (blocks, context) => {
      const defs = context.data.get(REF_DEFS_KEY) as Map<string, RefLinkDef> | undefined;
      if (defs) {
        for (const def of defs.values()) {
          def.url = decodeEntitiesRaw(def.url);
          if (def.title) def.title = decodeEntitiesRaw(def.title);
        }
      }
      return blocks;
    },
  },
];

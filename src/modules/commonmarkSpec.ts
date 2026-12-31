/**
 * Opt-in CommonMark 0.31.2 100% parity plugin module.
 *
 * Implements the full CommonMark 0.31.2 specification (all 26 sections, 652 / 652
 * examples when all three opt-in security flags are enabled) with zero changes to
 * Core Engine (`src/engine.ts`).
 *
 * Hooks into `tinyMarkdown()` via a Phase-2 `block` hook (`priority: 1`) that reads
 * `context.raw` and emits a collision-proof `\u001Acm` placeholder tuple (`isRaw: true`),
 * paired with a Phase-6b `render` hook (`priority: 99`) that emits the pre-rendered HTML
 * verbatim. Because `engine.ts` strips `\u001A` in Phase 1, user input can never forge
 * the placeholder.
 */

import { parseBlocks } from '../internal/commonmark/blocks';
import { parseInlines } from '../internal/commonmark/inlines';
import { renderHtml } from '../internal/commonmark/render';
import { ENTITY_DECODER_KEY, type EntityDecoderFn } from '../internal/entityDecoder';
import type { CommonMarkInternalOptions } from '../internal/commonmark/types';
import type { Plugin } from '../types';

/**
 * Per-render `context.data` key storing pre-rendered CommonMark HTML so Phase 6b
 * returns it verbatim without triggering Core Engine's `serializeIR` wrapper tags.
 */
const OUTPUT_KEY = Symbol.for('tinymarkdown.commonmarkSpec.output');

/**
 * Configuration options for {@link commonmarkSpec}.
 * All options that weaken default XSS protections default to `false`.
 */
export interface CommonMarkSpecOptions {
  /**
   * @security **TRUSTED INPUT ONLY.** Enables CommonMark HTML blocks (§4.6 Types 1–7)
   * and raw inline HTML (§6.6). When `false` (default), all raw HTML is safely escaped.
   * @default false
   */
  allowRawHtml?: boolean;

  /**
   * @security **TRUSTED INPUT ONLY.** Permits arbitrary RFC 3986 URI schemes in links
   * and autolinks (e.g., `irc://`, `a+b+c:d`, `javascript:`, `data:`) required by
   * CommonMark examples #500, #596, #598, #599, #601. When `false` (default),
   * `isSafeUrl()` is enforced.
   * @default false
   */
  allowAnyScheme?: boolean;

  /**
   * @security **TRUSTED INPUT ONLY.** Decodes HTML entities inside fenced code info
   * strings (CommonMark example #34) instead of truncating at `&` (CVE-2025-66400).
   * @default false
   */
  allowEntityInfoString?: boolean;

  /**
   * When `true`, renders soft line breaks (§6.8) as `<br>\n` instead of `\n`
   * (GitHub/GFM comment rendering). When `false` (default), preserves strict
   * CommonMark 0.31.2 conformance (652 / 652).
   * @default false
   */
  breaks?: boolean;
}

/**
 * Opt-in plugin achieving 100.0% CommonMark 0.31.2 spec parity (`652 / 652`) with
 * secure-by-default options (`allowRawHtml: false`, `allowAnyScheme: false`,
 * `allowEntityInfoString: false`, `breaks: false`).
 *
 * **Supported syntax:**
 * - Tabs (§2.2): exact 4-column tab stops and partially consumed tab expansion across blocks, lists, and block quotes
 * - Backslash escapes (§2.4); compose with `htmlEntities` (or `htmlEntitiesLite`) for §2.5 HTML5 named + numeric character references (default: no entity decoding, keeping standalone bundle compact)
 * - Thematic breaks (§4.1), ATX headings (§4.2), Setext headings (§4.3)
 * - Indented code blocks (§4.4) and fenced code blocks (§4.5, backticks/tildes, info strings)
 * - HTML blocks Types 1–7 (§4.6) — safely escaped when `allowRawHtml: false` (default)
 * - Link reference definitions (§4.7) with Unicode case folding (`ẞ` → `ss`), paragraphs (§4.8), blank lines (§4.9)
 * - Block quotes (§5.1) with lazy continuations, list items (§5.2), tight & loose lists (§5.3) with arbitrary nesting
 * - Code spans (§6.1), emphasis & strong emphasis (§6.2) with full Unicode flanking & Rule of 3
 * - Inline/reference links (§6.3) & images (§6.4) with nested-link suppression and `isSafeUrl()` gating
 * - URI & email autolinks (§6.5), inline raw HTML (§6.6, gated by `allowRawHtml`)
 * - Hard line breaks (§6.7), soft line breaks (§6.8, `<br>\n` when `breaks: true`), textual content (§6.9)
 *
 * **Not supported:**
 * - Built-in HTML entity decoding by default → pass `htmlEntities` alongside `commonmarkSpec()` for full 2,125-entry CommonMark §2.5 parity (`tinyMarkdown(commonmarkSpec(), htmlEntities)`), or `htmlEntitiesLite` for numeric + 80 common entities
 * - GFM extensions (tables → `tables`, strikethrough → `strikethrough`, task lists → `taskLists`, bare URL autolinks → `autolink`)
 * - MultiMarkdown extensions (footnotes → `footnotes`, definition lists → `definitionLists`, abbreviations → `abbreviations`)
 * - Frontmatter (`frontmatter`), math (`math`), alerts (`alerts`), containers (`containers`), heading IDs (`headingIds`), TOC (`toc`), typography (`typography`), emojis (`emojis`)
 * - Composing other TinyMarkdown inline/block plugins on top of the same parse (runs as a standalone spec-compliant pass; only `htmlEntities`/`htmlEntitiesLite` hook in via `ENTITY_DECODER_KEY`)
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, commonmarkSpec, htmlEntities } from 'tinymkdown';
 * const md = tinyMarkdown(commonmarkSpec());
 * md('# Hello *CommonMark*').html(); // '<h1>Hello <em>CommonMark</em></h1>'
 *
 * // Full 652/652 CommonMark §2.5 HTML5 entity decoding:
 * const mdWithEntities = tinyMarkdown(commonmarkSpec({ allowRawHtml: true, allowAnyScheme: true, allowEntityInfoString: true }), htmlEntities);
 * mdWithEntities('&copy; 2026').html(); // '<p>© 2026</p>'
 * ```
 */
export function commonmarkSpec(options: CommonMarkSpecOptions = {}): Plugin {
  const opts = options ?? {};
  const internalOptions: CommonMarkInternalOptions = {
    allowRawHtml: opts.allowRawHtml === true,
    allowAnyScheme: opts.allowAnyScheme === true,
    allowEntityInfoString: opts.allowEntityInfoString === true,
    breaks: opts.breaks === true,
  };

  return [
    {
      id: 'commonmarkSpec',
      phase: 'block',
      priority: 1,
      transform: (_blocks, context) => {
        const raw = context.raw ?? '';
        const decodeEntities = context.data.get(ENTITY_DECODER_KEY) as EntityDecoderFn | undefined;
        const runOptions = decodeEntities
          ? { ...internalOptions, decodeEntities }
          : internalOptions;
        const { doc, refmap } = parseBlocks(raw, runOptions);
        parseInlines(doc, refmap, decodeEntities);
        const html = renderHtml(doc, runOptions, raw.length);
        if (!html) return [];
        context.data.set(OUTPUT_KEY, html);
        return [['\u001Acm', undefined, undefined, true]];
      },
    },
    {
      id: 'commonmarkSpec',
      phase: 'render',
      priority: 99,
      transform: (html, context) => {
        const rendered = context.data.get(OUTPUT_KEY) as string | undefined;
        return rendered !== undefined ? rendered : html;
      },
    },
  ];
}

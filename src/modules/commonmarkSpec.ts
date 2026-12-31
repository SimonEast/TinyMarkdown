/**
 * Opt-in CommonMark 0.31.2 100% parity plugin module.
 *
 * Implements the full CommonMark 0.31.2 specification (all 26 sections, 652 / 652
 * examples when all three opt-in security flags are enabled) while emitting real
 * TinyMarkdown `IRTuple[]` blocks (`h1`–`h6`, `p`, `ul`/`ol`/`li`, `blockquote`,
 * `pre`, `hr`, etc.) so extension plugins compose cleanly on top of CommonMark parsing.
 *
 * Hooks into `tinyMarkdown()` via a Phase-2 `block` hook (`priority: 6`, after
 * `htmlEntities` at `0` and `frontmatter` at `5`) paired with a Phase-6b `render` hook
 * (`priority: 1`, before `headingIds` at `30`, `codeHighlight` at `50`, `footnotes`
 * at `60`, `toc` at `70`, and `safeOutput` at `95`).
 */

import { parseBlocks } from '../internal/commonmark/blocks';
import { parseInlines } from '../internal/commonmark/inlines';
import { normalizeCommonMarkHtml, renderToIR } from '../internal/commonmark/render';
import { ENTITY_DECODER_KEY, type EntityDecoderFn } from '../internal/entityDecoder';
import type { CommonMarkInternalOptions } from '../internal/commonmark/types';
import type { Plugin } from '../types';

/**
 * Shared Symbol set by `frontmatter` (block priority `5`) containing the
 * post-frontmatter document body. Referenced via `Symbol.for` to avoid static bundling.
 */
const FRONTMATTER_BODY_KEY = Symbol.for('tinymarkdown.frontmatter.body');

/**
 * Core syntax plugin IDs that `commonmarkSpec` already implements internally.
 * Pairing any of these with `commonmarkSpec` emits a one-time `console.warn`.
 */
const INCOMPATIBLE_CORE_PLUGIN_IDS = new Set([
  'bold',
  'italics',
  'emphasis',
  'inlineCode',
  'links',
  'images',
  'referenceLinks',
  'headings',
  'lists',
  'blockquotes',
  'codeBlocks',
  'indentedCodeBlocks',
  'hr',
  'brs',
  'htmlUnrestricted',
  'htmlWhitelist',
  'autolink',
]);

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
 * `allowEntityInfoString: false`, `breaks: false`) and composable `IRTuple[]` output.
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
 * - Composable with extension plugins via real `IRTuple[]` output and stashed inline HTML (`frontmatter`, `tables`, `taskLists`, `headingIds`, `toc`, `codeHighlight`, `strikethrough`, `mark`, `ins`, `subSup`, `math`, `emojis`, `typography`, `footnotes`, `safeOutput`)
 *
 * **Not supported:**
 * - Built-in HTML entity decoding by default → pass `htmlEntities` alongside `commonmarkSpec()` for full 2,125-entry CommonMark §2.5 parity (`tinyMarkdown(commonmarkSpec(), htmlEntities)`), or `htmlEntitiesLite` for numeric + 80 common entities
 * - GFM extensions (tables → `tables`, strikethrough → `strikethrough`, task lists → `taskLists`, bare URL autolinks → `autolink`)
 * - MultiMarkdown extensions (footnotes → `footnotes`, definition lists → `definitionLists`, abbreviations → `abbreviations`)
 * - Frontmatter (`frontmatter`), math (`math`), alerts (`alerts`), containers (`containers`), heading IDs (`headingIds`), TOC (`toc`), typography (`typography`), emojis (`emojis`)
 * - Pairing with redundant core syntax plugins (`bold`, `italics`, `emphasis`, `inlineCode`, `links`, `images`, `referenceLinks`, `headings`, `lists`, `blockquotes`, `codeBlocks`, `indentedCodeBlocks`, `hr`, `brs`, `htmlUnrestricted`, `htmlWhitelist`, `autolink`) or presets containing them (`standard`, `gfm`) — emits a runtime `console.warn`
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, commonmarkSpec, htmlEntities, tables, taskLists } from 'tinymkdown';
 * const md = tinyMarkdown(commonmarkSpec(), tables, taskLists);
 * md('# Hello *CommonMark*').html(); // '<h1>Hello <em>CommonMark</em></h1>'
 *
 * // Full 652/652 CommonMark §2.5 HTML5 entity decoding:
 * const mdWithEntities = tinyMarkdown(
 *   commonmarkSpec({ allowRawHtml: true, allowAnyScheme: true, allowEntityInfoString: true }),
 *   htmlEntities
 * );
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
  let warnedIncompatible = false;

  return [
    {
      id: 'commonmarkSpec',
      phase: 'block',
      priority: 6, // After htmlEntities (0) and frontmatter (5); before extension block hooks (tables 40, taskLists 52, toc 56)
      transform: (_blocks, context) => {
        if (!warnedIncompatible && context.hooks) {
          warnedIncompatible = true;
          const conflicts = Array.from(
            new Set(
              context.hooks
                .map((h) => h.id)
                .filter(
                  (id): id is string =>
                    typeof id === 'string' && INCOMPATIBLE_CORE_PLUGIN_IDS.has(id)
                )
            )
          );
          if (conflicts.length > 0) {
            console.warn(
              `[TinyMarkdown] commonmarkSpec already implements core CommonMark syntax. ` +
                `Incompatible plugin(s) detected: ${conflicts.join(', ')}. ` +
                `Remove these core plugins (or presets such as standard/gfm) when using commonmarkSpec().`
            );
          }
        }

        const stripped = context.data.get(FRONTMATTER_BODY_KEY);
        const raw = typeof stripped === 'string' ? stripped : (context.raw ?? '');
        if (!raw.trim()) return [];

        const decodeEntities = context.data.get(ENTITY_DECODER_KEY) as EntityDecoderFn | undefined;
        const runOptions = decodeEntities
          ? { ...internalOptions, decodeEntities }
          : internalOptions;
        const { doc, refmap } = parseBlocks(raw, runOptions);
        parseInlines(doc, refmap, decodeEntities);
        return renderToIR(doc, runOptions, context, raw.length);
      },
    },
    {
      id: 'commonmarkSpec',
      phase: 'render',
      priority: 1, // Normalize CommonMark tags/whitespace BEFORE headingIds (30), codeHighlight (50), footnotes (60), toc (70), safeOutput (95)
      transform: (html) => normalizeCommonMarkHtml(html),
    },
  ];
}

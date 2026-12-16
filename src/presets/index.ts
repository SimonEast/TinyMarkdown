import type { Plugin, ParserInstance } from '../types';
import { tinyMarkdown } from '../engine';
import { headings } from '../modules/headings';
import { bold } from '../modules/bold';
import { italics } from '../modules/italics';
import { emphasis } from '../modules/emphasis';
import { links } from '../modules/links';
import { referenceLinks } from '../modules/referenceLinks';
import { inlineCode } from '../modules/inlineCode';
import { lists } from '../modules/lists';
import { taskLists } from '../modules/taskLists';
import { codeBlocks } from '../modules/codeBlocks';
import { indentedCodeBlocks } from '../modules/indentedCodeBlocks';
import { blockquotes } from '../modules/blockquotes';
import { images } from '../modules/images';
import { hr } from '../modules/hr';
import { brs } from '../modules/brs';
import { tables } from '../modules/tables';
import { strikethrough } from '../modules/strikethrough';
import { autolink } from '../modules/autolink';
import { typography } from '../modules/typography';
import { htmlWhitelist } from '../modules/htmlWhitelist';
import { htmlUnrestricted } from '../modules/htmlUnrestricted';
import { htmlEntities } from '../modules/htmlEntities';

// ============================================================================
// 1. Safe Presets (Untrusted User Input)
// ============================================================================

/**
 * Basic Markdown preset for chat, comments, and notifications.
 * Includes: headings, bold, italics, links, inlineCode.
 *
 * Raw HTML is escaped by default and unsafe URL schemes are blocked.
 */
export const basicPreset: readonly Plugin[] = [
  headings,
  bold,
  italics,
  links,
  inlineCode,
];

/**
 * Standard Markdown preset for articles, READMEs, and documentation.
 * Includes all basicPreset modules plus: lists, codeBlocks, blockquotes, images,
 * referenceLinks, hr, brs.
 *
 * Raw HTML is escaped by default and unsafe URL schemes are blocked.
 */
export const standardPreset: readonly Plugin[] = [
  ...basicPreset,
  lists,
  codeBlocks,
  blockquotes,
  images,
  referenceLinks,
  hr,
  brs,
];

/**
 * Q&A / forum Markdown preset (Stack Overflow style) for untrusted user posts.
 * Includes all `standardPreset` modules plus: `tables`, `strikethrough`,
 * `indentedCodeBlocks`, `autolink()`, `typography`, and `htmlWhitelist()`.
 *
 * Safe for untrusted user input: unlisted HTML tags (e.g. `<script>`, `<iframe>`)
 * are escaped, event handlers are stripped, and unsafe URL schemes are blocked.
 */
export const qaPreset: readonly Plugin[] = [
  ...standardPreset,
  tables,
  strikethrough,
  indentedCodeBlocks,
  /*#__PURE__*/ autolink(),
  typography,
  /*#__PURE__*/ htmlWhitelist(),
];

/**
 * Internal base for presets that swap simple `bold` + `italics` for full
 * CommonMark `emphasis` (nested emphasis, Rule of 3, punctuation flanking).
 */
const standardWithEmphasis: readonly Plugin[] = [
  headings,
  emphasis,
  links,
  inlineCode,
  lists,
  codeBlocks,
  blockquotes,
  images,
  referenceLinks,
  hr,
  brs,
];

/**
 * Safe GitHub Flavored Markdown (GFM) preset designed for **GitHub Issues & Pull Requests**,
 * user comments, wikis, and untrusted user-authored documentation.
 *
 * Includes `standardPreset` (swapping `bold` + `italics` for full CommonMark `emphasis`)
 * plus: `tables`, `strikethrough`, `taskLists`, `autolink()`, `indentedCodeBlocks`,
 * and `htmlWhitelist()`.
 *
 * Safe for untrusted user input: allows common formatting HTML (`<kbd>`, `<details>`,
 * `<summary>`, `<sub>`, `<sup>`, etc.) while escaping dangerous tags (`<script>`,
 * `<iframe>`, `<svg>`) and blocking `on*` handlers and unsafe URL schemes.
 */
export const gfmSafePreset: readonly Plugin[] = [
  ...standardWithEmphasis,
  tables,
  strikethrough,
  taskLists,
  /*#__PURE__*/ autolink(),
  indentedCodeBlocks,
  /*#__PURE__*/ htmlWhitelist(),
];

// ============================================================================
// 2. Trusted-Input Presets (Includes `htmlUnrestricted`)
// ============================================================================

/**
 * Full GitHub Flavored Markdown (GFM) preset for trusted GitHub READMEs, static sites,
 * and developer-authored documentation.
 *
 * Includes the same modules as `gfmSafePreset`, replacing `htmlWhitelist()` with
 * `htmlUnrestricted`. Does **not** include the ~11 KB `htmlEntities` table.
 *
 * @security **TRUSTED INPUT ONLY.** This preset includes `htmlUnrestricted`, which
 * passes arbitrary raw HTML (including `<script>` and event handlers) through verbatim.
 * For untrusted user input (such as GitHub Issues & Pull Requests, comments, or forums),
 * use `gfmSafePreset` or `qaPreset` instead.
 */
export const gfmPreset: readonly Plugin[] = [
  ...standardWithEmphasis,
  tables,
  strikethrough,
  taskLists,
  /*#__PURE__*/ autolink(),
  indentedCodeBlocks,
  htmlUnrestricted,
];

/**
 * Spec-aligned CommonMark preset without the ~11 KB HTML5 named entity table.
 *
 * Includes `standardPreset` (swapping `bold` + `italics` for full CommonMark `emphasis`)
 * plus: `indentedCodeBlocks`, `autolink()`, and `htmlUnrestricted`.
 *
 * @security **TRUSTED INPUT ONLY.** This preset includes `htmlUnrestricted`, which
 * passes arbitrary raw HTML through verbatim. For untrusted user input, use
 * `gfmSafePreset`, `qaPreset`, or `standardPreset` instead.
 */
export const commonmarkPreset: readonly Plugin[] = [
  ...standardWithEmphasis,
  indentedCodeBlocks,
  /*#__PURE__*/ autolink(),
  htmlUnrestricted,
];

/**
 * Full CommonMark parity preset including CommonMark §2.5 numeric and HTML5 named
 * entity decoding (`htmlEntities`, ~11 KB gzip) for spec comparison and benchmarks.
 *
 * Extends `commonmarkPreset` with `htmlEntities`. If you do not need full 2,125-entry
 * HTML5 named entity decoding, prefer `commonmarkPreset` to save ~11 KB gzip.
 *
 * @security **TRUSTED INPUT ONLY.** This preset includes `htmlUnrestricted`, which
 * passes arbitrary raw HTML through verbatim. For untrusted user input, use
 * `gfmSafePreset` or `qaPreset` instead.
 */
export const commonmarkWithFullEntitiesPreset: readonly Plugin[] = [
  ...commonmarkPreset,
  htmlEntities,
];

// ============================================================================
// 3. Pre-Configured Parser Instances
// ============================================================================

/**
 * Pre-configured TinyMarkdown parser instance with the basic preset.
 *
 * Example:
 * ```javascript
 * import { tinyMarkdownBasic } from 'tinymarkdown/presets';
 * const html = tinyMarkdownBasic('# Hello **World**').html();
 * ```
 */
export const tinyMarkdownBasic: ParserInstance = /*#__PURE__*/ tinyMarkdown(...basicPreset);

/**
 * Pre-configured TinyMarkdown parser instance with the standard preset.
 *
 * Example:
 * ```javascript
 * import { tinyMarkdownStandard } from 'tinymarkdown/presets';
 * const html = tinyMarkdownStandard('# Title\n\n- Item 1\n- Item 2').html();
 * ```
 */
export const tinyMarkdownStandard: ParserInstance = /*#__PURE__*/ tinyMarkdown(...standardPreset);

/**
 * Pre-configured TinyMarkdown parser instance with the Q&A / forum preset (`qaPreset`).
 * Safe for untrusted user posts with tables, strikethrough, autolinks, smart typography,
 * and `htmlWhitelist()`.
 *
 * Example:
 * ```javascript
 * import { tinyMarkdownQa } from 'tinymarkdown/presets';
 * const html = tinyMarkdownQa('Press <kbd>Ctrl+C</kbd> — see https://example.com').html();
 * ```
 */
export const tinyMarkdownQa: ParserInstance = /*#__PURE__*/ tinyMarkdown(...qaPreset);

/**
 * Pre-configured TinyMarkdown parser instance with the safe GFM preset (`gfmSafePreset`).
 * Built for **GitHub Issues & Pull Requests**, user comments, and untrusted user docs:
 * includes tables, task lists, strikethrough, autolinks, CommonMark emphasis, and
 * `htmlWhitelist()` (blocks `<script>`, `on*` handlers, and unsafe URLs).
 *
 * Example:
 * ```javascript
 * import { tinyMarkdownGfmSafe } from 'tinymarkdown/presets';
 * const html = tinyMarkdownGfmSafe('- [x] Ship PR #42 with <kbd>Cmd+K</kbd>').html();
 * ```
 */
export const tinyMarkdownGfmSafe: ParserInstance = /*#__PURE__*/ tinyMarkdown(...gfmSafePreset);

/**
 * Pre-configured TinyMarkdown parser instance with the trusted GFM preset (`gfmPreset`).
 *
 * @security **TRUSTED INPUT ONLY.** Includes `htmlUnrestricted` for trusted GitHub READMEs
 * and static sites. For untrusted user input (e.g. GitHub Issues & Pull Requests), use
 * `tinyMarkdownGfmSafe` or `tinyMarkdownQa` instead.
 *
 * Example:
 * ```javascript
 * import { tinyMarkdownGfm } from 'tinymarkdown/presets';
 * const html = tinyMarkdownGfm('<div align="center"><h1>My Repo</h1></div>').html();
 * ```
 */
export const tinyMarkdownGfm: ParserInstance = /*#__PURE__*/ tinyMarkdown(...gfmPreset);

/**
 * Pre-configured TinyMarkdown parser instance with the spec-aligned CommonMark preset
 * (`commonmarkPreset`, without the ~11 KB `htmlEntities` table).
 *
 * @security **TRUSTED INPUT ONLY.** Includes `htmlUnrestricted`. For untrusted user input,
 * use `tinyMarkdownGfmSafe` or `tinyMarkdownQa` instead.
 *
 * Example:
 * ```javascript
 * import { tinyMarkdownCommonmark } from 'tinymarkdown/presets';
 * const html = tinyMarkdownCommonmark('***Nested emphasis*** and <https://example.com>').html();
 * ```
 */
export const tinyMarkdownCommonmark: ParserInstance = /*#__PURE__*/ tinyMarkdown(...commonmarkPreset);

/**
 * Pre-configured TinyMarkdown parser instance with full CommonMark parity including
 * §2.5 HTML5 named & numeric entity decoding (`commonmarkWithFullEntitiesPreset`).
 *
 * @security **TRUSTED INPUT ONLY.** Includes `htmlUnrestricted` and the ~11 KB `htmlEntities`
 * table. For untrusted user input, use `tinyMarkdownGfmSafe` or `tinyMarkdownQa` instead.
 *
 * Example:
 * ```javascript
 * import { tinyMarkdownCommonmarkWithFullEntities } from 'tinymarkdown/presets';
 * const html = tinyMarkdownCommonmarkWithFullEntities('&copy; 2026 &mdash; TinyMarkdown').html();
 * ```
 */
export const tinyMarkdownCommonmarkWithFullEntities: ParserInstance =
  /*#__PURE__*/ tinyMarkdown(...commonmarkWithFullEntitiesPreset);

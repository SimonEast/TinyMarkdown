import type { Plugin, ParserInstance, PresetInstance } from '../types';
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
import { frontmatter } from '../modules/frontmatter';
import { footnotes } from '../modules/footnotes';
import { emojis } from '../modules/emojis';
import { headingIds } from '../modules/headingIds';
import { toc } from '../modules/toc';
import { containers } from '../modules/containers';
import { alerts } from '../modules/alerts';
import { attrs } from '../modules/attrs';
import { codeAnnotations } from '../modules/codeAnnotations';
import { codeGroups } from '../modules/codeGroups';
import { safeOutput } from '../modules/safeOutput';

/** Attaches `.plugins` to a callable parser instance so it is both callable and composable. */
function makePreset(plugins: readonly Plugin[]): PresetInstance {
  const frozen = Object.freeze(plugins);
  const instance = tinyMarkdown(...frozen) as PresetInstance;
  Object.defineProperty(instance, 'plugins', { value: frozen, enumerable: true });
  return instance;
}

// ============================================================================
// 1. Internal Base & Legacy v1.1 Plugin Arrays (@deprecated)
// ============================================================================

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
  /*#__PURE__*/ brs(),
];

const _basicPlugins: readonly Plugin[] = [
  headings,
  bold,
  italics,
  links,
  inlineCode,
];

const _standardPlugins: readonly Plugin[] = [
  ..._basicPlugins,
  lists,
  codeBlocks,
  blockquotes,
  images,
  referenceLinks,
  hr,
  /*#__PURE__*/ brs(),
];

const _qaPlugins: readonly Plugin[] = [
  ..._standardPlugins,
  tables,
  strikethrough,
  indentedCodeBlocks,
  /*#__PURE__*/ autolink(),
  typography,
  /*#__PURE__*/ htmlWhitelist(),
];

const _gfmSafePlugins: readonly Plugin[] = [
  ...standardWithEmphasis,
  tables,
  strikethrough,
  taskLists,
  /*#__PURE__*/ autolink(),
  indentedCodeBlocks,
  /*#__PURE__*/ htmlWhitelist(),
];

const _gfmPlugins: readonly Plugin[] = [
  ...standardWithEmphasis,
  tables,
  strikethrough,
  taskLists,
  /*#__PURE__*/ autolink(),
  indentedCodeBlocks,
  htmlUnrestricted,
];

const _commonmarkPlugins: readonly Plugin[] = [
  ...standardWithEmphasis,
  indentedCodeBlocks,
  /*#__PURE__*/ autolink({ emails: true, bareUrls: false }),
  htmlUnrestricted,
];

const _commonmarkFullPlugins: readonly Plugin[] = [
  ..._commonmarkPlugins,
  htmlEntities,
];

const _vitepressPlugins: readonly Plugin[] = [
  ...standardWithEmphasis,
  tables,
  strikethrough,
  taskLists,
  indentedCodeBlocks,
  /*#__PURE__*/ autolink(),
  htmlUnrestricted,
  /*#__PURE__*/ frontmatter(),
  footnotes,
  /*#__PURE__*/ emojis(),
  /*#__PURE__*/ headingIds({ anchor: { position: 'after' } }),
  /*#__PURE__*/ toc(),
  /*#__PURE__*/ containers(),
  /*#__PURE__*/ alerts(),
  /*#__PURE__*/ attrs(),
  /*#__PURE__*/ codeAnnotations(),
  /*#__PURE__*/ codeGroups(),
  /*#__PURE__*/ safeOutput({ targetBlank: true, noreferrer: true }),
];

// ============================================================================
// 2. Unified Single-Name Presets (Callable & Composable via `.plugins`)
// ============================================================================

/**
 * Basic Markdown preset for chat, comments, and notifications.
 * Includes: `headings`, `bold`, `italics`, `links`, `inlineCode`.
 *
 * Works both directly (`basic('# Hi').html()`) and composably (`tinyMarkdown(basic, tables)`).
 *
 * @security Safe for untrusted user input: raw HTML is escaped by default and unsafe URL schemes are blocked.
 */
export const basic: PresetInstance = /*#__PURE__*/ makePreset(_basicPlugins);

/**
 * Standard Markdown preset for articles, READMEs, and documentation.
 * Includes all `basic` modules plus: `lists`, `codeBlocks`, `blockquotes`, `images`,
 * `referenceLinks`, `hr`, `brs`.
 *
 * Works both directly (`standard('# Hi').html()`) and composably (`tinyMarkdown(standard, tables)`).
 *
 * @security Safe for untrusted user input: raw HTML is escaped by default and unsafe URL schemes are blocked.
 */
export const standard: PresetInstance = /*#__PURE__*/ makePreset(_standardPlugins);

/**
 * Q&A / forum Markdown preset (Stack Overflow style) for untrusted user posts.
 * Includes all `standard` modules plus: `tables`, `strikethrough`,
 * `indentedCodeBlocks`, `autolink()`, `typography`, and `htmlWhitelist()`.
 *
 * Works both directly (`qa('~~old~~').html()`) and composably (`tinyMarkdown(qa, footnotes)`).
 *
 * @security Safe for untrusted user input: unlisted HTML tags (e.g. `<script>`, `<iframe>`)
 * are escaped, event handlers are stripped, and unsafe URL schemes are blocked.
 */
export const qa: PresetInstance = /*#__PURE__*/ makePreset(_qaPlugins);

/**
 * Safe GitHub Flavored Markdown (GFM) preset designed for **GitHub Issues & Pull Requests**,
 * user comments, wikis, and untrusted user-authored documentation.
 *
 * Includes `standard` (swapping `bold` + `italics` for full CommonMark `emphasis`)
 * plus: `tables`, `strikethrough`, `taskLists`, `autolink()`, `indentedCodeBlocks`,
 * and `htmlWhitelist()`.
 *
 * Works both directly (`gfmSafe('- [x] Done').html()`) and composably (`tinyMarkdown(gfmSafe, math())`).
 *
 * @security Safe for untrusted user input: allows common formatting HTML (`<kbd>`, `<details>`,
 * `<summary>`, `<sub>`, `<sup>`, etc.) while escaping dangerous tags (`<script>`,
 * `<iframe>`, `<svg>`) and blocking `on*` handlers and unsafe URL schemes.
 */
export const gfmSafe: PresetInstance = /*#__PURE__*/ makePreset(_gfmSafePlugins);

/**
 * Full GitHub Flavored Markdown (GFM) preset for trusted GitHub READMEs, static sites,
 * and developer-authored documentation.
 *
 * Includes the same modules as `gfmSafe`, replacing `htmlWhitelist()` with
 * `htmlUnrestricted`. Does **not** include the ~7.6 KB `htmlEntities` table.
 *
 * Works both directly (`gfm('# Repo').html()`) and composably (`tinyMarkdown(gfm, math())`).
 *
 * @security **TRUSTED INPUT ONLY.** This preset includes `htmlUnrestricted`, which
 * passes arbitrary raw HTML (including `<script>` and event handlers) through verbatim.
 * For untrusted user input (such as GitHub Issues & Pull Requests, comments, or forums),
 * use `gfmSafe` or `qa` instead.
 */
export const gfm: PresetInstance = /*#__PURE__*/ makePreset(_gfmPlugins);

/**
 * Spec-aligned CommonMark preset without the ~7.6 KB HTML5 named entity table.
 *
 * Includes `standard` (swapping `bold` + `italics` for full CommonMark `emphasis`)
 * plus: `indentedCodeBlocks`, `autolink({ emails: true, bareUrls: false })`, and `htmlUnrestricted`.
 *
 * Works both directly (`commonmark('***hi***').html()`) and composably (`tinyMarkdown(commonmark, tables)`).
 *
 * @security **TRUSTED INPUT ONLY.** This preset includes `htmlUnrestricted`, which
 * passes arbitrary raw HTML through verbatim. For untrusted user input, use
 * `gfmSafe`, `qa`, or `standard` instead.
 */
export const commonmark: PresetInstance = /*#__PURE__*/ makePreset(_commonmarkPlugins);

/**
 * Full CommonMark parity preset including CommonMark §2.5 numeric and HTML5 named
 * entity decoding (`htmlEntities`) for spec comparison and benchmarks.
 *
 * Extends `commonmark` with `htmlEntities`. If you do not need full 2,125-entry
 * HTML5 named entity decoding, prefer `commonmark` to save ~7.6 KB gzip.
 *
 * Works both directly (`commonmarkFull('&copy;').html()`) and composably (`tinyMarkdown(commonmarkFull, tables)`).
 *
 * @security **TRUSTED INPUT ONLY.** This preset includes `htmlUnrestricted`, which
 * passes arbitrary raw HTML through verbatim. For untrusted user input, use
 * `gfmSafe` or `qa` instead.
 */
export const commonmarkFull: PresetInstance = /*#__PURE__*/ makePreset(_commonmarkFullPlugins);

/**
 * VitePress-compatible documentation preset enabling everything VitePress includes by default:
 * - Core/GFM: `headings`, `emphasis`, `links`, `referenceLinks`, `images`, `lists`, `taskLists`,
 *   `blockquotes`, `tables`, `strikethrough`, `hr`, `brs`, `inlineCode`, `codeBlocks`,
 *   `indentedCodeBlocks`, `autolink()`, `htmlUnrestricted`
 * - VitePress Extensions: `frontmatter()`, `footnotes`, `emojis()`,
 *   `headingIds({ anchor: { position: 'after' } })`, `toc()`, `containers()`, `alerts()`,
 *   `attrs()`, `codeAnnotations()`, `codeGroups()`, `safeOutput({ targetBlank: true, noreferrer: true })`
 *
 * Works both directly (`vitepress(md).html()`) and composably
 * (`tinyMarkdown(vitepress, math(), codeHighlight(...))`).
 *
 * @security **TRUSTED INPUT ONLY.** This preset includes `htmlUnrestricted` to match VitePress's
 * trusted-docs default. For untrusted user input, swap `htmlUnrestricted` for `htmlWhitelist()`
 * by composing the individual plugins or filtering `vitepress.plugins`.
 */
export const vitepress: PresetInstance = /*#__PURE__*/ makePreset(_vitepressPlugins);

// ============================================================================
// 3. Deprecated v1.1 Aliases (Zero Breaking Changes)
// ============================================================================

/** @deprecated Use `basic` directly (callable and composable via `tinyMarkdown(basic, ...)`). */
export const basicPreset: readonly Plugin[] = _basicPlugins;

/** @deprecated Use `standard` directly (callable and composable via `tinyMarkdown(standard, ...)`). */
export const standardPreset: readonly Plugin[] = _standardPlugins;

/** @deprecated Use `qa` directly (callable and composable via `tinyMarkdown(qa, ...)`). */
export const qaPreset: readonly Plugin[] = _qaPlugins;

/** @deprecated Use `gfmSafe` directly (callable and composable via `tinyMarkdown(gfmSafe, ...)`). */
export const gfmSafePreset: readonly Plugin[] = _gfmSafePlugins;

/** @deprecated Use `gfm` directly (callable and composable via `tinyMarkdown(gfm, ...)`). */
export const gfmPreset: readonly Plugin[] = _gfmPlugins;

/** @deprecated Use `commonmark` directly (callable and composable via `tinyMarkdown(commonmark, ...)`). */
export const commonmarkPreset: readonly Plugin[] = _commonmarkPlugins;

/** @deprecated Use `commonmarkFull` directly (callable and composable via `tinyMarkdown(commonmarkFull, ...)`). */
export const commonmarkWithFullEntitiesPreset: readonly Plugin[] = _commonmarkFullPlugins;

/** @deprecated Use `basic` instead. */
export const tinyMarkdownBasic: ParserInstance = basic;

/** @deprecated Use `standard` instead. */
export const tinyMarkdownStandard: ParserInstance = standard;

/** @deprecated Use `qa` instead. */
export const tinyMarkdownQa: ParserInstance = qa;

/** @deprecated Use `gfmSafe` instead. */
export const tinyMarkdownGfmSafe: ParserInstance = gfmSafe;

/** @deprecated Use `gfm` instead. */
export const tinyMarkdownGfm: ParserInstance = gfm;

/** @deprecated Use `commonmark` instead. */
export const tinyMarkdownCommonmark: ParserInstance = commonmark;

/** @deprecated Use `commonmarkFull` instead. */
export const tinyMarkdownCommonmarkWithFullEntities: ParserInstance = commonmarkFull;

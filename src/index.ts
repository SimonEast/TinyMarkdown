/**
 * TinyMarkdown
 * A lightweight, modular, universal Markdown parser and HTML renderer.
 */

export { tinyMarkdown } from './engine';
export { frontmatter, type FrontmatterOptions } from './modules/frontmatter';
export { codeBlocks } from './modules/codeBlocks';
export { codeAnnotations, type CodeAnnotationsOptions } from './modules/codeAnnotations';
export { codeGroups, type CodeGroupsOptions } from './modules/codeGroups';
export {
  codeHighlight,
  shikiHighlighter,
  prismHighlighter,
  type CodeHighlightFn,
  type CodeHighlightOptions,
  type ShikiHighlighterLike,
  type ShikiAdapterOptions,
  type PrismLike,
} from './modules/codeHighlight';
export { indentedCodeBlocks } from './modules/indentedCodeBlocks';
export { blockquotes } from './modules/blockquotes';
export { containers, type ContainersOptions } from './modules/containers';
export { alerts, type AlertsOptions } from './modules/alerts';
export { tables } from './modules/tables';
export { headerlessTables } from './modules/headerlessTables';
export { footnotes } from './modules/footnotes';
export { abbreviations } from './modules/abbreviations';
export { headings } from './modules/headings';
export {
  headingIds,
  type HeadingIdsOptions,
  type HeadingAnchorOptions,
} from './modules/headingIds';
export { toc, type TocOptions } from './modules/toc';
export { hr } from './modules/hr';
export { lists } from './modules/lists';
export { taskLists } from './modules/taskLists';
export { definitionLists } from './modules/definitionLists';
export { inlineCode } from './modules/inlineCode';
export { math, type MathOptions } from './modules/math';
export { htmlWhitelist, type HtmlWhitelistOptions } from './modules/htmlWhitelist';
export { htmlUnrestricted } from './modules/htmlUnrestricted';
export { markdownInHtml, type MarkdownInHtmlOptions } from './modules/markdownInHtml';
export { htmlEntities } from './modules/htmlEntities';
export { htmlEntitiesLite } from './modules/htmlEntitiesLite';
export { commonmarkSpec, type CommonMarkSpecOptions } from './modules/commonmarkSpec';
export { bold } from './modules/bold';
export { italics } from './modules/italics';
export { emphasis } from './modules/emphasis';
export { strikethrough } from './modules/strikethrough';
export { mark } from './modules/mark';
export { ins } from './modules/ins';
export { subSup } from './modules/subSup';
export { brs, type BrsOptions } from './modules/brs';
export { links } from './modules/links';
export { referenceLinks } from './modules/referenceLinks';
export { autolink, type AutolinkOptions } from './modules/autolink';
export { images } from './modules/images';
export { typography } from './modules/typography';
export { emojis, type EmojisOptions } from './modules/emojis';
export { attrs, classes, type AttrsOptions } from './modules/attrs';
export { safeOutput, type SafeOutputOptions } from './modules/safeOutput';
export { escapeHtml, escapeAttr, isSafeUrl } from './utils';
export {
  completePartialMarkdown,
  type CompletePartialMarkdownOptions,
  createMarkdownStream,
  type MarkdownStream,
  type MarkdownStreamOptions,
  type MarkdownStreamBlocks,
} from './streaming';
export {
  basic,
  standard,
  qa,
  gfmSafe,
  gfm,
  commonmark,
  commonmarkFull,
  vitepress,
  basicPreset,
  standardPreset,
  qaPreset,
  gfmSafePreset,
  gfmPreset,
  commonmarkPreset,
  commonmarkWithFullEntitiesPreset,
  tinyMarkdownBasic,
  tinyMarkdownStandard,
  tinyMarkdownQa,
  tinyMarkdownGfmSafe,
  tinyMarkdownGfm,
  tinyMarkdownCommonmark,
  tinyMarkdownCommonmarkWithFullEntities,
} from './presets';
export type {
  IRTuple,
  TagName,
  BlockContent,
  TagAttributes,
  HookPhase,
  Hook,
  BlockHook,
  InlineHook,
  RenderHook,
  Plugin,
  PluginFactory,
  PluginInput,
  ParserResult,
  ParserInstance,
  PresetInstance,
  ParseContext,
} from './types';

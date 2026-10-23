/**
 * TinyMarkdown
 * A lightweight, modular, universal Markdown parser and HTML renderer.
 */

export { tinyMarkdown } from './engine';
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
  ParserResult,
  ParserInstance,
} from './types';

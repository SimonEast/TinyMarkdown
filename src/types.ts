/**
 * Core type definitions for TinyMarkdown.
 */

/**
 * HTML tag name or sentinel identifier.
 * Opening containers: 'ul', 'ol', 'blockquote'
 * Closing containers: '/ul', '/ol', '/blockquote'
 * Leaf blocks: 'p', 'h1'-'h6', 'li', 'pre', 'hr'
 */
export type TagName = string;

/**
 * Text or inner content of an IR tuple. Undefined for opening container tags.
 */
export type BlockContent = string | undefined;

/**
 * Optional key-value HTML attributes for the tag.
 */
export type TagAttributes = Record<string, string | number | boolean> | undefined;

/**
 * Intermediate Representation (IR) tuple:
 * [0] tag: TagName
 * [1] content?: BlockContent
 * [2] attributes?: TagAttributes
 */
export type IRTuple = [
  tag: TagName,
  content?: BlockContent,
  attributes?: TagAttributes
];

/**
 * Pipeline lifecycle execution phases.
 */
export type HookPhase = 'block' | 'inline' | 'render';

/**
 * Block phase hook: transforms the IRTuple array.
 */
export interface BlockHook {
  phase: 'block';
  priority: number;
  transform: (blocks: IRTuple[]) => IRTuple[];
}

/**
 * Per-render parsing context provided to hooks for stashing sentinels
 * and accessing request-scoped data.
 */
export interface ParseContext {
  /**
   * Stores pre-escaped or trusted HTML in the request stash and returns
   * a non-colliding sentinel token (`\u001A${index}\u001A`).
   *
   * @param html - Pre-escaped or trusted HTML string
   * @returns Sentinel marker string
   */
  stash(html: string): string;

  /**
   * Retrieves a previously stashed HTML string by index.
   *
   * @param index - Index in the stash array
   * @returns Stashed HTML string or undefined
   */
  getStash(index: number): string | undefined;
}

/**
 * Inline phase hook: pure string transformation mapped across text-bearing block tuples.
 */
export interface InlineHook {
  phase: 'inline';
  priority: number;
  transform: (text: string, context: ParseContext) => string;
}

/**
 * Render phase hook: post-processing transformation on the serialized HTML string.
 */
export interface RenderHook {
  phase: 'render';
  priority: number;
  transform: (html: string) => string;
}

/**
 * Individual lifecycle hook entry.
 */
export type Hook = BlockHook | InlineHook | RenderHook;

/**
 * A TinyMarkdown plugin module is an array of one or more lifecycle hooks.
 */
export type Plugin = Hook[];

/**
 * Result returned by executing the configured parser on markdown input.
 */
export interface ParserResult {
  /** Returns the serialized HTML string. */
  html(): string;
  /** Alias for html(). */
  toString(): string;
  /** Read-only Intermediate Representation tuples. */
  readonly ir: readonly IRTuple[];
}

/**
 * Configured callable parser instance.
 */
export interface ParserInstance {
  /** Parse markdown string and return result object. */
  (markdown: string): ParserResult;
  /** Convenience method returning serialized HTML string directly. */
  render(markdown: string): string;
}

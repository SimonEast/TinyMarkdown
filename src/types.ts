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
 * [3] raw?: boolean (if true, bypasses Phase 3-5 inline escaping and processing)
 */
export type IRTuple = [
  tag: TagName,
  content?: BlockContent,
  attributes?: TagAttributes,
  raw?: boolean
];

/**
 * Pipeline lifecycle execution phases.
 */
export type HookPhase = 'block' | 'inline' | 'render';

/**
 * Block phase hook: transforms the IRTuple array.
 */
export interface BlockHook {
  /** Optional plugin identifier used for "last plugin wins" deduplication. */
  id?: string | symbol;
  phase: 'block';
  priority: number;
  transform: (blocks: IRTuple[], context: ParseContext) => IRTuple[];
}

/**
 * Per-render parsing context provided to hooks for stashing sentinels
 * and accessing request-scoped data across all lifecycle phases.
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
   * Restores any `\u001A${index}\u001A` stash sentinels in a string back to their
   * stashed values. Used by Phase-5 plugins (such as `links` and `images`) to
   * validate resolved URLs against `isSafeUrl()` before rendering.
   *
   * @param text - String potentially containing sentinel tokens
   * @returns String with sentinels replaced by their stashed content
   */
  unstash?(text: string): string;

  /**
   * Request-scoped shared data map for passing state between phases and hooks.
   */
  readonly data: Map<string | symbol, unknown>;

  /**
   * Normalized input string (CRLF -> LF, sentinels and outer blank lines stripped),
   * allowing block plugins to inspect exact blank-line separators when needed.
   */
  readonly raw?: string;

  /**
   * Flattened lifecycle hooks registered on the current parser instance,
   * enabling plugins (such as `commonmarkSpec`) to warn on incompatible pairings.
   */
  readonly hooks?: readonly Hook[];
}

/**
 * Inline phase hook: pure string transformation mapped across text-bearing block tuples.
 */
export interface InlineHook {
  /** Optional plugin identifier used for "last plugin wins" deduplication. */
  id?: string | symbol;
  phase: 'inline';
  priority: number;
  transform: (text: string, context: ParseContext) => string;
}

/**
 * Render phase hook: post-processing transformation on the serialized HTML string.
 */
export interface RenderHook {
  /** Optional plugin identifier used for "last plugin wins" deduplication. */
  id?: string | symbol;
  phase: 'render';
  priority: number;
  transform: (html: string, context: ParseContext) => string;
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
 * Zero-argument factory returning a {@link Plugin} (enables dual-callable plugins
 * such as `tinyMarkdown(brs)` and `tinyMarkdown(brs({ breaks: true }))`).
 */
export type PluginFactory = () => Plugin;

/**
 * Accepted plugin argument for `tinyMarkdown(...)`: a plugin module,
 * a zero-argument plugin factory, a preset instance carrying `.plugins`, or a
 * (possibly nested, readonly) array of plugins/factories/presets.
 */
export type PluginInput = Plugin | PluginFactory | PresetInstance | readonly PluginInput[];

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

/**
 * Pre-configured callable parser instance that also exposes its underlying
 * `.plugins` array so it can be composed directly inside `tinyMarkdown(preset, ...)`.
 */
export interface PresetInstance extends ParserInstance {
  /** Underlying plugin list used to build this preset. */
  readonly plugins: readonly PluginInput[];
}

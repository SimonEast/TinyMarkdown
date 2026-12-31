import type { Plugin } from '../types';

/**
 * Synchronous highlighter callback invoked for each decoded `<pre><code>` block.
 * Return either:
 * - Full `<pre ...>...</pre>` HTML (e.g. Shiki's `codeToHtml`), replacing the entire `<pre>` element, OR
 * - Inner `<code>` HTML (e.g. Prism / highlight.js), injected inside the `<pre><code>...</code></pre>` element.
 * Return `null` or `undefined` to fall back safely to the original escaped `<pre><code>` block.
 */
export type CodeHighlightFn = (code: string, lang: string) => string | null | undefined;

/**
 * Configuration options for the opt-in `codeHighlight` render plugin.
 */
export interface CodeHighlightOptions {
  /**
   * Synchronous highlighter callback (e.g. `shikiHighlighter(...)`, `prismHighlighter(...)`, or custom).
   *
   * @security **TRUSTED OUTPUT REQUIRED.** Highlighted HTML returned by this callback is inserted
   * verbatim into the rendered output. Ensure your highlighter (e.g. Shiki, Prism) escapes untrusted
   * source code tokens. On `null`/`undefined` or thrown errors, TinyMarkdown falls back to the
   * original HTML-escaped `<pre><code>` block.
   */
  highlight?: CodeHighlightFn;
  /**
   * Optional language alias map (e.g. `{ ts: 'typescript', sh: 'bash', yml: 'yaml' }`).
   */
  aliases?: Readonly<Record<string, string>>;
  /**
   * Optional default language used for `<pre><code>` blocks without a `language-*` class.
   */
  fallbackLang?: string;
  /**
   * Optional error handler invoked when `highlight()` throws (rendering never crashes).
   */
  onError?: (error: unknown, lang: string) => void;
}

/**
 * Minimal structural interface matching a pre-initialized Shiki `Highlighter` (`shiki` v1+).
 * TinyMarkdown never imports or bundles `shiki`; install it separately (`npm install shiki`).
 */
export interface ShikiHighlighterLike {
  /** Synchronously highlights `code` to a full `<pre class="shiki">...</pre>` HTML string. */
  codeToHtml(code: string, options: Record<string, unknown>): string;
  /** Optional list of loaded language IDs used to skip unloaded languages without throwing. */
  getLoadedLanguages?(): string[];
}

/**
 * Theme options forwarded to Shiki's `codeToHtml(code, { lang, ...options })`.
 */
export type ShikiAdapterOptions =
  | { theme: string; themes?: never; defaultColor?: string | false }
  | { themes: Record<string, string>; theme?: never; defaultColor?: string | false };

/**
 * Minimal structural interface matching Prism (`prismjs`).
 * TinyMarkdown never imports or bundles `prismjs`; install it separately (`npm install prismjs`).
 */
export interface PrismLike {
  /** Map of loaded language grammars keyed by language ID. */
  languages: Readonly<Record<string, unknown>>;
  /** Synchronously highlights `code` using `grammar` and returns inner `<code>` HTML. */
  highlight(code: string, grammar: unknown, language: string): string;
}

const hasOwn = (obj: object, key: string): boolean => Object.prototype.hasOwnProperty.call(obj, key);

/**
 * Sanitizes a language identifier to match `codeBlocks`'s `safeLang` hygiene (SEC-24).
 * Truncates at `&` before stripping disallowed characters so entity payloads yield a clean token.
 */
const sanitizeLang = (lang: string): string =>
  lang.split('&', 1)[0].replace(/[^a-zA-Z0-9_+#.;-]/g, '');

/**
 * Matches a `class="..."` or `class='...'` attribute inside `<code ...>`.
 *
 * Subpattern breakdown:
 * - (?:^|[ \t\n\f\r]): Attribute boundary using HTML5 ASCII whitespace.
 * - class=(?:"([^"]*)"|'([^']*)'): Captures double- or single-quoted class attribute value.
 */
const CLASS_ATTR_RE = /(?:^|[ \t\n\f\r])class=(?:"([^"]*)"|'([^']*)')/;

/**
 * Matches a `language-<id>` class token inside a `class` attribute value.
 *
 * Subpattern breakdown:
 * - (?:^|\s): Start of string or whitespace delimiter.
 * - language-([a-zA-Z0-9_+#.;-]+): Captures safe language identifier characters.
 * - (?=\s|$): Whitespace delimiter or end of string.
 */
const LANG_CLASS_RE = /(?:^|\s)language-([a-zA-Z0-9_+#.;-]+)(?=\s|$)/;

/**
 * Decodes HTML entities emitted by `escapeHtml()` back to raw source code.
 * Decodes `&amp;` LAST so double-escaped entities like `&amp;lt;` round-trip to `&lt;`.
 */
const decodeCodeEntities = (str: string): string =>
  str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&');

/**
 * Creates a synchronous highlighter callback wrapping a pre-initialized Shiki `Highlighter`.
 * Zero external dependencies — install `shiki` separately (`npm install shiki`).
 * Falls back safely (returns `null`) when `lang` is not in `getLoadedLanguages()` (if provided).
 *
 * @param highlighter - Pre-initialized Shiki highlighter instance (`await createHighlighter(...)`)
 * @param options - Single `theme` or dual `themes` options forwarded to `codeToHtml`
 */
export function shikiHighlighter(
  highlighter: ShikiHighlighterLike,
  options: ShikiAdapterOptions
): CodeHighlightFn {
  return (code, lang) => {
    if (
      typeof highlighter.getLoadedLanguages === 'function' &&
      !highlighter.getLoadedLanguages().includes(lang)
    ) {
      return null;
    }
    return highlighter.codeToHtml(code, { lang, ...options });
  };
}

/**
 * Creates a synchronous highlighter callback wrapping Prism (`prismjs`).
 * Zero external dependencies — install `prismjs` separately (`npm install prismjs`).
 * Uses own-property lookup to avoid prototype keys (`constructor`, `toString`, `__proto__`)
 * and returns `null` when the grammar is not loaded.
 *
 * @param prism - Imported Prism instance with loaded grammars
 */
export function prismHighlighter(prism: PrismLike): CodeHighlightFn {
  return (code, lang) => {
    if (!hasOwn(prism.languages, lang)) return null;
    const grammar = prism.languages[lang];
    return grammar ? prism.highlight(code, grammar, lang) : null;
  };
}

/**
 * Opt-in, zero-dependency syntax-highlighting connector plugin (`codeHighlight`).
 * Runs as a linear-time O(N) `render` hook (priority `50`, before `safeOutput` at `95`) that
 * finds `<pre><code>...</code></pre>` blocks, decodes their HTML-escaped source, invokes
 * `options.highlight(code, lang)`, and injects either inner `<code>` HTML (Prism/highlight.js)
 * or a full `<pre ...>...</pre>` replacement (Shiki).
 *
 * Never imports or bundles `shiki` or `prismjs` (`0 bytes` when unused).
 *
 * **Supported syntax:**
 * - Fenced and indented `<pre><code class="language-<lang>">...</code></pre>` blocks
 * - Plain `<pre><code>...</code></pre>` blocks when `fallbackLang` is provided
 * - Lossless HTML entity round-trip (`&lt;`, `&gt;`, `&quot;`, `&#39;`, `&apos;`, `&amp;`)
 * - Full `<pre ...>...</pre>` output (e.g. Shiki `codeToHtml`) and inner `<code>` HTML (e.g. Prism)
 * - Language alias mapping (`aliases`), safe fallback on `null`/`undefined` or thrown errors, and optional `onError`
 * - Zero-dependency convenience adapters: `shikiHighlighter()` and `prismHighlighter()`
 *
 * **Not supported:**
 * - Parsing fenced or indented code blocks from Markdown → use `codeBlocks` / `indentedCodeBlocks`
 * - Bundling syntax highlighters or grammars (install `shiki` or `prismjs` separately)
 * - Async highlighting inside `tinyMarkdown(...).html()` (initialize Shiki with `await createHighlighter(...)` beforehand)
 *
 * Shiki example (`npm install shiki` separately):
 * ```typescript
 * import { createHighlighter } from 'shiki';
 * import { tinyMarkdown, codeBlocks, codeHighlight, shikiHighlighter } from 'tinymkdown';
 *
 * const highlighter = await createHighlighter({ themes: ['github-dark'], langs: ['ts', 'js'] });
 * const md = tinyMarkdown(
 *   codeBlocks,
 *   codeHighlight({
 *     aliases: { ts: 'typescript' },
 *     highlight: shikiHighlighter(highlighter, { theme: 'github-dark' }),
 *   })
 * );
 * md('```ts\nconst x: number = 1;\n```').html();
 * ```
 *
 * Prism example (`npm install prismjs` separately):
 * ```typescript
 * import Prism from 'prismjs';
 * import 'prismjs/components/prism-typescript';
 * import { tinyMarkdown, codeBlocks, codeHighlight, prismHighlighter } from 'tinymkdown';
 *
 * const md = tinyMarkdown(
 *   codeBlocks,
 *   codeHighlight({
 *     aliases: { ts: 'typescript' },
 *     highlight: prismHighlighter(Prism),
 *   })
 * );
 * md('```ts\nconst x: number = 1;\n```').html();
 * ```
 *
 * @param options - Highlighter callback and optional alias/fallback/error configuration
 * @returns Configured TinyMarkdown Phase-6 render plugin
 */
export function codeHighlight(options: CodeHighlightOptions = {}): Plugin {
  const { highlight, aliases, fallbackLang, onError } = options;

  return [
    {
      id: 'codeHighlight',
      phase: 'render',
      priority: 50,
      transform: (html) => {
        if (!highlight || !html.includes('<pre>')) return html;

        const out: string[] = [];
        let cursor = 0;
        let pos = 0;

        while (pos < html.length) {
          // Step 1: Locate exact `<pre>` opening tag emitted by codeBlocks / indentedCodeBlocks
          const preStart = html.indexOf('<pre>', pos);
          if (preStart === -1) break;

          const afterPre = preStart + 5;
          if (!html.startsWith('<code', afterPre)) {
            pos = afterPre;
            continue;
          }

          const codeTagStart = afterPre + 5;
          const afterCodeName = html[codeTagStart];
          if (
            afterCodeName !== '>' &&
            afterCodeName !== ' ' &&
            afterCodeName !== '\t' &&
            afterCodeName !== '\n' &&
            afterCodeName !== '\f' &&
            afterCodeName !== '\r'
          ) {
            pos = codeTagStart;
            continue;
          }

          const codeTagEnd = html.indexOf('>', codeTagStart);
          if (codeTagEnd === -1) break;

          // Step 2: Locate closing `</code></pre>` (safe & O(N) because code block bodies are HTML-escaped)
          const closeIdx = html.indexOf('</code></pre>', codeTagEnd + 1);
          if (closeIdx === -1) break;

          const blockEnd = closeIdx + 13;
          const codeAttrs = html.slice(codeTagStart, codeTagEnd);
          const classMatch = codeAttrs.match(CLASS_ATTR_RE);
          const classVal = classMatch ? (classMatch[1] ?? classMatch[2] ?? '') : '';
          const langMatch = classVal.match(LANG_CLASS_RE);
          const rawLang = langMatch ? langMatch[1] : (fallbackLang ?? '');

          if (!rawLang) {
            pos = blockEnd;
            continue;
          }

          // Step 3: Resolve alias safely (own-property only) and enforce `safeLang` hygiene
          let mappedLang = rawLang;
          if (aliases) {
            if (hasOwn(aliases, rawLang)) {
              mappedLang = aliases[rawLang];
            } else {
              const lower = rawLang.toLowerCase();
              if (hasOwn(aliases, lower)) mappedLang = aliases[lower];
            }
          }
          const safeLang = sanitizeLang(mappedLang);
          if (!safeLang) {
            pos = blockEnd;
            continue;
          }

          // Step 4: Decode HTML entities back to raw source and invoke highlighter safely
          const code = decodeCodeEntities(html.slice(codeTagEnd + 1, closeIdx));
          let highlighted: string | null | undefined;
          try {
            highlighted = highlight(code, safeLang);
          } catch (err) {
            onError?.(err, safeLang);
            pos = blockEnd;
            continue;
          }

          if (highlighted == null) {
            pos = blockEnd;
            continue;
          }

          // Step 5: Emit full `<pre ...>` replacement (Shiki) or inject inner `<code>` HTML (Prism)
          out.push(html.slice(cursor, preStart));
          if (/^<pre[\s>]/i.test(highlighted.trimStart())) {
            out.push(highlighted);
          } else {
            const openCode = codeAttrs ? `<code${codeAttrs}>` : `<code class="language-${safeLang}">`;
            out.push(`<pre>${openCode}${highlighted}</code></pre>`);
          }
          cursor = blockEnd;
          pos = blockEnd;
        }

        if (out.length === 0) return html;
        out.push(html.slice(cursor));
        return out.join('');
      },
    },
  ];
}

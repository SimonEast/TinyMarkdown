import type { IRTuple, ParseContext, Plugin } from '../types';
import { escapeHtml } from '../utils';

/**
 * Default GitHub / Obsidian alert types enabled when `options.types` is omitted.
 */
const DEFAULT_ALERT_TYPES: readonly string[] = ['note', 'tip', 'important', 'warning', 'caution'];

/**
 * Strict allowlist for CSS class prefixes and alert type identifiers.
 *
 * Subpattern breakdown:
 * - ^: Anchors to start of identifier.
 * - [a-z0-9-]+: One or more lowercase ASCII letters, digits, or hyphens (rejects quotes, spaces, angle brackets, and uppercase).
 * - $: Anchors to end of identifier.
 */
const SAFE_IDENT_REGEX = /^[a-z0-9-]+$/;

/**
 * Matches a GitHub / Obsidian alert marker line (`[!TYPE]` with optional custom title).
 *
 * Strictly anchored at `^` and `$` with disjoint groups to guarantee O(N) linear time
 * and zero catastrophic backtracking (ReDoS safe per docs/SECURITY.md Invariant #5):
 *
 * Subpattern breakdown:
 * - ^ {0,3}: Allows 0 to 3 leading ASCII spaces after `>` stripping (4+ spaces is indented code).
 * - \[!([a-zA-Z0-9-]+)\]: Group 1 — alert type identifier inside `[!...]` (disjoint from `]`).
 * - (?:[ \t]+(.*))?$: Optional horizontal whitespace followed by Group 2 — optional custom title text through end of line.
 */
const ALERT_MARKER_REGEX = /^ {0,3}\[!([a-zA-Z0-9-]+)\](?:[ \t]+(.*))?$/;

/**
 * Configuration options for the `alerts` callout plugin.
 */
export type AlertsOptions = {
  /**
   * Allowed alert types (matched case-insensitively in Markdown, normalized to lowercase in CSS classes).
   * Entries not matching `/^[a-z0-9-]+$/` after lowercasing are ignored.
   * Default: `['note', 'tip', 'important', 'warning', 'caution']`
   */
  types?: readonly string[];
  /**
   * CSS class prefix for the wrapper (`<prefix> <prefix>-<type>`) and title (`<prefix>-title`).
   * Must match `/^[a-z0-9-]+$/`; falls back to `'markdown-alert'` if invalid.
   * Default: `'markdown-alert'`
   */
  classPrefix?: string;
  /**
   * Custom default titles keyed by alert type (case-insensitive lookup).
   * Overridden by an inline custom title on the marker line (`> [!TIP] Pro Tip`).
   * Falls back to capitalizing the first letter of the alert type.
   */
  titles?: Readonly<Record<string, string>>;
};

/**
 * Opt-in GitHub / Obsidian callout alerts plugin module.
 * Transforms matching `blockquote` containers starting with `[!TYPE]` into GitHub-style
 * `<div class="markdown-alert markdown-alert-<type>">` callouts with a safely escaped
 * `<p class="markdown-alert-title">` header, while leaving ordinary blockquotes untouched.
 * Requires the `blockquotes` module to produce `blockquote` IR containers.
 *
 * **Supported syntax:**
 * - Default GitHub alert types (case-insensitive): `> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`, `> [!CAUTION]`
 * - Optional custom title on the marker line: `> [!TIP] Pro Tip` (HTML-escaped as plain text)
 * - Multi-paragraph alert bodies, blank `>` lines after the marker, title-only alerts, and inner blocks (lists, headings, fenced code blocks) + inline formatting
 * - Nested blockquotes inside alerts and alerts nested inside blockquotes or other alerts
 * - Configurable `types`, `classPrefix`, and `titles` via `alerts(options)`
 *
 * **Not supported:**
 * - Standalone usage without `blockquotes` enabled (requires `blockquotes` to parse `>` containers)
 * - Obsidian foldable callout suffixes (`> [!NOTE]+` / `> [!NOTE]-`) or inline Markdown formatting inside the alert title
 * - Built-in SVG icons or CSS stylesheets (emits semantic GitHub-compatible class names for host styling)
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, blockquotes, alerts } from 'tinymkdown';
 * const md = tinyMarkdown(blockquotes, alerts());
 * md('> [!NOTE]\n> Useful information.').html();
 * // '<div class="markdown-alert markdown-alert-note">\n<p class="markdown-alert-title">Note</p>\n<p>Useful information.</p>\n</div>'
 * ```
 *
 * @param options - Optional alert types, CSS class prefix, and default title overrides
 * @returns Configured TinyMarkdown plugin
 */
export function alerts(options: AlertsOptions = {}): Plugin {
  // Step 1: Validate and normalize classPrefix and allowed alert types against strict [a-z0-9-]+ allowlist
  const prefix =
    typeof options.classPrefix === 'string' && SAFE_IDENT_REGEX.test(options.classPrefix)
      ? options.classPrefix
      : 'markdown-alert';

  const allowedTypes = new Set<string>();
  const rawTypes = options.types ?? DEFAULT_ALERT_TYPES;
  for (const t of rawTypes) {
    const normalized = String(t).toLowerCase();
    if (SAFE_IDENT_REGEX.test(normalized)) {
      allowedTypes.add(normalized);
    }
  }

  // Step 2: Build prototype-safe Map for custom default titles (lowercase keys)
  const customTitles = new Map<string, string>();
  if (options.titles) {
    for (const [key, val] of Object.entries(options.titles)) {
      const normalized = key.toLowerCase();
      if (SAFE_IDENT_REGEX.test(normalized)) {
        customTitles.set(normalized, String(val));
      }
    }
  }

  return [
    {
      id: 'alerts',
      phase: 'block',
      // Runs at 28.5: after `blockquotes` (25) and post-blockquote `codeBlocks` (28),
      // and before `headings` (30), `hr` (35), `tables` (40), and `lists` (50) so inner blocks parse cleanly.
      priority: 28.5,
      transform: (blocks: IRTuple[], context: ParseContext): IRTuple[] => {
        if (allowedTypes.size === 0 || !blocks.some(([tag]) => tag === 'blockquote')) {
          return blocks;
        }

        const out: IRTuple[] = [];
        // Explicit iterative stack tracks whether each open `blockquote` was promoted to an alert `div`
        const isAlertStack: boolean[] = [];

        for (let i = 0; i < blocks.length; i++) {
          const block = blocks[i];
          const [tag, content] = block;

          if (tag === 'blockquote' && content === undefined) {
            const next = blocks[i + 1];
            if (next && next[0] === 'p' && !next[3] && typeof next[1] === 'string') {
              const nextContent = next[1];
              const nlIdx = nextContent.indexOf('\n');
              const firstLine = nlIdx === -1 ? nextContent : nextContent.slice(0, nlIdx);
              const match = firstLine.match(ALERT_MARKER_REGEX);

              if (match) {
                const type = match[1].toLowerCase();
                if (allowedTypes.has(type)) {
                  const inlineTitle = match[2]?.trim();
                  const rawTitle =
                    inlineTitle ||
                    customTitles.get(type) ||
                    type[0].toUpperCase() + type.slice(1);

                  // Security: strip sentinel char, HTML-escape, and stash with isRaw=true so
                  // neither downstream block hooks (#, -, ---) nor Phase-3/5 inline hooks can mutate it.
                  const safeTitle = context.stash(escapeHtml(rawTitle.replace(/\u001A/g, '')));

                  out.push(['div', undefined, { class: `${prefix} ${prefix}-${type}` }]);
                  out.push(['p', safeTitle, { class: `${prefix}-title` }, true]);

                  const rest = nlIdx === -1 ? '' : nextContent.slice(nlIdx + 1);
                  if (rest.length > 0) {
                    out.push(['p', rest]);
                  }

                  isAlertStack.push(true);
                  i++; // Consume the matched first paragraph tuple
                  continue;
                }
              }
            }

            isAlertStack.push(false);
            out.push(block);
          } else if (tag === '/blockquote') {
            out.push(isAlertStack.pop() ? ['/div'] : block);
          } else {
            out.push(block);
          }
        }

        return out;
      },
    },
  ];
}

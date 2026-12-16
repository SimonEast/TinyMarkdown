import type { Plugin } from '../types';
import { isEscaped } from '../utils';

/**
 * Matches any HTML tag (opening, closing, self-closing, void) or HTML comment.
 * Requires tag names to start with an ASCII letter to avoid misinterpreting
 * mathematical comparisons (e.g. `x < y`) as HTML tags.
 *
 * Subpattern breakdown:
 * - <: Matches opening delimiter.
 * - (?:...): Non-capturing alternatives:
 *   - !--[\s\S]*?--: Matches an HTML comment (`<!-- ... -->`).
 *   - |: Alternative branch for HTML elements.
 *   - \/?: Optional leading slash for closing tags (e.g. `</div>`).
 *   - [a-zA-Z][a-zA-Z0-9-]*: Matches tag name (standard HTML5 elements and Web Components).
 *   - (?:\s+[^>]*)?: Matches optional attribute string.
 *   - \/?: Matches optional self-closing slash (e.g. `<img />`).
 * - >: Matches closing delimiter.
 * - g: Global flag.
 */
const HTML_ANY_TAG_REGEX =
  /<(?:!--[\s\S]*?--|\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s+[^>]*)?\/?)>/g;

/**
 * HTML Unrestricted plugin module.
 * Stashes ALL raw HTML tags, attributes, and comments via sentinels in Phase 3,
 * allowing them to completely bypass Phase 4 base escaping.
 *
 * Intended for trusted environments (headless CMS, documentation preview, etc.)
 * where authors require unconstrained HTML embedding (including `<script>`, `<iframe>`,
 * `<style>`, Web Components, and event handlers).
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, htmlUnrestricted } from 'tinymarkdown';
 * const md = tinyMarkdown(htmlUnrestricted);
 * md('<div class="box"><script>alert(1)</script></div>').html();
 * ```
 */
export const htmlUnrestricted: Plugin = [
  {
    phase: 'inline',
    priority: 15, // Runs after inlineCode (10) so backtick code spans stay protected
    transform: (text, context) =>
      text.replace(HTML_ANY_TAG_REGEX, (match, offset: number) =>
        // Respect backslash-escaped opening `<` (SEC-11): leave for priority-20 + Phase-4 escaping
        isEscaped(text, offset) ? match : context.stash(match)
      ),
  },
];

import { escapeAttr, escapeHtml } from '../utils';

/**
 * Shared Symbol under `context.data` storing heading entries collected by `headingIds`
 * so `toc` can reuse exact generated IDs and clean heading text without anchor symbols.
 */
export const HEADING_IDS_KEY = Symbol.for('tinymarkdown.headingIds');

/** Metadata for a single rendered heading element. */
export interface HeadingEntry {
  level: number;
  id: string;
  /** Plain, entity-decoded heading text (without inline HTML tags or anchor symbols). */
  text: string;
}

/** Basic HTML entities emitted by Phase-4 `escapeHtml` / `escapeAttr`. */
const ENTITY_MAP: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  '#39': "'",
  apos: "'",
};

/** Strips HTML tags in strict O(N) time (`[^<>]*` cannot backtrack across `<`). */
const HTML_TAG_REGEX = /<[^<>]*>/g;

/** Single-pass decoder for basic HTML entities (avoids double-decoding `&amp;lt;`). */
const BASIC_ENTITY_REGEX = /&(amp|lt|gt|quot|#39|apos);/g;

/** Extracts an existing double-quoted `id` attribute from an opening heading tag. */
const EXISTING_ID_REGEX = /(?:^|\s)id="([^"]*)"/i;

/** Strips leading and trailing `-` characters in strict O(N) time. */
function trimHyphens(str: string): string {
  let start = 0;
  let end = str.length;
  while (start < end && str[start] === '-') start++;
  while (end > start && str[end - 1] === '-') end--;
  return str.slice(start, end);
}

/**
 * Strips inline HTML tags and decodes basic HTML entities in a single pass
 * to obtain plain heading text for slugification and TOC labels.
 */
export function extractHeadingText(innerHtml: string): string {
  // Bounded iterative strip so nested tags such as `<scr<b>ipt>` cannot reassemble `<script>`
  // while remaining strictly O(N) on pathological `'<'.repeat(N) + '>'.repeat(N)` inputs.
  let cleaned = innerHtml;
  for (let pass = 0; pass < 16; pass++) {
    const next = cleaned.replace(HTML_TAG_REGEX, '');
    if (next === cleaned) break;
    cleaned = next;
  }
  return cleaned
    .replace(BASIC_ENTITY_REGEX, (_, name: string) => ENTITY_MAP[name])
    .trim();
}

/**
 * Default GitHub-style URL-safe slug generator (`[a-z0-9-]`).
 * Normalizes accented Latin characters (NFKD), strips punctuation, and collapses
 * whitespace/underscores/hyphens into single hyphens. Falls back to `'section'` when empty.
 */
export function defaultSlugify(text: string): string {
  const cleaned = text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s_-]/g, '')
    .replace(/[\s_-]+/g, '-');
  return trimHyphens(cleaned) || 'section';
}

/**
 * Sanitizes any slug string (including output from a custom `slugify` callback)
 * to strict URL-safe `[a-z0-9-]` characters with `'section'` fallback.
 */
export function sanitizeSlug(raw: string): string {
  const cleaned = String(raw)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-');
  return trimHyphens(cleaned) || 'section';
}

/**
 * Sanitizes an optional heading ID prefix to strict `[a-z0-9-]` characters.
 */
export function sanitizePrefix(prefix?: string): string {
  return prefix ? String(prefix).toLowerCase().replace(/[^a-z0-9-]/g, '') : '';
}

/**
 * Allocates a unique heading ID using `-1`, `-2`, ... suffixes on collisions.
 * Uses `Set` and `Map` to remain immune to prototype-key collisions (`__proto__`, `constructor`).
 */
export function allocateUniqueId(
  baseSlug: string,
  prefix: string,
  usedIds: Set<string>,
  baseCounts: Map<string, number>
): string {
  const base = `${prefix}${baseSlug}`;
  let candidate = base;
  if (usedIds.has(candidate)) {
    let count = baseCounts.get(base) ?? 1;
    while (usedIds.has(`${base}-${count}`)) {
      count++;
    }
    candidate = `${base}-${count}`;
    baseCounts.set(base, count + 1);
  } else {
    baseCounts.set(base, 1);
  }
  usedIds.add(candidate);
  return candidate;
}

/**
 * Escapes an attribute value safely for both HTML and double-quoted attribute contexts
 * (escaping `&`, `<`, `>` first, then `"` to avoid double-encoding `&quot;`).
 */
export function escapeSafeAttr(value: string): string {
  return escapeAttr(escapeHtml(value));
}

export interface ScannedHeading {
  level: number;
  attrs: string;
  inner: string;
  existingId: string | undefined;
}

/**
 * Scans rendered HTML for `<h1>`–`<h6>` elements in strict O(N) linear time
 * and applies an optional per-heading transformation callback.
 *
 * Complexity guarantee:
 * - Opening tag regex uses `[^<>]*` so unclosed `<h1` tags never backtrack across subsequent tags.
 * - Each closing `</hN>` miss marks `noClose[level] = true` so `indexOf` runs at most once per
 *   unclosed level across the entire document.
 * - After each matched heading, `lastIndex` advances past `</hN>`, visiting every character at most once.
 */
export function transformHeadings(
  html: string,
  visitor: (heading: ScannedHeading) => { attrs: string; inner: string } | null
): string {
  if (!html.includes('<h') && !html.includes('<H')) return html;

  const openRegex = /<h([1-6])(?=[ >])([^<>]*)>/gi;
  const noClose = [false, false, false, false, false, false, false];
  const out: string[] = [];
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = openRegex.exec(html)) !== null) {
    const level = Number(match[1]);
    if (noClose[level]) continue;

    const openEnd = match.index + match[0].length;
    const closeTag = `</h${level}>`;
    const closeIdx = html.indexOf(closeTag, openEnd);
    if (closeIdx === -1) {
      noClose[level] = true;
      continue;
    }

    const attrs = match[2];
    const inner = html.slice(openEnd, closeIdx);
    const existingId = EXISTING_ID_REGEX.exec(attrs)?.[1];

    const updated = visitor({ level, attrs, inner, existingId });
    if (updated) {
      out.push(html.slice(cursor, match.index));
      out.push(`<h${level}${updated.attrs}>${updated.inner}${closeTag}`);
      cursor = closeIdx + closeTag.length;
    }

    openRegex.lastIndex = closeIdx + closeTag.length;
  }

  if (out.length === 0) return html;
  out.push(html.slice(cursor));
  return out.join('');
}

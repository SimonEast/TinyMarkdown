import type { IRTuple, ParseContext, Plugin } from '../types';
import { escapeHtml, recoverRawGap } from '../utils';

/**
 * Configuration options for the opt-in `codeGroups` plugin module.
 */
export interface CodeGroupsOptions {
  /**
   * Prefix applied to radio input `id` and `name` attributes to prevent DOM clobbering
   * (e.g. `vp-cg-0` and `vp-cg-0-0`).
   * Must match `/^[a-zA-Z0-9_-]+$/`; falls back to `'vp-cg-'` if invalid or empty.
   * Defaults to `'vp-cg-'`.
   */
  idPrefix?: string;
}

/** Strict allowlist pattern for radio `id`/`name` prefixes to prevent DOM clobbering and attribute injection. */
const SAFE_PREFIX_REGEX = /^[a-zA-Z0-9_-]+$/;

/**
 * Matches a VitePress code-group opening fence (`::: code-group`).
 *
 * Subpattern breakdown:
 * - ^ {0,3}: 0 to 3 leading ASCII spaces (4+ spaces are indented code).
 * - (:{3,}): 3 or more colons defining the opening fence run length (supports `::::` nesting).
 * - [ \t]*code-group: Optional horizontal whitespace followed by `code-group` (case-insensitive).
 * - [ \t]*$: Optional trailing horizontal whitespace.
 */
const OPEN_GROUP_REGEX = /^ {0,3}(:{3,})[ \t]*code-group[ \t]*$/i;

/**
 * Matches a code-group closing fence (`:::`).
 *
 * Subpattern breakdown:
 * - ^ {0,3}: 0 to 3 leading ASCII spaces.
 * - (:{3,}): 3 or more colons; closes the open group when length >= its opening fence.
 * - [ \t]*$: Optional trailing horizontal whitespace.
 */
const CLOSE_GROUP_REGEX = /^ {0,3}(:{3,})[ \t]*$/;

/**
 * Matches a fenced code block opening line inside a code group (CommonMark §4.5).
 *
 * Subpattern breakdown:
 * - ^( {0,3}): 0 to 3 leading ASCII spaces (captured to preserve indentation).
 * - (`{3,}|~{3,}): 3 or more backticks or tildes.
 * - [ \t]*(.*)$: Optional horizontal whitespace followed by the info string.
 */
const OPEN_CODE_FENCE_REGEX = /^( {0,3})(`{3,}|~{3,})[ \t]*(.*)$/;

/**
 * Matches a fenced code block closing line inside a code group.
 *
 * Subpattern breakdown:
 * - ^ {0,3}: 0 to 3 leading ASCII spaces.
 * - (`{3,}|~{3,}): 3 or more backticks or tildes.
 * - [ \t]*$: Optional trailing horizontal whitespace.
 */
const CLOSE_CODE_FENCE_REGEX = /^ {0,3}(`{3,}|~{3,})[ \t]*$/;

interface CodeTab {
  label: string;
  markdown: string;
}

/**
 * Extracts a bracketed `[title]` tab label from a fenced code block info string in linear O(N) time.
 * Falls back to the first language token or `Tab N` when omitted or blank, and strips `[title]`
 * from the info string so inner `codeAnnotations`/`codeBlocks` do not emit a duplicate title bar.
 */
function parseInfoString(info: string, tabNumber: number): { label: string; cleanedInfo: string } {
  const openIdx = info.indexOf('[');
  if (openIdx !== -1) {
    const closeIdx = info.indexOf(']', openIdx + 1);
    if (closeIdx !== -1) {
      const bracketLabel = info.slice(openIdx + 1, closeIdx).trim();
      const cleaned = (info.slice(0, openIdx) + ' ' + info.slice(closeIdx + 1)).trim();
      if (bracketLabel) {
        return { label: bracketLabel, cleanedInfo: cleaned };
      }
      const fallbackLang = cleaned.split(/\s+/, 1)[0];
      return { label: fallbackLang || `Tab ${tabNumber}`, cleanedInfo: cleaned };
    }
  }
  const trimmed = info.trim();
  const lang = trimmed.split(/\s+/, 1)[0];
  return { label: lang || `Tab ${tabNumber}`, cleanedInfo: trimmed };
}

/**
 * Emits accessible, zero-JS CSS radio-tabbed IR tuples for a completed code group.
 * Uses `raw: true` with `escapeHtml(label)` on `<label>` elements so untrusted tab text
 * cannot inject HTML or be mutated by Phase 3–5 inline plugins.
 */
function emitCodeGroup(out: IRTuple[], tabs: CodeTab[], prefix: string, groupIdx: number): void {
  if (tabs.length === 0) return;

  const groupName = `${prefix}${groupIdx}`;
  out.push(['div', undefined, { class: 'vp-code-group' }]);

  // Emit scoped radio inputs (first tab checked by default)
  tabs.forEach((_, idx) => {
    const attrs: Record<string, string> = {
      type: 'radio',
      name: groupName,
      id: `${groupName}-${idx}`,
      class: 'vp-code-group-radio',
    };
    if (idx === 0) attrs.checked = 'checked';
    out.push(['input', undefined, attrs]);
  });

  // Emit tab labels strip
  out.push(['div', undefined, { class: 'tabs' }]);
  tabs.forEach((tab, idx) => {
    out.push(['label', escapeHtml(tab.label), { for: `${groupName}-${idx}` }, true]);
  });
  out.push(['/div']);

  // Emit code block panels (inner `p` tuples are parsed by `codeBlocks`/`codeAnnotations` at priority 19–20)
  out.push(['div', undefined, { class: 'blocks' }]);
  for (const tab of tabs) {
    out.push(['div', undefined, { class: 'vp-code-group-panel' }]);
    out.push(['p', tab.markdown]);
    out.push(['/div']);
  }
  out.push(['/div']);

  out.push(['/div']);
}

/**
 * Linear-time O(N) block transform scanning `p` tuples for `::: code-group ... :::` blocks.
 */
function parseCodeGroups(blocks: IRTuple[], context: ParseContext | undefined, prefix: string): IRTuple[] {
  const out: IRTuple[] = [];
  const raw = context?.raw;
  let rawPos = 0;

  let groupCount = 0;
  let inGroup = false;
  let groupFenceLen = 0;
  let tabs: CodeTab[] = [];

  let inCodeFence = false;
  let codeFenceChar = '';
  let codeFenceLen = 0;
  let currentLabel = '';
  let currentTabLines: string[] = [];

  const flushTab = () => {
    if (inCodeFence) {
      // Auto-close unclosed inner fenced code block cleanly inside the group
      currentTabLines.push(codeFenceChar.repeat(codeFenceLen));
      tabs.push({ label: currentLabel, markdown: currentTabLines.join('\n') });
      inCodeFence = false;
      codeFenceChar = '';
      codeFenceLen = 0;
      currentLabel = '';
      currentTabLines = [];
    }
  };

  const flushGroup = () => {
    flushTab();
    emitCodeGroup(out, tabs, prefix, groupCount++);
    inGroup = false;
    groupFenceLen = 0;
    tabs = [];
  };

  for (const block of blocks) {
    const [tag, content] = block;
    if (tag !== 'p' || typeof content !== 'string') {
      if (inGroup) flushGroup();
      out.push(block);
      continue;
    }

    // Fast path: skip line splitting when outside a group and no `:` delimiter is present
    if (!inGroup && !content.includes(':')) {
      if (raw !== undefined) {
        [, rawPos] = recoverRawGap(raw, content, rawPos, false);
      }
      out.push(block);
      continue;
    }

    // Step 1: Recover blank/whitespace-only gap lines when inside an open inner code fence
    let gapLines: string[];
    [gapLines, rawPos] = recoverRawGap(raw, content, rawPos, inCodeFence);
    if (inCodeFence) {
      currentTabLines.push(...gapLines);
    }

    // Step 2: Scan lines for group open/close and inner fenced code blocks
    const lines = content.split('\n');
    let currentP: string[] = [];

    const flushP = () => {
      if (currentP.length > 0) {
        out.push(['p', currentP.join('\n')]);
        currentP = [];
      }
    };

    for (const line of lines) {
      if (!inGroup) {
        const openGroup = line.match(OPEN_GROUP_REGEX);
        if (openGroup) {
          flushP();
          inGroup = true;
          groupFenceLen = openGroup[1].length;
          tabs = [];
        } else {
          currentP.push(line);
        }
        continue;
      }

      if (inCodeFence) {
        const closeCode = line.match(CLOSE_CODE_FENCE_REGEX);
        if (closeCode && closeCode[1][0] === codeFenceChar && closeCode[1].length >= codeFenceLen) {
          currentTabLines.push(line);
          tabs.push({ label: currentLabel, markdown: currentTabLines.join('\n') });
          inCodeFence = false;
          codeFenceChar = '';
          codeFenceLen = 0;
          currentLabel = '';
          currentTabLines = [];
        } else {
          currentTabLines.push(line);
        }
        continue;
      }

      // Inside group, outside inner code fence: check closing group fence first
      const closeGroup = line.match(CLOSE_GROUP_REGEX);
      if (closeGroup && closeGroup[1].length >= groupFenceLen) {
        flushGroup();
        continue;
      }

      // Check opening of an inner fenced code block
      const openCode = line.match(OPEN_CODE_FENCE_REGEX);
      if (openCode && !(openCode[2][0] === '`' && openCode[3].includes('`'))) {
        inCodeFence = true;
        codeFenceChar = openCode[2][0];
        codeFenceLen = openCode[2].length;
        const { label, cleanedInfo } = parseInfoString(openCode[3], tabs.length + 1);
        currentLabel = label;
        const rebuiltOpen = `${openCode[1]}${openCode[2]}${cleanedInfo ? ` ${cleanedInfo}` : ''}`;
        currentTabLines = [rebuiltOpen];
      }
    }

    if (!inGroup && currentP.length === lines.length) {
      out.push(block);
    } else if (!inGroup) {
      flushP();
    }
  }

  // Step 3: Auto-close unclosed code group at EOF
  if (inGroup) flushGroup();

  return out;
}

/**
 * VitePress-style zero-JS tabbed code groups plugin module (`::: code-group ... :::`).
 * Converts fenced code blocks inside a `::: code-group` container into accessible,
 * CSS-only radio-tabbed HTML (`<div class="vp-code-group">`) requiring zero client-side JavaScript.
 *
 * Runs at block priority 16 (before `codeAnnotations` at 19, `codeBlocks` at 20, and
 * `containers` at 22) so inner fenced code blocks are parsed normally and can compose
 * with syntax highlighters such as `codeHighlight`.
 *
 * **Supported syntax:**
 * - `::: code-group ... :::` containers containing one or more fenced code blocks (```` ``` ```` or `~~~`)
 * - Longer fences (`:::: code-group ... ::::`) for nesting literal `:::` blocks inside a code group
 * - Bracketed tab labels in info strings: ```` ```js [config.js] ```` → tab label `config.js` (HTML-escaped)
 * - Automatic fallback labels: language token (e.g. `ts`) when `[title]` is omitted, or `Tab N` when neither is present
 * - Strips `[title]` from the inner fenced code block info string to avoid duplicate title bars
 * - Blank lines between or inside inner fenced code blocks
 * - Auto-closing unclosed `::: code-group` blocks and unclosed inner code fences cleanly at EOF/boundary
 * - Optional `idPrefix` configuration (validated against `/^[a-zA-Z0-9_-]+$/`, default `'vp-cg-'`) for DOM-clobbering-safe radio IDs
 *
 * **Not supported:**
 * - Client-side JS tab switching or persistent tab synchronization across groups (pure CSS radio tabs only)
 * - Standalone `::: info` / `::: tip` / `::: warning` / `::: danger` / `::: details` callout containers → use `containers`
 * - Fenced code blocks outside a `code-group` → use `codeBlocks`
 * - 4-space or tab-indented code blocks inside a group → use `indentedCodeBlocks`
 * - Inline Markdown formatting inside tab labels (labels are intentionally HTML-escaped as plain text for XSS safety)
 * - More than 10 tabs in the bundled `demo/styles.css` stylesheet (add extra `:nth-of-type` rules if needed)
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, codeGroups, codeBlocks } from 'tinymkdown';
 * const md = tinyMarkdown(codeGroups(), codeBlocks);
 * md('::: code-group\n```sh [npm]\nnpm i\n```\n```sh [pnpm]\npnpm i\n```\n:::').html();
 * ```
 *
 * @param options - Optional configuration (`idPrefix`)
 * @returns Configured TinyMarkdown plugin
 */
export function codeGroups(options: CodeGroupsOptions = {}): Plugin {
  const prefix =
    typeof options.idPrefix === 'string' && SAFE_PREFIX_REGEX.test(options.idPrefix)
      ? options.idPrefix
      : 'vp-cg-';

  return [
    {
      id: 'codeGroups',
      phase: 'block',
      priority: 16,
      transform: (blocks, context) => parseCodeGroups(blocks, context, prefix),
    },
  ];
}

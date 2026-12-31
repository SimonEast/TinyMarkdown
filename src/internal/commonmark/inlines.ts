/**
 * CommonMark 0.31.2 Phase-2 Inline Parser.
 *
 * Implements Appendix A inline parsing with:
 * - Exact delimiter stack for `*`/`_` emphasis & strong emphasis (incl. Rule of 3)
 * - Exact bracket stack for inline/reference links & images (incl. nested link suppression)
 * - Backtick code spans, angle-bracket autolinks, raw HTML §6.6, hard/soft breaks,
 *   backslash escapes, and optional HTML entity decoding via `decodeEntities`.
 */

import {
  BACKSLASH_OR_AMP,
  ENTITY_SRC,
  ESCAPABLE,
  HTML_TAG_REGEX,
  isUnicodePunctuation,
  isUnicodeWhitespace,
  normalizeReference,
  unescapeString,
} from './syntax';
import {
  type AstNode,
  type LinkRefDef,
  appendChild,
  createNode,
  insertAfter,
  unlink,
} from './types';

const REGEX_EMAIL_AUTOLINK =
  /^<([a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*)>/;
const REGEX_URI_AUTOLINK = /^<([A-Za-z][A-Za-z0-9.+-]{1,31}:[^<>\x00-\x20]*)>/;
const REGEX_TICKS = /`+/;
const REGEX_TICKS_HERE = /^`+/;
const REGEX_ESCAPABLE_HERE = new RegExp(`^${ESCAPABLE}`);
const REGEX_ENTITY_HERE = new RegExp(`^${ENTITY_SRC}`, 'i');
const REGEX_SPNL = /^ *(?:\n *)?/;
const REGEX_LINK_TITLE =
  /^(?:"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\((?:\\[\s\S]|[^()\\])*\))/;
const REGEX_MAIN = /^[^\n`[\]\\!<&*_'"]+/;

interface Delimiter {
  cc: number; // '*' (0x2A) or '_' (0x5F)
  numdelims: number;
  origdelims: number;
  node: AstNode;
  previous: Delimiter | null;
  next: Delimiter | null;
  canOpen: boolean;
  canClose: boolean;
}

interface Bracket {
  node: AstNode;
  previous: Bracket | null;
  previousDelimiter: Delimiter | null;
  index: number;
  image: boolean;
  active: boolean;
  bracketAfter: boolean;
}

/**
 * Helper to get the previous full Unicode character before `pos` in `s`,
 * defaulting to `'\n'` at the start of input.
 */
function prevCodePointChar(s: string, pos: number): string {
  if (pos <= 0) return '\n';
  const low = s.charCodeAt(pos - 1);
  if (low >= 0xdc00 && low <= 0xdfff && pos >= 2) {
    const high = s.charCodeAt(pos - 2);
    if (high >= 0xd800 && high <= 0xdbff) {
      return s.slice(pos - 2, pos);
    }
  }
  return s[pos - 1];
}

/**
 * Helper to get the full Unicode character starting at `pos` in `s`,
 * defaulting to `'\n'` at end of input.
 */
function nextCodePointChar(s: string, pos: number): string {
  if (pos >= s.length) return '\n';
  const high = s.charCodeAt(pos);
  if (high >= 0xd800 && high <= 0xdbff && pos + 1 < s.length) {
    const low = s.charCodeAt(pos + 1);
    if (low >= 0xdc00 && low <= 0xdfff) {
      return s.slice(pos, pos + 2);
    }
  }
  return s[pos];
}

/**
 * Parses a CommonMark link destination starting at `pos` inside `subject`.
 * Returns `{ destination, nextPos }` or `null` if invalid.
 */
export function parseLinkDestination(
  subject: string,
  pos: number,
  decodeEntities?: (text: string) => string
): { destination: string; nextPos: number } | null {
  if (pos >= subject.length) return null;

  if (subject[pos] === '<') {
    let i = pos + 1;
    while (i < subject.length) {
      const ch = subject[i];
      if (ch === '\n' || ch === '<') return null;
      if (ch === '\\' && i + 1 < subject.length && subject[i + 1] !== '\n') {
        i += 2;
        continue;
      }
      if (ch === '>') {
        return {
          destination: unescapeString(subject.slice(pos + 1, i), decodeEntities),
          nextPos: i + 1,
        };
      }
      i++;
    }
    return null;
  }

  // Non-angle-bracket destination: balanced parentheses, no ASCII control/space chars
  let openParens = 0;
  let i = pos;
  while (i < subject.length) {
    const code = subject.charCodeAt(i);
    if (code === 0x5c /* '\' */ && i + 1 < subject.length && subject.charCodeAt(i + 1) >= 0x21 && subject.charCodeAt(i + 1) <= 0x7e) {
      i += 2;
      continue;
    }
    if (code === 0x28 /* '(' */) {
      openParens++;
      if (openParens > 32) return null;
      i++;
      continue;
    }
    if (code === 0x29 /* ')' */) {
      if (openParens === 0) break;
      openParens--;
      i++;
      continue;
    }
    if (code <= 0x20 || code === 0x7f) break;
    i++;
  }
  if (openParens !== 0) return null;
  if (i === pos && subject[pos] !== ')') return null;

  return {
    destination: unescapeString(subject.slice(pos, i), decodeEntities),
    nextPos: i,
  };
}

/**
 * Parses a CommonMark link title starting at `pos` inside `subject`.
 */
export function parseLinkTitle(
  subject: string,
  pos: number,
  decodeEntities?: (text: string) => string
): { title: string; nextPos: number } | null {
  const m = REGEX_LINK_TITLE.exec(subject.slice(pos));
  if (!m) return null;
  const raw = m[0];
  return {
    title: unescapeString(raw.slice(1, -1), decodeEntities),
    nextPos: pos + raw.length,
  };
}

/**
 * Parses a CommonMark link label `[...]` starting at `pos`.
 * Returns the length consumed (including `[` and `]`) or `0` if invalid.
 * Maximum label length is 999 characters between brackets (CommonMark §4.7).
 */
export function parseLinkLabel(subject: string, pos: number): number {
  if (subject[pos] !== '[') return 0;
  // CommonMark §4.7: maximum 999 characters between brackets (total length <= 1001)
  const limit = Math.min(subject.length, pos + 1001);
  let i = pos + 1;
  while (i < limit) {
    const ch = subject[i];
    if (ch === '\\') {
      i += 2;
      continue;
    }
    if (ch === '[') {
      return 0;
    }
    if (ch === ']') {
      return i - pos + 1;
    }
    i++;
  }
  return 0;
}

class InlineParser {
  private subject: string;
  private pos = 0;
  private refmap: Map<string, LinkRefDef>;
  private decodeEntities?: (text: string) => string;
  private delimiters: Delimiter | null = null;
  private brackets: Bracket | null = null;
  private noCommentClose = false;
  private noPiClose = false;
  private noCdataClose = false;

  constructor(
    subject: string,
    refmap: Map<string, LinkRefDef>,
    decodeEntities?: (text: string) => string
  ) {
    // Strip leading/trailing spaces, tabs, and trailing newlines on the block string (CommonMark §4.8)
    this.subject = subject.replace(/^[ \t]+|[ \t\n]+$/g, '');
    this.refmap = refmap;
    this.decodeEntities = decodeEntities;
  }

  private peek(): number {
    return this.pos < this.subject.length ? this.subject.charCodeAt(this.pos) : -1;
  }

  private match(re: RegExp): string | null {
    const m = re.exec(this.subject.slice(this.pos));
    if (!m) return null;
    this.pos += m[0].length;
    return m[0];
  }

  private textNode(s: string): AstNode {
    const n = createNode('text');
    n.literal = s;
    return n;
  }

  private spnl(): void {
    this.match(REGEX_SPNL);
  }

  parseInto(block: AstNode): void {
    this.pos = 0;
    this.delimiters = null;
    this.brackets = null;
    this.noCommentClose = false;
    this.noPiClose = false;
    this.noCdataClose = false;

    while (this.parseInline(block)) {
      // keep scanning
    }
    this.processEmphasis(null);
  }

  private parseInline(block: AstNode): boolean {
    const c = this.peek();
    if (c === -1) return false;

    let res = false;
    switch (c) {
      case 0x0a /* '\n' */:
        res = this.handleNewline(block);
        break;
      case 0x5c /* '\\' */:
        res = this.handleBackslash(block);
        break;
      case 0x60 /* '`' */:
        res = this.handleBackticks(block);
        break;
      case 0x2a /* '*' */:
      case 0x5f /* '_' */:
        res = this.handleDelim(c, block);
        break;
      case 0x27 /* "'" */:
      case 0x22 /* '"' */:
        appendChild(block, this.textNode(this.subject[this.pos++]));
        res = true;
        break;
      case 0x5b /* '[' */:
        res = this.handleOpenBracket(block);
        break;
      case 0x21 /* '!' */:
        res = this.handleBang(block);
        break;
      case 0x5d /* ']' */:
        res = this.handleCloseBracket(block);
        break;
      case 0x3c /* '<' */:
        res = this.handleAutolink(block) || this.handleHtmlTag(block);
        break;
      case 0x26 /* '&' */:
        res = this.handleEntity(block);
        break;
      default:
        res = this.handleString(block);
        break;
    }

    if (!res) {
      this.pos++;
      appendChild(block, this.textNode(String.fromCharCode(c)));
    }
    return true;
  }

  private handleNewline(block: AstNode): boolean {
    this.pos++; // consume '\n'
    const last = block.lastChild;
    if (last && last.type === 'text' && last.literal && last.literal.endsWith(' ')) {
      const hardBreak = last.literal.endsWith('  ');
      last.literal = last.literal.replace(/ +$/, '');
      if (last.literal === '') unlink(last);
      appendChild(block, createNode(hardBreak ? 'linebreak' : 'softbreak'));
    } else {
      appendChild(block, createNode('softbreak'));
    }
    this.match(/^ */); // gobble leading spaces on next line
    return true;
  }

  private handleBackslash(block: AstNode): boolean {
    this.pos++;
    if (this.peek() === 0x0a /* '\n' */) {
      this.pos++;
      appendChild(block, createNode('linebreak'));
    } else if (this.pos < this.subject.length && REGEX_ESCAPABLE_HERE.test(this.subject.slice(this.pos))) {
      appendChild(block, this.textNode(this.subject[this.pos]));
      this.pos++;
    } else {
      appendChild(block, this.textNode('\\'));
    }
    return true;
  }

  private handleBackticks(block: AstNode): boolean {
    const ticks = this.match(REGEX_TICKS_HERE);
    if (!ticks) return false;
    const afterOpen = this.pos;
    let m: RegExpExecArray | null;
    while ((m = REGEX_TICKS.exec(this.subject.slice(this.pos))) !== null) {
      this.pos += m.index + m[0].length;
      if (m[0] === ticks) {
        const node = createNode('code');
        let content = this.subject.slice(afterOpen, this.pos - ticks.length).replace(/\n/g, ' ');
        if (
          content.length > 0 &&
          content[0] === ' ' &&
          content[content.length - 1] === ' ' &&
          /[^ ]/.test(content)
        ) {
          content = content.slice(1, -1);
        }
        node.literal = content;
        appendChild(block, node);
        return true;
      }
    }
    // No matching closing backtick run
    this.pos = afterOpen;
    appendChild(block, this.textNode(ticks));
    return true;
  }

  private scanDelims(cc: number): { numdelims: number; canOpen: boolean; canClose: boolean } | null {
    const startPos = this.pos;
    let numdelims = 0;
    while (this.peek() === cc) {
      numdelims++;
      this.pos++;
    }
    if (numdelims === 0) return null;

    const charBefore = prevCodePointChar(this.subject, startPos);
    const charAfter = nextCodePointChar(this.subject, this.pos);

    const beforeIsWhitespace = isUnicodeWhitespace(charBefore);
    const afterIsWhitespace = isUnicodeWhitespace(charAfter);
    const beforeIsPunct = isUnicodePunctuation(charBefore);
    const afterIsPunct = isUnicodePunctuation(charAfter);

    const leftFlanking =
      !afterIsWhitespace && (!afterIsPunct || beforeIsWhitespace || beforeIsPunct);
    const rightFlanking =
      !beforeIsWhitespace && (!beforeIsPunct || afterIsWhitespace || afterIsPunct);

    let canOpen: boolean;
    let canClose: boolean;
    if (cc === 0x5f /* '_' */) {
      canOpen = leftFlanking && (!rightFlanking || beforeIsPunct);
      canClose = rightFlanking && (!leftFlanking || afterIsPunct);
    } else {
      canOpen = leftFlanking;
      canClose = rightFlanking;
    }

    this.pos = startPos;
    return { numdelims, canOpen, canClose };
  }

  private handleDelim(cc: number, block: AstNode): boolean {
    const res = this.scanDelims(cc);
    if (!res) return false;
    const { numdelims, canOpen, canClose } = res;
    const startPos = this.pos;
    this.pos += numdelims;
    const contents = this.subject.slice(startPos, this.pos);
    const node = this.textNode(contents);
    appendChild(block, node);

    if (canOpen || canClose) {
      const delim: Delimiter = {
        cc,
        numdelims,
        origdelims: numdelims,
        node,
        previous: this.delimiters,
        next: null,
        canOpen,
        canClose,
      };
      if (this.delimiters) {
        this.delimiters.next = delim;
      }
      this.delimiters = delim;
    }
    return true;
  }

  private removeDelimiter(delim: Delimiter): void {
    if (delim.previous) {
      delim.previous.next = delim.next;
    }
    if (delim.next) {
      delim.next.previous = delim.previous;
    } else {
      this.delimiters = delim.previous;
    }
  }

  private removeDelimitersBetween(bottom: Delimiter, top: Delimiter): void {
    if (bottom.next !== top) {
      bottom.next = top;
      top.previous = bottom;
    }
  }

  private processEmphasis(stackBottom: Delimiter | null): void {
    const openersBottom = new Map<string, Delimiter | null>();
    const getBottom = (cc: number, closeOrig: number, canOpen: boolean): Delimiter | null => {
      const key = `${cc}:${canOpen ? 1 : 0}:${closeOrig % 3}`;
      return openersBottom.has(key) ? openersBottom.get(key)! : stackBottom;
    };
    const setBottom = (cc: number, closeOrig: number, canOpen: boolean, val: Delimiter | null): void => {
      openersBottom.set(`${cc}:${canOpen ? 1 : 0}:${closeOrig % 3}`, val);
    };

    // Find first closer above stackBottom
    let closer = this.delimiters;
    while (closer && closer.previous !== stackBottom) {
      closer = closer.previous;
    }

    while (closer) {
      if (!closer.canClose) {
        closer = closer.next;
        continue;
      }

      const cc = closer.cc;
      const bottom = getBottom(cc, closer.origdelims, closer.canOpen);
      let opener = closer.previous;
      let openerFound = false;

      while (opener && opener !== stackBottom && opener !== bottom) {
        const oddMatch =
          (closer.canOpen || opener.canClose) &&
          closer.origdelims % 3 !== 0 &&
          (opener.origdelims + closer.origdelims) % 3 === 0;
        if (opener.cc === cc && opener.canOpen && !oddMatch) {
          openerFound = true;
          break;
        }
        opener = opener.previous;
      }

      const oldCloser = closer;
      if (openerFound && opener) {
        const useDelims = closer.numdelims >= 2 && opener.numdelims >= 2 ? 2 : 1;
        const openerInl = opener.node;
        const closerInl = closer.node;

        opener.numdelims -= useDelims;
        closer.numdelims -= useDelims;
        openerInl.literal = openerInl.literal!.slice(0, openerInl.literal!.length - useDelims);
        closerInl.literal = closerInl.literal!.slice(0, closerInl.literal!.length - useDelims);

        const emph = createNode(useDelims === 2 ? 'strong' : 'emph');
        let tmp = openerInl.next;
        while (tmp && tmp !== closerInl) {
          const next = tmp.next;
          unlink(tmp);
          appendChild(emph, tmp);
          tmp = next;
        }
        insertAfter(openerInl, emph);

        this.removeDelimitersBetween(opener, closer);

        if (opener.numdelims === 0) {
          unlink(openerInl);
          this.removeDelimiter(opener);
        }
        if (closer.numdelims === 0) {
          unlink(closerInl);
          const tempStack = closer.next;
          this.removeDelimiter(closer);
          closer = tempStack;
        }
      } else {
        setBottom(cc, oldCloser.origdelims, oldCloser.canOpen, oldCloser.previous);
        closer = oldCloser.next;
        if (!oldCloser.canOpen) {
          this.removeDelimiter(oldCloser);
        }
      }
    }

    // Remove all delimiters above stackBottom
    while (this.delimiters && this.delimiters !== stackBottom) {
      this.removeDelimiter(this.delimiters);
    }
  }

  private addBracket(node: AstNode, index: number, image: boolean): void {
    if (this.brackets) {
      this.brackets.bracketAfter = true;
    }
    this.brackets = {
      node,
      previous: this.brackets,
      previousDelimiter: this.delimiters,
      index,
      image,
      active: true,
      bracketAfter: false,
    };
  }

  private removeBracket(): void {
    if (this.brackets) {
      this.brackets = this.brackets.previous;
    }
  }

  private handleOpenBracket(block: AstNode): boolean {
    const startPos = this.pos;
    this.pos++;
    const node = this.textNode('[');
    appendChild(block, node);
    this.addBracket(node, startPos, false);
    return true;
  }

  private handleBang(block: AstNode): boolean {
    const startPos = this.pos;
    this.pos++;
    if (this.peek() === 0x5b /* '[' */) {
      this.pos++;
      const node = this.textNode('![');
      appendChild(block, node);
      this.addBracket(node, startPos + 1, true);
    } else {
      appendChild(block, this.textNode('!'));
    }
    return true;
  }

  private handleCloseBracket(block: AstNode): boolean {
    this.pos++; // consume ']'
    const startPos = this.pos;
    const opener = this.brackets;
    if (!opener) {
      appendChild(block, this.textNode(']'));
      return true;
    }

    if (!opener.active) {
      appendChild(block, this.textNode(']'));
      this.removeBracket();
      return true;
    }

    const isImage = opener.image;
    let matched = false;
    let dest = '';
    let title = '';

    // Inline link: `]( destination "title" )`
    if (this.peek() === 0x28 /* '(' */) {
      this.pos++;
      this.spnl();
      const destRes = parseLinkDestination(this.subject, this.pos, this.decodeEntities);
      if (destRes) {
        dest = destRes.destination;
        this.pos = destRes.nextPos;
        const wsStart = this.pos;
        this.spnl();
        if (this.pos > wsStart) {
          const titleRes = parseLinkTitle(this.subject, this.pos, this.decodeEntities);
          if (titleRes) {
            title = titleRes.title;
            this.pos = titleRes.nextPos;
          }
        }
        this.spnl();
        if (this.peek() === 0x29 /* ')' */) {
          this.pos++;
          matched = true;
        }
      }
      if (!matched) {
        this.pos = startPos;
      }
    }

    // Reference link: `[text][label]`, `[text][]`, or `[text]`
    if (!matched) {
      const beforeLabel = this.pos;
      const n = parseLinkLabel(this.subject, this.pos);
      let refLabel = '';
      if (n > 2) {
        refLabel = this.subject.slice(this.pos + 1, this.pos + n - 1);
        this.pos += n;
      } else if (!opener.bracketAfter) {
        if (n === 2) {
          this.pos += 2;
        }
        refLabel = this.subject.slice(opener.index + 1, startPos - 1);
      }
      if (n === 0) {
        this.pos = beforeLabel;
      }
      if (refLabel) {
        const key = normalizeReference(refLabel);
        const def = this.refmap.get(key);
        if (def) {
          dest = def.destination;
          title = def.title;
          matched = true;
        }
      }
    }

    if (matched) {
      const inl = createNode(isImage ? 'image' : 'link');
      inl.destination = dest;
      inl.title = title;

      let tmp = opener.node.next;
      while (tmp) {
        const next = tmp.next;
        unlink(tmp);
        appendChild(inl, tmp);
        tmp = next;
      }
      appendChild(block, inl);
      this.processEmphasis(opener.previousDelimiter);
      this.removeBracket();
      unlink(opener.node);

      // Suppress outer active link brackets when creating a link (CommonMark #518–#520, #533)
      if (!isImage) {
        let b = this.brackets;
        while (b) {
          if (!b.image) {
            if (!b.active) break;
            b.active = false;
          }
          b = b.previous;
        }
      }
      return true;
    }

    // No match
    this.removeBracket();
    this.pos = startPos;
    appendChild(block, this.textNode(']'));
    return true;
  }

  private handleAutolink(block: AstNode): boolean {
    const rest = this.subject.slice(this.pos);
    const emailMatch = REGEX_EMAIL_AUTOLINK.exec(rest);
    if (emailMatch) {
      this.pos += emailMatch[0].length;
      const addr = emailMatch[1];
      const link = createNode('link');
      link.destination = `mailto:${addr}`;
      link.title = '';
      appendChild(link, this.textNode(addr));
      appendChild(block, link);
      return true;
    }
    const uriMatch = REGEX_URI_AUTOLINK.exec(rest);
    if (uriMatch) {
      this.pos += uriMatch[0].length;
      const uri = uriMatch[1];
      const link = createNode('link');
      link.destination = uri;
      link.title = '';
      appendChild(link, this.textNode(uri));
      appendChild(block, link);
      return true;
    }
    return false;
  }

  private handleHtmlTag(block: AstNode): boolean {
    const p = this.pos;
    const s = this.subject;
    if (s.startsWith('<!--', p)) {
      if (s[p + 4] !== '>' && !s.startsWith('->', p + 4)) {
        if (this.noCommentClose) return false;
        if (s.indexOf('-->', p + 4) === -1) {
          this.noCommentClose = true;
          return false;
        }
      }
    } else if (s.startsWith('<?', p)) {
      if (this.noPiClose) return false;
      if (s.indexOf('?>', p + 2) === -1) {
        this.noPiClose = true;
        return false;
      }
    } else if (s.startsWith('<![CDATA[', p)) {
      if (this.noCdataClose) return false;
      if (s.indexOf(']]>', p + 9) === -1) {
        this.noCdataClose = true;
        return false;
      }
    }
    const m = this.match(HTML_TAG_REGEX);
    if (!m) return false;
    const node = createNode('html_inline');
    node.literal = m;
    appendChild(block, node);
    return true;
  }

  private handleEntity(block: AstNode): boolean {
    const m = this.match(REGEX_ENTITY_HERE);
    if (!m) return false;
    appendChild(block, this.textNode(this.decodeEntities ? this.decodeEntities(m) : m));
    return true;
  }

  private handleString(block: AstNode): boolean {
    const m = this.match(REGEX_MAIN);
    if (!m) return false;
    appendChild(block, this.textNode(m));
    return true;
  }
}

/**
 * Recursively parses inlines inside all `paragraph` and `heading` blocks in the AST.
 */
export function parseInlines(
  root: AstNode,
  refmap: Map<string, LinkRefDef>,
  decodeEntities?: (text: string) => string
): void {
  const stack: AstNode[] = [root];
  while (stack.length > 0) {
    const node = stack.pop()!;
    if (node.type === 'paragraph' || node.type === 'heading') {
      const parser = new InlineParser(node.stringContent, refmap, decodeEntities);
      parser.parseInto(node);
      node.stringContent = '';
      continue;
    }
    let child = node.lastChild;
    while (child) {
      stack.push(child);
      child = child.prev;
    }
  }
}

// Re-export BACKSLASH_OR_AMP check for tests/consumers if needed
export { BACKSLASH_OR_AMP };

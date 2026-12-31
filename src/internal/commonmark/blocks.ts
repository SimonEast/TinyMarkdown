/**
 * CommonMark 0.31.2 Phase-1 Block Structure Parser (Appendix A).
 *
 * Implements exact 4-column tab stop tracking (`offset`, `column`, `partiallyConsumedTab`),
 * lazy paragraph continuations, nested block quotes & lists, ATX/Setext headings,
 * thematic breaks, indented & fenced code blocks, HTML blocks (Types 1–7),
 * link reference definition extraction, and tight vs. loose list detection.
 */

import { parseLinkDestination, parseLinkLabel, parseLinkTitle } from './inlines';
import {
  HTML_BLOCK_CLOSE,
  matchHtmlBlockOpen,
  normalizeReference,
  unescapeBackslashOnly,
  unescapeString,
} from './syntax';
import {
  type AstNode,
  type CommonMarkInternalOptions,
  type LinkRefDef,
  type ListData,
  appendChild,
  createNode,
  unlink,
} from './types';

const CODE_INDENT = 4;

const REGEX_ATX_HEADER = /^#{1,6}(?:[ \t]+|$)/;
const REGEX_SETEXT_UNDERLINE = /^(?:=+|-+)[ \t]*$/;
const REGEX_BULLET_LIST_MARKER = /^[*+-]/;
const REGEX_ORDERED_LIST_MARKER = /^(\d{1,9})([.)])/;
const REGEX_NON_SPACE = /[^ \t\f\v\r\n]/;
const REGEX_CLOSE_CODE_FENCE = /^(?:`{3,}|~{3,})[ \t]*$/;
const REGEX_OPEN_CODE_FENCE = /^(`{3,}(?!.*`)|~{3,})/;

function canContain(parentType: string, childType: string): boolean {
  return (
    parentType === 'document' ||
    parentType === 'block_quote' ||
    parentType === 'item' ||
    (parentType === 'list' && childType === 'item')
  );
}

function acceptsLines(blockType: string): boolean {
  return blockType === 'paragraph' || blockType === 'code_block' || blockType === 'html_block';
}

function listsMatch(a: ListData, b: ListData): boolean {
  return a.type === b.type && a.delimiter === b.delimiter && a.bulletChar === b.bulletChar;
}

function isBlankLine(s: string): boolean {
  return !REGEX_NON_SPACE.test(s);
}

function endsWithBlankLine(block: AstNode): boolean {
  let cur: AstNode | null = block;
  while (cur) {
    if (cur.lastLineBlank) return true;
    if (!cur.lastLineChecked && (cur.type === 'list' || cur.type === 'item')) {
      cur.lastLineChecked = true;
      cur = cur.lastChild;
    } else {
      break;
    }
  }
  return false;
}

/**
 * Strips one or more CommonMark §4.7 link reference definitions from the start of
 * a paragraph's `stringContent`, registering valid definitions in `refmap` (first wins).
 * Returns the remaining content string.
 */
function parseReferenceDefs(
  input: string,
  refmap: Map<string, LinkRefDef>,
  decodeEntities?: (text: string) => string
): string {
  let s = input;
  while (s.startsWith('[')) {
    const start = s;
    const labelLen = parseLinkLabel(s, 0);
    if (labelLen <= 2) break; // empty `[]` or invalid
    const rawLabel = s.slice(1, labelLen - 1);
    const normLabel = normalizeReference(rawLabel);
    if (!normLabel) break;
    if (s[labelLen] !== ':') break;

    let pos = labelLen + 1;
    // Skip optional spaces/tabs and at most one newline
    let spnlMatch = /^[ \t]*(?:\n[ \t]*)?/.exec(s.slice(pos));
    pos += spnlMatch ? spnlMatch[0].length : 0;

    // Parse destination
    const destRes = parseLinkDestination(s, pos, decodeEntities);
    if (!destRes) break;
    const dest = destRes.destination;
    pos = destRes.nextPos;

    // Optional title must be preceded by whitespace/newline and followed by optional spaces/tabs + newline/EOF
    const beforeTitleSpace = pos;
    spnlMatch = /^[ \t]*(?:\n[ \t]*)?/.exec(s.slice(pos));
    const hasNewlineBeforeTitle = spnlMatch ? spnlMatch[0].includes('\n') : false;
    const wsLen = spnlMatch ? spnlMatch[0].length : 0;
    pos += wsLen;

    let title = '';
    let hasTitle = false;
    if (wsLen > 0) {
      const titleRes = parseLinkTitle(s, pos, decodeEntities);
      if (titleRes) {
        const afterTitle = /^[ \t]*(?:\n|$)/.exec(s.slice(titleRes.nextPos));
        if (afterTitle) {
          title = titleRes.title;
          pos = titleRes.nextPos + afterTitle[0].length;
          hasTitle = true;
        }
      }
    }

    if (!hasTitle) {
      // No valid title: line must end after destination (only optional spaces/tabs before newline/EOF)
      const afterDest = /^[ \t]*(?:\n|$)/.exec(s.slice(beforeTitleSpace));
      if (!afterDest) {
        // If there was a newline before a non-title line, the definition is still valid without title
        if (!hasNewlineBeforeTitle) {
          s = start;
          break;
        }
        pos = s.indexOf('\n', beforeTitleSpace) + 1;
      } else {
        pos = beforeTitleSpace + afterDest[0].length;
      }
    }

    if (!refmap.has(normLabel)) {
      refmap.set(normLabel, { destination: dest, title });
    }
    s = s.slice(pos);
  }
  return s;
}

class BlockParser {
  private doc: AstNode;
  private tip: AstNode;
  private oldtip: AstNode;
  private lastMatchedContainer: AstNode;
  private refmap: Map<string, LinkRefDef>;
  private options: CommonMarkInternalOptions;

  private lineNumber = 0;
  private currentLine = '';
  private offset = 0;
  private column = 0;
  private partiallyConsumedTab = false;
  private nextNonspace = 0;
  private nextNonspaceColumn = 0;
  private indent = 0;
  private indented = false;
  private blank = false;
  private allClosed = true;
  private thematicCacheLine = -1;
  private thematicCacheChar = -1;
  private thematicLastBad = -1;

  constructor(options: CommonMarkInternalOptions) {
    this.options = options;
    this.doc = createNode('document', 1);
    this.tip = this.doc;
    this.oldtip = this.doc;
    this.lastMatchedContainer = this.doc;
    this.refmap = new Map();
  }

  private advanceOffset(count: number, columns = false): void {
    const line = this.currentLine;
    let charsToTab: number;
    let c: string;
    while (count > 0 && (c = line[this.offset])) {
      if (c === '\t') {
        charsToTab = 4 - (this.column % 4);
        if (columns) {
          this.partiallyConsumedTab = charsToTab > count;
          const charsToAdvance = charsToTab > count ? count : charsToTab;
          this.column += charsToAdvance;
          this.offset += this.partiallyConsumedTab ? 0 : 1;
          count -= charsToAdvance;
        } else {
          this.partiallyConsumedTab = false;
          this.column += charsToTab;
          this.offset += 1;
          count -= 1;
        }
      } else {
        this.partiallyConsumedTab = false;
        this.offset += 1;
        this.column += 1;
        count -= 1;
      }
    }
  }

  private advanceNextNonspace(): void {
    this.offset = this.nextNonspace;
    this.column = this.nextNonspaceColumn;
    this.partiallyConsumedTab = false;
  }

  /**
   * Checks whether `currentLine[start..]` is a thematic break for marker char `ch`
   * (`*`, `-`, or `_`) in amortized O(1) time per line (VULN-013).
   */
  private isThematicBreak(start: number, ch: number): boolean {
    const line = this.currentLine;
    const len = line.length;
    if (this.thematicCacheLine !== this.lineNumber || this.thematicCacheChar !== ch) {
      let lastBad = -1;
      for (let i = len - 1; i >= 0; i--) {
        const c = line.charCodeAt(i);
        if (c !== ch && c !== 0x20 && c !== 0x09) {
          lastBad = i;
          break;
        }
      }
      this.thematicCacheLine = this.lineNumber;
      this.thematicCacheChar = ch;
      this.thematicLastBad = lastBad;
    }
    if (this.thematicLastBad >= start) return false;
    let count = 0;
    for (let i = start; i < len; i++) {
      if (line.charCodeAt(i) === ch && ++count >= 3) return true;
    }
    return false;
  }

  private findNextNonspace(): void {
    const line = this.currentLine;
    let i = this.offset;
    let cols = this.column;
    let c: string;
    while ((c = line.charAt(i)) !== '') {
      if (c === ' ') {
        i++;
        cols++;
      } else if (c === '\t') {
        i++;
        cols += 4 - (cols % 4);
      } else {
        break;
      }
    }
    this.blank = c === '\n' || c === '\r' || c === '';
    this.nextNonspace = i;
    this.nextNonspaceColumn = cols;
    this.indent = this.nextNonspaceColumn - this.column;
    this.indented = this.indent >= CODE_INDENT;
  }

  private addLine(): void {
    if (this.partiallyConsumedTab) {
      this.offset += 1; // skip tab
      const charsToTab = 4 - (this.column % 4);
      this.tip.stringContent += ' '.repeat(charsToTab);
    }
    this.tip.stringContent += this.currentLine.slice(this.offset) + '\n';
  }

  private addChild(tag: AstNode['type'], offset: number): AstNode {
    while (!canContain(this.tip.type, tag)) {
      this.finalize(this.tip, this.lineNumber - 1);
    }
    const node = createNode(tag, this.lineNumber);
    node.stringContent = '';
    appendChild(this.tip, node);
    this.tip = node;
    void offset;
    return node;
  }

  private closeUnmatchedBlocks(): void {
    if (!this.allClosed) {
      while (this.oldtip !== this.lastMatchedContainer) {
        const parent = this.oldtip.parent!;
        this.finalize(this.oldtip, this.lineNumber - 1);
        this.oldtip = parent;
      }
      this.allClosed = true;
    }
  }

  private finalize(block: AstNode, lineNumber: number): void {
    void lineNumber;
    const above = block.parent;
    block.open = false;

    switch (block.type) {
      case 'paragraph': {
        const remaining = parseReferenceDefs(
          block.stringContent,
          this.refmap,
          this.options.decodeEntities
        );
        block.stringContent = remaining;
        if (isBlankLine(remaining)) {
          unlink(block);
        }
        break;
      }
      case 'code_block': {
        if (block.isFenced) {
          const content = block.stringContent;
          const nlIdx = content.indexOf('\n');
          const firstLine = nlIdx === -1 ? content : content.slice(0, nlIdx);
          const rest = nlIdx === -1 ? '' : content.slice(nlIdx + 1);
          const trimmedInfo = firstLine.trim();
          if (this.options.allowEntityInfoString) {
            block.info = unescapeString(trimmedInfo, this.options.decodeEntities);
          } else {
            // CVE-2025-66400: truncate at `&` when entity info strings are disallowed
            const ampIdx = trimmedInfo.indexOf('&');
            const safeRaw = ampIdx === -1 ? trimmedInfo : trimmedInfo.slice(0, ampIdx);
            block.info = unescapeBackslashOnly(safeRaw);
          }
          block.literal = rest;
        } else {
          // Indented code block: strip trailing blank lines
          block.literal = block.stringContent.replace(/(?:\n[ \t]*)+$/, '\n');
        }
        block.stringContent = '';
        break;
      }
      case 'html_block': {
        block.literal = block.stringContent.replace(/\n$/, '');
        block.stringContent = '';
        break;
      }
      case 'list': {
        let item = block.firstChild;
        while (item) {
          if (endsWithBlankLine(item) && item.next) {
            block.listData!.tight = false;
            break;
          }
          let subitem = item.firstChild;
          while (subitem) {
            if (endsWithBlankLine(subitem) && (item.next || subitem.next)) {
              block.listData!.tight = false;
              break;
            }
            subitem = subitem.next;
          }
          item = item.next;
        }
        break;
      }
      default:
        break;
    }

    if (above) {
      this.tip = above;
    }
  }

  private parseListMarker(container: AstNode): ListData | null {
    const rest = this.currentLine.slice(this.nextNonspace);
    let data: ListData;
    let markerLength: number;

    const bulletMatch = REGEX_BULLET_LIST_MARKER.exec(rest);
    const orderedMatch = REGEX_ORDERED_LIST_MARKER.exec(rest);

    if (bulletMatch) {
      markerLength = 1;
      data = {
        type: 'bullet',
        tight: true,
        start: 1,
        delimiter: '.',
        bulletChar: bulletMatch[0] as '-' | '+' | '*',
        markerOffset: this.indent,
        padding: 0,
      };
    } else if (orderedMatch && (container.type !== 'paragraph' || orderedMatch[1] === '1')) {
      markerLength = orderedMatch[0].length;
      data = {
        type: 'ordered',
        tight: true,
        start: parseInt(orderedMatch[1], 10),
        delimiter: orderedMatch[2] as '.' | ')',
        bulletChar: '',
        markerOffset: this.indent,
        padding: 0,
      };
    } else {
      return null;
    }

    // Next character after marker must be space, tab, or EOL
    const nextChar = this.currentLine.charCodeAt(this.nextNonspace + markerLength);
    if (nextChar && nextChar !== 0x20 /* ' ' */ && nextChar !== 0x09 /* '\t' */) {
      return null;
    }

    // List item cannot interrupt paragraph if it's empty
    if (container.type === 'paragraph') {
      if (!REGEX_NON_SPACE.test(this.currentLine.slice(this.nextNonspace + markerLength))) {
        return null;
      }
    }

    this.advanceNextNonspace();
    this.advanceOffset(markerLength, true);

    const spacesStartCol = this.column;
    const spacesStartOffset = this.offset;
    let c: number;
    do {
      this.advanceOffset(1, true);
      c = this.currentLine.charCodeAt(this.offset);
    } while (this.column - spacesStartCol < 5 && (c === 0x20 || c === 0x09));

    const blankItem = isNaN(c);
    const spacesAfterMarker = this.column - spacesStartCol;
    if (spacesAfterMarker >= 5 || spacesAfterMarker < 1 || blankItem) {
      data.padding = markerLength + 1;
      this.column = spacesStartCol;
      this.offset = spacesStartOffset;
      if (
        this.currentLine.charCodeAt(this.offset) === 0x20 ||
        this.currentLine.charCodeAt(this.offset) === 0x09
      ) {
        this.advanceOffset(1, true);
      }
    } else {
      data.padding = markerLength + spacesAfterMarker;
    }

    return data;
  }

  private incorporateLine(ln: string): void {
    let allMatched = true;
    let container = this.doc;
    this.oldtip = this.tip;
    this.offset = 0;
    this.column = 0;
    this.partiallyConsumedTab = false;
    this.lineNumber += 1;

    this.currentLine = ln;

    // Step 1: Check existing open blocks for continuation
    let lastChild: AstNode | null;
    while ((lastChild = container.lastChild) && lastChild.open) {
      container = lastChild;
      this.findNextNonspace();

      switch (container.type) {
        case 'block_quote':
          if (!this.indented && this.currentLine.charCodeAt(this.nextNonspace) === 0x3e /* '>' */) {
            this.advanceNextNonspace();
            this.advanceOffset(1, false);
            const nextCh = this.currentLine.charCodeAt(this.offset);
            if (nextCh === 0x20 || nextCh === 0x09) {
              this.advanceOffset(1, true);
            }
          } else {
            allMatched = false;
          }
          break;

        case 'item': {
          const itemData = container.listData!;
          if (this.blank) {
            if (container.firstChild === null) {
              allMatched = false;
            } else {
              this.advanceNextNonspace();
            }
          } else if (this.indent >= itemData.markerOffset + itemData.padding) {
            this.advanceOffset(itemData.markerOffset + itemData.padding, true);
          } else {
            allMatched = false;
          }
          break;
        }

        case 'heading':
          allMatched = false;
          break;

        case 'code_block':
          if (!container.isFenced) {
            if (this.indent >= CODE_INDENT) {
              this.advanceOffset(CODE_INDENT, true);
            } else if (this.blank) {
              this.advanceNextNonspace();
            } else {
              allMatched = false;
            }
          } else {
            // Fenced code block: check for closing fence
            const match =
              !this.indented &&
              this.currentLine.charCodeAt(this.nextNonspace) === container.fenceChar!.charCodeAt(0)
                ? REGEX_CLOSE_CODE_FENCE.exec(this.currentLine.slice(this.nextNonspace))
                : null;
            if (match && match[0].trim().length >= container.fenceLength!) {
              this.finalize(container, this.lineNumber);
              return;
            }
            // Strip optional spaces up to fenceOffset
            let i = container.fenceOffset!;
            while (i > 0 && this.currentLine.charCodeAt(this.offset) === 0x20) {
              this.advanceOffset(1, false);
              i--;
            }
          }
          break;

        case 'html_block':
          if (this.blank && (container.htmlBlockType === 6 || container.htmlBlockType === 7)) {
            allMatched = false;
          }
          break;

        case 'paragraph':
          if (this.blank) {
            allMatched = false;
          }
          break;

        default:
          break;
      }

      if (!allMatched) {
        container = container.parent!;
        break;
      }
    }

    this.allClosed = container === this.oldtip;
    this.lastMatchedContainer = container;

    const matchedLeaf = container.type !== 'paragraph' && acceptsLines(container.type);

    // Step 2: Check for new block starts
    while (!matchedLeaf) {
      this.findNextNonspace();

      if (
        !this.indented &&
        !/[>~`#*+\-=_<0-9]/.test(this.currentLine.charAt(this.nextNonspace))
      ) {
        this.advanceNextNonspace();
        break;
      }

      if (!this.indented) {
        const rest = this.currentLine.slice(this.nextNonspace);
        const firstChar = rest.charCodeAt(0);

        // Block quote
        if (firstChar === 0x3e /* '>' */) {
          this.advanceNextNonspace();
          this.advanceOffset(1, false);
          const nextCh = this.currentLine.charCodeAt(this.offset);
          if (nextCh === 0x20 || nextCh === 0x09) {
            this.advanceOffset(1, true);
          }
          this.closeUnmatchedBlocks();
          container = this.addChild('block_quote', this.nextNonspace);
          continue;
        }

        // ATX heading
        if (firstChar === 0x23 /* '#' */) {
          const match = REGEX_ATX_HEADER.exec(rest);
          if (match) {
            this.advanceNextNonspace();
            this.advanceOffset(match[0].length, false);
            this.closeUnmatchedBlocks();
            container = this.addChild('heading', this.nextNonspace);
            container.level = match[0].trim().length;
            container.stringContent = this.currentLine
              .slice(this.offset)
              .replace(/^[ \t]+/, '')
              .replace(/[ \t]+#+[ \t]*$/, '')
              .replace(/^#+[ \t]*$/, '');
            this.advanceOffset(this.currentLine.length - this.offset, false);
            break;
          }
        }

        // Fenced code block
        if (firstChar === 0x60 /* '`' */ || firstChar === 0x7e /* '~' */) {
          const match = REGEX_OPEN_CODE_FENCE.exec(rest);
          if (match) {
            const fenceLen = match[1].length;
            this.closeUnmatchedBlocks();
            container = this.addChild('code_block', this.nextNonspace);
            container.isFenced = true;
            container.fenceLength = fenceLen;
            container.fenceChar = match[1][0];
            container.fenceOffset = this.indent;
            this.advanceNextNonspace();
            this.advanceOffset(fenceLen, false);
            break;
          }
        }

        // HTML block Types 1–7
        if (firstChar === 0x3c /* '<' */) {
          const htmlType = matchHtmlBlockOpen(rest, container.type === 'paragraph');
          if (htmlType > 0) {
            this.closeUnmatchedBlocks();
            container = this.addChild('html_block', this.offset);
            container.htmlBlockType = htmlType;
            break;
          }
        }

        // Setext heading underline (only when matching an open paragraph)
        if (
          container.type === 'paragraph' &&
          (firstChar === 0x3d /* '=' */ || firstChar === 0x2d /* '-' */)
        ) {
          const match = REGEX_SETEXT_UNDERLINE.exec(rest);
          if (match) {
            // Strip any leading link reference definitions before converting to heading
            const remaining = parseReferenceDefs(
              container.stringContent,
              this.refmap,
              this.options.decodeEntities
            );
            container.stringContent = remaining;
            if (!isBlankLine(remaining)) {
              this.closeUnmatchedBlocks();
              container.type = 'heading';
              container.level = rest[0] === '=' ? 1 : 2;
              this.advanceOffset(this.currentLine.length - this.offset, false);
              break;
            }
          }
        }

        // Thematic break (checked BEFORE list marker so `***` and `---` win per §4.1)
        if (
          (firstChar === 0x2a || firstChar === 0x2d || firstChar === 0x5f) &&
          this.isThematicBreak(this.nextNonspace, firstChar)
        ) {
          this.closeUnmatchedBlocks();
          container = this.addChild('thematic_break', this.nextNonspace);
          this.advanceOffset(this.currentLine.length - this.offset, false);
          break;
        }

        // List item
        const data = this.parseListMarker(container);
        if (data) {
          this.closeUnmatchedBlocks();
          if (this.tip.type !== 'list' || !listsMatch(container.listData!, data)) {
            container = this.addChild('list', this.nextNonspace);
            container.listData = data;
          }
          container = this.addChild('item', this.nextNonspace);
          container.listData = data;
          continue;
        }
      }

      // Indented code block (cannot interrupt paragraph)
      if (this.indented && this.tip.type !== 'paragraph' && !this.blank) {
        this.advanceOffset(CODE_INDENT, true);
        this.closeUnmatchedBlocks();
        container = this.addChild('code_block', this.offset);
        container.isFenced = false;
        break;
      }

      this.advanceNextNonspace();
      break;
    }

    // Step 3: Add remaining text to the appropriate container / leaf
    if (!this.allClosed && !this.blank && this.tip.type === 'paragraph') {
      // Lazy paragraph continuation
      this.addLine();
    } else {
      this.closeUnmatchedBlocks();

      // Update lastLineBlank tracking for tight/loose lists
      if (this.blank && container.lastChild) {
        container.lastChild.lastLineBlank = true;
      }
      const cType = container.type;
      const lastLineBlank =
        this.blank &&
        !(
          cType === 'block_quote' ||
          (cType === 'code_block' && container.isFenced) ||
          (cType === 'item' && !container.firstChild && container.sourceLine === this.lineNumber)
        );

      let tmp: AstNode | null = container;
      while (tmp) {
        tmp.lastLineBlank = lastLineBlank;
        tmp = tmp.parent;
      }

      if (acceptsLines(cType)) {
        this.addLine();
        if (
          cType === 'html_block' &&
          container.htmlBlockType! >= 1 &&
          container.htmlBlockType! <= 5
        ) {
          const closeRe = HTML_BLOCK_CLOSE[container.htmlBlockType!];
          if (closeRe && closeRe.test(this.currentLine.slice(this.offset))) {
            this.finalize(container, this.lineNumber);
          }
        }
      } else if (this.offset < this.currentLine.length && !this.blank) {
        container = this.addChild('paragraph', this.offset);
        this.advanceNextNonspace();
        this.addLine();
      }
    }
  }

  parse(input: string): { doc: AstNode; refmap: Map<string, LinkRefDef> } {
    // CommonMark §2.3: replace NUL characters with U+FFFD
    const normalized = input.replace(/\0/g, '\uFFFD');
    const lines = normalized.split('\n');
    for (const line of lines) {
      this.incorporateLine(line);
    }
    while (this.tip) {
      this.finalize(this.tip, this.lineNumber);
      if (this.tip === this.doc) break;
    }
    return { doc: this.doc, refmap: this.refmap };
  }
}

export function parseBlocks(
  input: string,
  options: CommonMarkInternalOptions
): { doc: AstNode; refmap: Map<string, LinkRefDef> } {
  return new BlockParser(options).parse(input);
}

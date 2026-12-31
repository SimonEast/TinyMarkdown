/**
 * Internal AST node and parser option types for the CommonMark 0.31.2 spec module.
 */

export interface CommonMarkInternalOptions {
  allowRawHtml: boolean;
  allowAnyScheme: boolean;
  allowEntityInfoString: boolean;
  breaks: boolean;
  decodeEntities?: (text: string) => string;
}

export type BlockNodeType =
  | 'document'
  | 'block_quote'
  | 'list'
  | 'item'
  | 'heading'
  | 'thematic_break'
  | 'code_block'
  | 'html_block'
  | 'paragraph';

export type InlineNodeType =
  | 'text'
  | 'softbreak'
  | 'linebreak'
  | 'code'
  | 'html_inline'
  | 'emph'
  | 'strong'
  | 'link'
  | 'image';

export type NodeType = BlockNodeType | InlineNodeType;

export interface ListData {
  type: 'bullet' | 'ordered';
  tight: boolean;
  start: number;
  delimiter: '.' | ')';
  bulletChar: '-' | '+' | '*' | '';
  markerOffset: number;
  padding: number;
}

export interface LinkRefDef {
  destination: string;
  title: string;
}

export interface AstNode {
  type: NodeType;
  parent: AstNode | null;
  firstChild: AstNode | null;
  lastChild: AstNode | null;
  prev: AstNode | null;
  next: AstNode | null;
  open: boolean;
  stringContent: string;
  lastLineBlank: boolean;
  lastLineChecked: boolean;
  // Block-specific metadata
  sourceLine?: number;
  level?: number; // heading level 1-6
  listData?: ListData;
  // Code block metadata
  isFenced?: boolean;
  fenceChar?: string;
  fenceLength?: number;
  fenceOffset?: number;
  info?: string;
  // HTML block metadata
  htmlBlockType?: number;
  // Inline / link / image metadata
  literal?: string;
  destination?: string;
  title?: string;
}

export function createNode(type: NodeType, sourceLine?: number): AstNode {
  return {
    type,
    parent: null,
    firstChild: null,
    lastChild: null,
    prev: null,
    next: null,
    open: true,
    stringContent: '',
    lastLineBlank: false,
    lastLineChecked: false,
    sourceLine,
  };
}

export function appendChild(parent: AstNode, child: AstNode): void {
  unlink(child);
  child.parent = parent;
  if (parent.lastChild) {
    parent.lastChild.next = child;
    child.prev = parent.lastChild;
    parent.lastChild = child;
  } else {
    parent.firstChild = child;
    parent.lastChild = child;
  }
}

export function insertAfter(node: AstNode, sibling: AstNode): void {
  unlink(sibling);
  sibling.next = node.next;
  if (sibling.next) {
    sibling.next.prev = sibling;
  }
  sibling.prev = node;
  node.next = sibling;
  sibling.parent = node.parent;
  if (sibling.parent && sibling.parent.lastChild === node) {
    sibling.parent.lastChild = sibling;
  }
}

export function unlink(node: AstNode): void {
  if (node.prev) {
    node.prev.next = node.next;
  } else if (node.parent) {
    node.parent.firstChild = node.next;
  }
  if (node.next) {
    node.next.prev = node.prev;
  } else if (node.parent) {
    node.parent.lastChild = node.prev;
  }
  node.parent = null;
  node.next = null;
  node.prev = null;
}

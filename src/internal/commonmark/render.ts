/**
 * CommonMark 0.31.2 HTML Renderer.
 *
 * Enforces opt-in security gates at render time:
 * - `allowRawHtml` (default `false`): escapes HTML blocks and inline HTML tags.
 * - `allowAnyScheme` (default `false`): enforces `isSafeUrl()` on links, images, and autolinks.
 */

import { encodeUri, escapeHtml, escapeXml, isSafeUrl } from './syntax';
import type { AstNode, CommonMarkInternalOptions } from './types';

function renderAltText(root: AstNode): string {
  let out = '';
  const stack: AstNode[] = [];
  // Push root's children in reverse order for left-to-right traversal
  const pushChildrenReverse = (parent: AstNode) => {
    let child = parent.lastChild;
    while (child) {
      stack.push(child);
      child = child.prev;
    }
  };
  pushChildrenReverse(root);
  while (stack.length > 0) {
    const node = stack.pop()!;
    if (node.type === 'text' || node.type === 'code' || node.type === 'html_inline') {
      out += node.literal ?? '';
    } else if (node.type === 'softbreak' || node.type === 'linebreak') {
      out += ' ';
    } else {
      pushChildrenReverse(node);
    }
  }
  return out;
}

function renderInlines(root: AstNode, options: CommonMarkInternalOptions): string {
  interface InlineFrame {
    node: AstNode;
    entering: boolean;
    unsafeAutolink?: boolean;
  }
  let out = '';
  const stack: InlineFrame[] = [];
  const pushChildrenReverse = (parent: AstNode) => {
    let child = parent.lastChild;
    while (child) {
      stack.push({ node: child, entering: true });
      child = child.prev;
    }
  };
  pushChildrenReverse(root);

  while (stack.length > 0) {
    const frame = stack.pop()!;
    const { node, entering } = frame;
    switch (node.type) {
      case 'text':
        out += escapeXml(node.literal ?? '');
        break;
      case 'softbreak':
        out += '\n';
        break;
      case 'linebreak':
        out += '<br />\n';
        break;
      case 'code':
        out += `<code>${escapeXml(node.literal ?? '')}</code>`;
        break;
      case 'html_inline': {
        const raw = node.literal ?? '';
        out += options.allowRawHtml ? raw : escapeHtml(raw);
        break;
      }
      case 'emph':
        if (entering) {
          out += '<em>';
          stack.push({ node, entering: false });
          pushChildrenReverse(node);
        } else {
          out += '</em>';
        }
        break;
      case 'strong':
        if (entering) {
          out += '<strong>';
          stack.push({ node, entering: false });
          pushChildrenReverse(node);
        } else {
          out += '</strong>';
        }
        break;
      case 'link': {
        const dest = node.destination ?? '';
        const safe = options.allowAnyScheme || isSafeUrl(dest);
        if (entering) {
          if (!safe) {
            // Safe fallback: never emit an unsafe `href` attribute.
            // For angle-bracket autolinks (single text child === dest), escape as literal `<uri>`.
            const isAutolink =
              node.firstChild !== null &&
              node.firstChild === node.lastChild &&
              node.firstChild.type === 'text' &&
              node.firstChild.literal === dest;
            if (isAutolink) {
              out += '&lt;';
              stack.push({ node, entering: false, unsafeAutolink: true });
            } else {
              stack.push({ node, entering: false, unsafeAutolink: false });
            }
            pushChildrenReverse(node);
          } else {
            const titleAttr = node.title ? ` title="${escapeXml(node.title)}"` : '';
            out += `<a href="${escapeXml(encodeUri(dest))}"${titleAttr}>`;
            stack.push({ node, entering: false });
            pushChildrenReverse(node);
          }
        } else if (!safe) {
          if (frame.unsafeAutolink) out += '&gt;';
        } else {
          out += '</a>';
        }
        break;
      }
      case 'image': {
        const dest = node.destination ?? '';
        const safe = options.allowAnyScheme || isSafeUrl(dest);
        const alt = escapeXml(renderAltText(node));
        if (!safe) {
          out += alt;
        } else {
          const titleAttr = node.title ? ` title="${escapeXml(node.title)}"` : '';
          out += `<img src="${escapeXml(encodeUri(dest))}" alt="${alt}"${titleAttr} />`;
        }
        break;
      }
      default:
        break;
    }
  }
  return out;
}

function isInTightList(node: AstNode): boolean {
  const parent = node.parent;
  const grandparent = parent?.parent;
  if (parent?.type === 'item' && grandparent?.type === 'list') {
    return grandparent.listData!.tight;
  }
  return false;
}

function renderBlock(root: AstNode, options: CommonMarkInternalOptions): string {
  interface BlockFrame {
    node: AstNode;
    parent: BlockFrame | null;
    entered: boolean;
    parts: string[];
  }
  const stack: BlockFrame[] = [{ node: root, parent: null, entered: false, parts: [] }];
  let lastResult = '';

  const emitToParent = (frame: BlockFrame, html: string) => {
    if (frame.parent) {
      frame.parent.parts.push(html);
    } else {
      lastResult = html;
    }
  };

  while (stack.length > 0) {
    const frame = stack[stack.length - 1];
    const { node } = frame;

    if (!frame.entered) {
      frame.entered = true;
      switch (node.type) {
        case 'document':
        case 'block_quote':
        case 'list':
        case 'item': {
          // Push children in reverse order so they pop left-to-right
          let child = node.lastChild;
          while (child) {
            stack.push({ node: child, parent: frame, entered: false, parts: [] });
            child = child.prev;
          }
          continue;
        }
        case 'heading': {
          stack.pop();
          const lvl = node.level ?? 1;
          emitToParent(frame, `<h${lvl}>${renderInlines(node, options)}</h${lvl}>`);
          continue;
        }
        case 'thematic_break': {
          stack.pop();
          emitToParent(frame, '<hr />');
          continue;
        }
        case 'code_block': {
          stack.pop();
          const infoWords = node.info ? node.info.split(/\s+/) : [];
          const lang = infoWords[0] ? ` class="language-${escapeXml(infoWords[0])}"` : '';
          emitToParent(frame, `<pre><code${lang}>${escapeXml(node.literal ?? '')}</code></pre>`);
          continue;
        }
        case 'html_block': {
          stack.pop();
          const raw = node.literal ?? '';
          emitToParent(frame, options.allowRawHtml ? raw : `<p>${escapeHtml(raw)}</p>`);
          continue;
        }
        case 'paragraph': {
          stack.pop();
          const inner = renderInlines(node, options);
          emitToParent(frame, isInTightList(node) ? inner : `<p>${inner}</p>`);
          continue;
        }
        default: {
          stack.pop();
          emitToParent(frame, '');
          continue;
        }
      }
    }

    // All children have been rendered into `frame.parts`
    stack.pop();
    let html = '';
    switch (node.type) {
      case 'document':
        html = frame.parts.join('\n');
        break;
      case 'block_quote':
        html =
          frame.parts.length === 0
            ? '<blockquote>\n</blockquote>'
            : `<blockquote>\n${frame.parts.join('\n')}\n</blockquote>`;
        break;
      case 'list': {
        const data = node.listData!;
        const tag = data.type === 'bullet' ? 'ul' : 'ol';
        const startAttr =
          data.type === 'ordered' && data.start !== 1 ? ` start="${data.start}"` : '';
        html = `<${tag}${startAttr}>\n${frame.parts.join('\n')}\n</${tag}>`;
        break;
      }
      case 'item': {
        if (frame.parts.length === 0) {
          html = '<li></li>';
        } else {
          const inner = frame.parts.join('\n');
          const firstIsTightPara =
            node.firstChild?.type === 'paragraph' && isInTightList(node.firstChild);
          const lastIsTightPara =
            node.lastChild?.type === 'paragraph' && isInTightList(node.lastChild);
          const prefix = firstIsTightPara ? '' : '\n';
          const suffix = lastIsTightPara ? '' : '\n';
          html = `<li>${prefix}${inner}${suffix}</li>`;
        }
        break;
      }
      default:
        break;
    }
    emitToParent(frame, html);
  }

  return lastResult;
}

export function renderHtml(doc: AstNode, options: CommonMarkInternalOptions): string {
  const html = renderBlock(doc, options);
  return html ? html + '\n' : '';
}

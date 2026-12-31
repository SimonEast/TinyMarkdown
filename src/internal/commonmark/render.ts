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

interface ExpandBudget {
  used: number;
  max: number;
}

function renderInlines(
  root: AstNode,
  options: CommonMarkInternalOptions,
  budget: ExpandBudget
): string {
  interface InlineFrame {
    node: AstNode;
    entering: boolean;
    unsafeAutolink?: boolean;
    overBudget?: boolean;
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
        out += options.breaks ? '<br>\n' : '\n';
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
            // VULN-012: Enforce per-parse expansion budget before encoding/emitting repeated destinations.
            const rawCost = dest.length + (node.title?.length ?? 0);
            if (budget.used + rawCost > budget.max) {
              stack.push({ node, entering: false, overBudget: true });
              pushChildrenReverse(node);
              break;
            }
            const safeUrl = escapeXml(encodeUri(dest));
            const titleAttr = node.title ? ` title="${escapeXml(node.title)}"` : '';
            const expansionCost = Math.max(rawCost, safeUrl.length + titleAttr.length);
            if (budget.used + expansionCost > budget.max) {
              stack.push({ node, entering: false, overBudget: true });
              pushChildrenReverse(node);
              break;
            }
            budget.used += expansionCost;
            out += `<a href="${safeUrl}"${titleAttr}>`;
            stack.push({ node, entering: false });
            pushChildrenReverse(node);
          }
        } else if (!safe) {
          if (frame.unsafeAutolink) out += '&gt;';
        } else if (!frame.overBudget) {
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
          // VULN-012: Enforce per-parse expansion budget on images as well.
          const rawCost = dest.length + (node.title?.length ?? 0);
          if (budget.used + rawCost > budget.max) {
            out += alt;
            break;
          }
          const safeUrl = escapeXml(encodeUri(dest));
          const titleAttr = node.title ? ` title="${escapeXml(node.title)}"` : '';
          const expansionCost = Math.max(rawCost, safeUrl.length + titleAttr.length);
          if (budget.used + expansionCost > budget.max) {
            out += alt;
            break;
          }
          budget.used += expansionCost;
          out += `<img src="${safeUrl}" alt="${alt}"${titleAttr} />`;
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

/**
 * Renders a CommonMark block AST into HTML using a single flat `out: string[]` emitter
 * joined once at the end (VULN-013), ensuring strict O(N) time on deeply nested lists
 * and block quotes instead of O(N²) bottom-up string concatenation.
 */
function renderBlock(
  root: AstNode,
  options: CommonMarkInternalOptions,
  budget: ExpandBudget
): string {
  const out: string[] = [];
  const stack: Array<{ node: AstNode; entering: boolean } | string> = [
    { node: root, entering: true },
  ];

  // Push children in reverse order with '\n' separators so they emit left-to-right.
  const pushChildrenWithNewlines = (parent: AstNode) => {
    let child = parent.lastChild;
    while (child) {
      stack.push({ node: child, entering: true });
      if (child.prev) stack.push('\n');
      child = child.prev;
    }
  };

  while (stack.length > 0) {
    const entry = stack.pop()!;
    if (typeof entry === 'string') {
      out.push(entry);
      continue;
    }
    const { node, entering } = entry;
    switch (node.type) {
      case 'document':
        if (entering) pushChildrenWithNewlines(node);
        break;
      case 'block_quote':
        if (entering) {
          if (!node.firstChild) {
            out.push('<blockquote>\n</blockquote>');
          } else {
            out.push('<blockquote>\n');
            stack.push({ node, entering: false });
            pushChildrenWithNewlines(node);
          }
        } else {
          out.push('\n</blockquote>');
        }
        break;
      case 'list': {
        const data = node.listData!;
        const tag = data.type === 'bullet' ? 'ul' : 'ol';
        if (entering) {
          const startAttr =
            data.type === 'ordered' && data.start !== 1 ? ` start="${data.start}"` : '';
          if (!node.firstChild) {
            out.push(`<${tag}${startAttr}>\n\n</${tag}>`);
          } else {
            out.push(`<${tag}${startAttr}>\n`);
            stack.push({ node, entering: false });
            pushChildrenWithNewlines(node);
          }
        } else {
          out.push(`\n</${tag}>`);
        }
        break;
      }
      case 'item': {
        if (entering) {
          if (!node.firstChild) {
            out.push('<li></li>');
          } else {
            const firstIsTightPara =
              node.firstChild.type === 'paragraph' && isInTightList(node.firstChild);
            out.push(firstIsTightPara ? '<li>' : '<li>\n');
            stack.push({ node, entering: false });
            pushChildrenWithNewlines(node);
          }
        } else {
          const lastIsTightPara =
            node.lastChild?.type === 'paragraph' && isInTightList(node.lastChild);
          out.push(lastIsTightPara ? '</li>' : '\n</li>');
        }
        break;
      }
      case 'heading': {
        const lvl = node.level ?? 1;
        out.push(`<h${lvl}>${renderInlines(node, options, budget)}</h${lvl}>`);
        break;
      }
      case 'thematic_break':
        out.push('<hr />');
        break;
      case 'code_block': {
        const infoWords = node.info ? node.info.split(/\s+/) : [];
        const lang = infoWords[0] ? ` class="language-${escapeXml(infoWords[0])}"` : '';
        out.push(`<pre><code${lang}>${escapeXml(node.literal ?? '')}</code></pre>`);
        break;
      }
      case 'html_block': {
        const raw = node.literal ?? '';
        out.push(options.allowRawHtml ? raw : `<p>${escapeHtml(raw)}</p>`);
        break;
      }
      case 'paragraph': {
        const inner = renderInlines(node, options, budget);
        out.push(isInTightList(node) ? inner : `<p>${inner}</p>`);
        break;
      }
      default:
        break;
    }
  }

  return out.join('');
}

export function renderHtml(
  doc: AstNode,
  options: CommonMarkInternalOptions,
  inputLen = 0
): string {
  const budget: ExpandBudget = { used: 0, max: Math.max(inputLen * 10, 65_536) };
  const html = renderBlock(doc, options, budget);
  return html ? html + '\n' : '';
}

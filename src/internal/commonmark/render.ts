/**
 * CommonMark 0.31.2 HTML Renderer.
 *
 * Enforces opt-in security gates at render time:
 * - `allowRawHtml` (default `false`): escapes HTML blocks and inline HTML tags.
 * - `allowAnyScheme` (default `false`): enforces `isSafeUrl()` on links, images, and autolinks.
 */

import { encodeUri, escapeHtml, escapeXml, isSafeUrl } from './syntax';
import type { AstNode, CommonMarkInternalOptions } from './types';

function renderAltText(node: AstNode): string {
  let out = '';
  let child = node.firstChild;
  while (child) {
    if (child.type === 'text' || child.type === 'code' || child.type === 'html_inline') {
      out += child.literal ?? '';
    } else if (child.type === 'softbreak' || child.type === 'linebreak') {
      out += ' ';
    } else {
      out += renderAltText(child);
    }
    child = child.next;
  }
  return out;
}

function renderInlines(node: AstNode, options: CommonMarkInternalOptions): string {
  let out = '';
  let child = node.firstChild;
  while (child) {
    switch (child.type) {
      case 'text':
        out += escapeXml(child.literal ?? '');
        break;
      case 'softbreak':
        out += '\n';
        break;
      case 'linebreak':
        out += '<br />\n';
        break;
      case 'code':
        out += `<code>${escapeXml(child.literal ?? '')}</code>`;
        break;
      case 'html_inline': {
        const raw = child.literal ?? '';
        out += options.allowRawHtml ? raw : escapeHtml(raw);
        break;
      }
      case 'emph':
        out += `<em>${renderInlines(child, options)}</em>`;
        break;
      case 'strong':
        out += `<strong>${renderInlines(child, options)}</strong>`;
        break;
      case 'link': {
        const dest = child.destination ?? '';
        const safe = options.allowAnyScheme || isSafeUrl(dest);
        if (!safe) {
          // Safe fallback: never emit an unsafe `href` attribute
          const inner = renderInlines(child, options);
          // For angle-bracket autolinks (inner === dest), escape as literal `<uri>`
          if (inner === escapeXml(dest)) {
            out += `&lt;${inner}&gt;`;
          } else {
            out += inner;
          }
          break;
        }
        const titleAttr = child.title ? ` title="${escapeXml(child.title)}"` : '';
        out += `<a href="${escapeXml(encodeUri(dest))}"${titleAttr}>${renderInlines(child, options)}</a>`;
        break;
      }
      case 'image': {
        const dest = child.destination ?? '';
        const safe = options.allowAnyScheme || isSafeUrl(dest);
        const alt = escapeXml(renderAltText(child));
        if (!safe) {
          out += alt;
          break;
        }
        const titleAttr = child.title ? ` title="${escapeXml(child.title)}"` : '';
        out += `<img src="${escapeXml(encodeUri(dest))}" alt="${alt}"${titleAttr} />`;
        break;
      }
      default:
        break;
    }
    child = child.next;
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

function renderBlock(node: AstNode, options: CommonMarkInternalOptions): string {
  switch (node.type) {
    case 'document': {
      const parts: string[] = [];
      let child = node.firstChild;
      while (child) {
        parts.push(renderBlock(child, options));
        child = child.next;
      }
      return parts.join('\n');
    }

    case 'block_quote': {
      const parts: string[] = [];
      let child = node.firstChild;
      while (child) {
        parts.push(renderBlock(child, options));
        child = child.next;
      }
      if (parts.length === 0) return '<blockquote>\n</blockquote>';
      return `<blockquote>\n${parts.join('\n')}\n</blockquote>`;
    }

    case 'list': {
      const data = node.listData!;
      const tag = data.type === 'bullet' ? 'ul' : 'ol';
      const startAttr = data.type === 'ordered' && data.start !== 1 ? ` start="${data.start}"` : '';
      const parts: string[] = [];
      let child = node.firstChild;
      while (child) {
        parts.push(renderBlock(child, options));
        child = child.next;
      }
      return `<${tag}${startAttr}>\n${parts.join('\n')}\n</${tag}>`;
    }

    case 'item': {
      const parts: string[] = [];
      let child = node.firstChild;
      while (child) {
        parts.push(renderBlock(child, options));
        child = child.next;
      }
      if (parts.length === 0) return '<li></li>';
      const inner = parts.join('\n');
      const firstIsTightPara =
        node.firstChild?.type === 'paragraph' && isInTightList(node.firstChild);
      const lastIsTightPara =
        node.lastChild?.type === 'paragraph' && isInTightList(node.lastChild);
      const prefix = firstIsTightPara ? '' : '\n';
      const suffix = lastIsTightPara ? '' : '\n';
      return `<li>${prefix}${inner}${suffix}</li>`;
    }

    case 'heading': {
      const lvl = node.level ?? 1;
      return `<h${lvl}>${renderInlines(node, options)}</h${lvl}>`;
    }

    case 'thematic_break':
      return '<hr />';

    case 'code_block': {
      const infoWords = node.info ? node.info.split(/\s+/) : [];
      const lang = infoWords[0] ? ` class="language-${escapeXml(infoWords[0])}"` : '';
      return `<pre><code${lang}>${escapeXml(node.literal ?? '')}</code></pre>`;
    }

    case 'html_block': {
      const raw = node.literal ?? '';
      return options.allowRawHtml ? raw : `<p>${escapeHtml(raw)}</p>`;
    }

    case 'paragraph': {
      const inner = renderInlines(node, options);
      if (isInTightList(node)) return inner;
      return `<p>${inner}</p>`;
    }

    default:
      return '';
  }
}

export function renderHtml(doc: AstNode, options: CommonMarkInternalOptions): string {
  const html = renderBlock(doc, options);
  return html ? html + '\n' : '';
}

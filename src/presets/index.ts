import type { Plugin, ParserInstance } from '../types';
import { tinyMarkdown } from '../engine';
import { headings } from '../modules/headings';
import { bold } from '../modules/bold';
import { italics } from '../modules/italics';
import { links } from '../modules/links';
import { referenceLinks } from '../modules/referenceLinks';
import { inlineCode } from '../modules/inlineCode';
import { lists } from '../modules/lists';
import { codeBlocks } from '../modules/codeBlocks';
import { blockquotes } from '../modules/blockquotes';
import { images } from '../modules/images';
import { hr } from '../modules/hr';
import { brs } from '../modules/brs';

/**
 * Basic Markdown preset for chat, comments, and notifications.
 * Includes: headings, bold, italics, links, inlineCode.
 */
export const basicPreset: Plugin[] = [
  headings,
  bold,
  italics,
  links,
  inlineCode,
];

/**
 * Standard Markdown preset for articles, READMEs, and documentation.
 * Includes all basicPreset modules plus: lists, codeBlocks, blockquotes, images,
 * referenceLinks, hr, brs.
 */
export const standardPreset: Plugin[] = [
  ...basicPreset,
  lists,
  codeBlocks,
  blockquotes,
  images,
  referenceLinks,
  hr,
  brs,
];

/**
 * Pre-configured TinyMarkdown parser instance with the basic preset.
 *
 * Example:
 * ```javascript
 * import { tinyMarkdownBasic } from 'tinymarkdown/presets';
 * const html = tinyMarkdownBasic('# Hello **World**').html();
 * ```
 */
export const tinyMarkdownBasic: ParserInstance = tinyMarkdown(...basicPreset);

/**
 * Pre-configured TinyMarkdown parser instance with the standard preset.
 *
 * Example:
 * ```javascript
 * import { tinyMarkdownStandard } from 'tinymarkdown/presets';
 * const html = tinyMarkdownStandard('# Title\n\n- Item 1\n- Item 2').html();
 * ```
 */
export const tinyMarkdownStandard: ParserInstance = tinyMarkdown(...standardPreset);

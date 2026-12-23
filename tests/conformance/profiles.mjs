/**
 * TinyMarkdown parser profiles evaluated by the CommonMark conformance runner.
 *
 * Imports from the built `dist/index.js` artifact so conformance runs against
 * the exact published library surface with zero extra runtime/transpile dependencies.
 */

import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const distEntry = resolve(import.meta.dirname, '../../dist/index.js');

if (!existsSync(distEntry)) {
  throw new Error(
    `Missing built bundle at ${distEntry}. Run "npm run build" first (or use "npm run conformance").`
  );
}

const {
  tinyMarkdown,
  tinyMarkdownStandard,
  tinyMarkdownCommonmark,
  tinyMarkdownCommonmarkWithFullEntities,
  standardPreset,
  bold,
  italics,
  emphasis,
  autolink,
  tables,
  indentedCodeBlocks,
  footnotes,
  headerlessTables,
  htmlWhitelist,
  htmlUnrestricted,
  htmlEntities,
  commonmarkSpec,
} = await import(pathToFileURL(distEntry).href);

/**
 * Conformance profiles keyed by CLI name.
 *
 * - `standard`: Default `tinyMarkdownStandard` preset (safe, minimal CommonMark core using lightweight `bold` + `italics`).
 * - `fullSafe`: `standardPreset` + safe opt-in modules (`autolink({ emails: true, bareUrls: false })`,
 *   `tables`, `indentedCodeBlocks`, `footnotes`, `headerlessTables`, `htmlWhitelist()`).
 * - `fullCommonMark`: `standardPreset` (with `emphasis` replacing `bold` + `italics`) + CommonMark-aligned
 *   opt-ins (`autolink({ emails: true, bareUrls: false })`, `tables`, `indentedCodeBlocks`, `htmlUnrestricted`,
 *   `htmlEntities`) for upper-bound spec parity measurement.
 * - `commonmark`: Pre-configured `tinyMarkdownCommonmark` preset (without the ~11 KB `htmlEntities` table).
 * - `commonmarkWithFullEntities`: Pre-configured `tinyMarkdownCommonmarkWithFullEntities` preset (with §2.5 `htmlEntities`).
 */
export const PROFILES = {
  standard: {
    name: 'standard',
    description: 'tinyMarkdownStandard',
    parse: (md) => tinyMarkdownStandard(md).html(),
  },
  fullSafe: {
    name: 'fullSafe',
    description:
      'standardPreset + autolink(angle), tables, indentedCodeBlocks, footnotes, headerlessTables, htmlWhitelist()',
    parse: (() => {
      const parser = tinyMarkdown(
        ...standardPreset,
        autolink({ emails: true, bareUrls: false }),
        tables,
        indentedCodeBlocks,
        footnotes,
        headerlessTables,
        htmlWhitelist()
      );
      return (md) => parser(md).html();
    })(),
  },
  fullCommonMark: {
    name: 'fullCommonMark',
    description:
      'standardPreset (with emphasis) + autolink(angle), tables, indentedCodeBlocks, htmlUnrestricted, htmlEntities',
    parse: (() => {
      const baseWithoutRegexEmphasis = standardPreset.filter(
        (plugin) => plugin !== bold && plugin !== italics
      );
      const parser = tinyMarkdown(
        ...baseWithoutRegexEmphasis,
        emphasis,
        autolink({ emails: true, bareUrls: false }),
        tables,
        indentedCodeBlocks,
        htmlUnrestricted,
        htmlEntities
      );
      return (md) => parser(md).html();
    })(),
  },
  commonmark: {
    name: 'commonmark',
    description: 'tinyMarkdownCommonmark (no htmlEntities)',
    parse: (md) => tinyMarkdownCommonmark(md).html(),
  },
  commonmarkWithFullEntities: {
    name: 'commonmarkWithFullEntities',
    description: 'tinyMarkdownCommonmarkWithFullEntities (with §2.5 htmlEntities)',
    parse: (md) => tinyMarkdownCommonmarkWithFullEntities(md).html(),
  },
  commonmarkSpecSafe: {
    name: 'commonmarkSpecSafe',
    description: 'tinyMarkdown(commonmarkSpec({ allowRawHtml: true }))',
    parse: (() => {
      const parser = tinyMarkdown(commonmarkSpec({ allowRawHtml: true }));
      return (md) => parser(md).html();
    })(),
  },
  commonmarkSpecFull: {
    name: 'commonmarkSpecFull',
    description:
      'tinyMarkdown(commonmarkSpec({ allowRawHtml: true, allowAnyScheme: true, allowEntityInfoString: true }))',
    parse: (() => {
      const parser = tinyMarkdown(
        commonmarkSpec({
          allowRawHtml: true,
          allowAnyScheme: true,
          allowEntityInfoString: true,
        })
      );
      return (md) => parser(md).html();
    })(),
  },
};

export const PROFILE_NAMES = Object.keys(PROFILES);

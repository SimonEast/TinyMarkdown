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
  standardPreset,
  tables,
  indentedCodeBlocks,
  footnotes,
  headerlessTables,
  htmlWhitelist,
  htmlUnrestricted,
} = await import(pathToFileURL(distEntry).href);

/**
 * Conformance profiles keyed by CLI name.
 *
 * - `standard`: Default `tinyMarkdownStandard` preset (safe, minimal CommonMark core).
 * - `fullSafe`: `standardPreset` + safe opt-in modules (`tables`, `indentedCodeBlocks`,
 *   `footnotes`, `headerlessTables`, `htmlWhitelist()`).
 * - `fullCommonMark`: `standardPreset` + CommonMark-aligned opt-ins (`tables`,
 *   `indentedCodeBlocks`, `htmlUnrestricted`) for upper-bound spec parity measurement.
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
      'standardPreset + tables, indentedCodeBlocks, footnotes, headerlessTables, htmlWhitelist()',
    parse: (() => {
      const parser = tinyMarkdown(
        ...standardPreset,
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
    description: 'standardPreset + tables, indentedCodeBlocks, htmlUnrestricted',
    parse: (() => {
      const parser = tinyMarkdown(
        ...standardPreset,
        tables,
        indentedCodeBlocks,
        htmlUnrestricted
      );
      return (md) => parser(md).html();
    })(),
  },
};

export const PROFILE_NAMES = Object.keys(PROFILES);

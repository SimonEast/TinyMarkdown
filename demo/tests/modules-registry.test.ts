import { describe, expect, test } from 'vitest';
import { getDiscoveredModules } from '../modules-registry';

const EXPECTED_MODULE_IDS = [
  'headings',
  'bold',
  'italics',
  'strikethrough',
  'inlineCode',
  'codeBlocks',
  'blockquotes',
  'lists',
  'hr',
  'links',
  'autolink',
  'images',
  'brs',
  'typography',
  'indentedCodeBlocks',
  'tables',
  'headerlessTables',
  'footnotes',
  'htmlWhitelist',
  'htmlUnrestricted',
];

describe('Demo Module Registry', () => {
  test('dynamically discovers all exported modules from src/index', () => {
    const modules = getDiscoveredModules();
    const ids = modules.map((m) => m.id);

    expect(ids).toHaveLength(EXPECTED_MODULE_IDS.length);
    expect(ids).toEqual(expect.arrayContaining(EXPECTED_MODULE_IDS));

    // Each module has valid plugin array and metadata
    for (const mod of modules) {
      expect(Array.isArray(mod.plugin)).toBe(true);
      expect(mod.plugin.length).toBeGreaterThan(0);
      expect(mod.name.length).toBeGreaterThan(0);
    }
  });
});

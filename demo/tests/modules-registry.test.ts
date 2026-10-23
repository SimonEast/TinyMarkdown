import { describe, expect, test } from 'vitest';
import { getDiscoveredModules } from '../modules-registry';

describe('Demo Module Registry', () => {
  test('dynamically discovers all exported modules from src/index', () => {
    const modules = getDiscoveredModules();
    expect(modules.length).toBeGreaterThanOrEqual(12);

    const ids = modules.map((m) => m.id);
    expect(ids).toContain('headings');
    expect(ids).toContain('bold');
    expect(ids).toContain('italics');
    expect(ids).toContain('inlineCode');
    expect(ids).toContain('codeBlocks');
    expect(ids).toContain('blockquotes');
    expect(ids).toContain('lists');
    expect(ids).toContain('hr');
    expect(ids).toContain('links');
    expect(ids).toContain('images');
    expect(ids).toContain('brs');
    expect(ids).toContain('indentedCodeBlocks');
    expect(ids).toContain('htmlWhitelist');

    // Each module has valid plugin array
    for (const mod of modules) {
      expect(Array.isArray(mod.plugin)).toBe(true);
      expect(mod.plugin.length).toBeGreaterThan(0);
    }
  });
});

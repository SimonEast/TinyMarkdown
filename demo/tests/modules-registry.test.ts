import { describe, expect, test } from 'vitest';
import { getDiscoveredModules } from '../modules-registry';
import { getExpectedModuleIds } from './helpers';

describe('Demo Module Registry', () => {
  test('dynamically discovers every module file in src/modules via src/index', () => {
    const expectedModuleIds = getExpectedModuleIds();
    const modules = getDiscoveredModules();
    const ids = modules.map((m) => m.id).sort();

    expect(expectedModuleIds.length).toBeGreaterThan(0);
    expect(ids).toEqual(expectedModuleIds);

    // Each module has valid plugin array and metadata
    for (const mod of modules) {
      expect(Array.isArray(mod.plugin)).toBe(true);
      expect(mod.plugin.length).toBeGreaterThan(0);
      expect(mod.name.length).toBeGreaterThan(0);
    }
  });
});

import { describe, expect, test } from 'vitest';
import { createInspectorParser } from '../inspector';
import { getDiscoveredModules } from '../modules-registry';
import { getExpectedModuleIds } from './helpers';

describe('Check all samples and modules with inspector', () => {
  const allModules = getDiscoveredModules().map((mod) => ({
    name: mod.id,
    plugin: mod.plugin,
  }));

  const composableModules = allModules.filter((mod) => mod.name !== 'commonmarkSpec');

  test('covers every module file in src/modules', () => {
    const expectedModuleIds = getExpectedModuleIds();
    const discoveredIds = allModules.map((mod) => mod.name).sort();

    expect(expectedModuleIds.length).toBeGreaterThan(0);
    expect(discoveredIds).toEqual(expectedModuleIds);
  });

  test('inspector works on empty string', () => {
    const inspector = createInspectorParser(composableModules);
    const res = inspector.parse('');
    expect(res.html).toBe('');
    expect(res.ir).toEqual([]);
    expect(res.snapshots.length).toBeGreaterThan(0);
  });

  test('inspector works with standard demo', () => {
    const inspector = createInspectorParser(composableModules);
    const sample = `# Heading\n\n- List 1\n  - List 2\n\n\`\`\`js\nconst x = 1;\n\`\`\`\n\n> Quote`;
    const res = inspector.parse(sample);
    expect(res.html).toContain('<h1 id="heading">Heading</h1>');
    expect(res.snapshots.length).toBeGreaterThan(0);
  });

  test('inspector works with tables, headerless tables, and footnotes', () => {
    const inspector = createInspectorParser(composableModules);
    const sample = [
      '| Name | Value |',
      '| --- | --- |',
      '| Core | Tiny[^1] |',
      '',
      '| :--- | ---: |',
      '| Status | Active |',
      '',
      '[^1]: Sub-kilobyte engine',
    ].join('\n');

    const res = inspector.parse(sample);
    expect(res.html).toContain('<thead>');
    expect(res.html).toContain('<td align="left">Status</td>');
    expect(res.html).toContain('class="footnotes"');
    expect(res.html).toContain('Sub-kilobyte engine');
    expect(res.snapshots.length).toBeGreaterThan(0);
  });
});

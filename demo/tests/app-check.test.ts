import { describe, expect, test } from 'vitest';
import { createInspectorParser } from '../inspector';
import {
  headings,
  bold,
  italics,
  strikethrough,
  inlineCode,
  codeBlocks,
  blockquotes,
  lists,
  hr,
  links,
  autolink,
  images,
  brs,
  typography,
  tables,
  headerlessTables,
  footnotes,
  htmlWhitelist,
  htmlUnrestricted,
  indentedCodeBlocks,
} from '../../src/index';

describe('Check all samples and modules with inspector', () => {
  const allModules = [
    { name: 'headings', plugin: headings },
    { name: 'bold', plugin: bold },
    { name: 'italics', plugin: italics },
    { name: 'strikethrough', plugin: strikethrough },
    { name: 'inlineCode', plugin: inlineCode },
    { name: 'links', plugin: links },
    { name: 'autolink', plugin: autolink() },
    { name: 'images', plugin: images },
    { name: 'codeBlocks', plugin: codeBlocks },
    { name: 'blockquotes', plugin: blockquotes },
    { name: 'lists', plugin: lists },
    { name: 'hr', plugin: hr },
    { name: 'brs', plugin: brs },
    { name: 'typography', plugin: typography },
    { name: 'indentedCodeBlocks', plugin: indentedCodeBlocks },
    { name: 'tables', plugin: tables },
    { name: 'headerlessTables', plugin: headerlessTables },
    { name: 'footnotes', plugin: footnotes },
    { name: 'htmlWhitelist', plugin: htmlWhitelist() },
    { name: 'htmlUnrestricted', plugin: htmlUnrestricted },
  ];

  test('covers all 20 exported modules', () => {
    expect(allModules).toHaveLength(20);
  });

  test('inspector works on empty string', () => {
    const inspector = createInspectorParser(allModules);
    const res = inspector.parse('');
    expect(res.html).toBe('');
    expect(res.ir).toEqual([]);
    expect(res.snapshots.length).toBeGreaterThan(0);
  });

  test('inspector works with standard demo', () => {
    const inspector = createInspectorParser(allModules);
    const sample = `# Heading\n\n- List 1\n  - List 2\n\n\`\`\`js\nconst x = 1;\n\`\`\`\n\n> Quote`;
    const res = inspector.parse(sample);
    expect(res.html).toContain('<h1>');
    expect(res.snapshots.length).toBeGreaterThan(0);
  });

  test('inspector works with tables, headerless tables, and footnotes', () => {
    const inspector = createInspectorParser(allModules);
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

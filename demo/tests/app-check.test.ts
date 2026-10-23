import { describe, expect, test } from 'vitest';
import { createInspectorParser } from '../inspector';
import {
  headings,
  bold,
  italics,
  inlineCode,
  codeBlocks,
  blockquotes,
  lists,
  hr,
  links,
  images,
  brs,
  htmlWhitelist,
  indentedCodeBlocks,
} from '../../src/index';

describe('Check all samples and modules with inspector', () => {
  const allModules = [
    { name: 'headings', plugin: headings },
    { name: 'bold', plugin: bold },
    { name: 'italics', plugin: italics },
    { name: 'inlineCode', plugin: inlineCode },
    { name: 'links', plugin: links },
    { name: 'images', plugin: images },
    { name: 'codeBlocks', plugin: codeBlocks },
    { name: 'blockquotes', plugin: blockquotes },
    { name: 'lists', plugin: lists },
    { name: 'hr', plugin: hr },
    { name: 'brs', plugin: brs },
    { name: 'indentedCodeBlocks', plugin: indentedCodeBlocks },
    { name: 'htmlWhitelist', plugin: htmlWhitelist() },
  ];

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
});

import { describe, expect, test } from 'vitest';
import { generateParserCode, MODULE_OPTIONS_META } from '../code-snippet';

const EXPECTED_FACTORY_MODULES = [
  'alerts',
  'attrs',
  'autolink',
  'brs',
  'codeAnnotations',
  'codeGroups',
  'codeHighlight',
  'commonmarkSpec',
  'containers',
  'emojis',
  'frontmatter',
  'headingIds',
  'htmlWhitelist',
  'markdownInHtml',
  'math',
  'safeOutput',
  'toc',
] as const;

describe('generateParserCode', () => {
  test('generates minimal core snippet when 0 modules are active', () => {
    const code = generateParserCode([]);
    expect(code).toBe(
      [
        "import { tinyMarkdown } from 'tinymkdown';",
        '',
        'const md = tinyMarkdown();',
        'const html = md(markdown).html();',
      ].join('\n'),
    );
  });

  test('uses single-line import for <= 3 total imports and bare identifiers for non-configurable modules', () => {
    const code = generateParserCode(['bold', 'italics']);
    expect(code).toBe(
      [
        "import { tinyMarkdown, bold, italics } from 'tinymkdown';",
        '',
        'const md = tinyMarkdown(',
        '  bold,',
        '  italics,',
        ');',
        'const html = md(markdown).html();',
      ].join('\n'),
    );
  });

  test('uses multi-line import for > 3 total imports and deduplicates module ids', () => {
    const code = generateParserCode(['headings', 'bold', 'italics', 'bold']);
    expect(code).toContain("import {\n  tinyMarkdown,\n  headings,\n  bold,\n  italics,\n} from 'tinymkdown';");
    const [, parserPart] = code.split('const md = tinyMarkdown(');
    expect(parserPart.match(/\bbold,/g)).toHaveLength(1);
  });

  test('renders configurable factory modules with commented options and exact defaults', () => {
    const code = generateParserCode(['autolink', 'brs', 'toc']);
    expect(code).toContain('  autolink({\n');
    expect(code).toContain('    // emails: false, // default: false');
    expect(code).toContain('    // bareDomains: false, // default: false');
    expect(code).toContain('    // bareUrls: true, // default: true');
    expect(code).toContain('  brs({\n    // breaks: false, // default: false\n  }),');
    expect(code).toContain('    // minLevel: 2, // default: 2');
    expect(code).toContain('    // maxLevel: 3, // default: 3');
    expect(code).toContain("    // listType: 'ul', // default: 'ul'");
    expect(code).toContain("    // className: 'table-of-contents', // default: 'table-of-contents'");
    expect(code.endsWith('const html = md(markdown).html();')).toBe(true);
  });

  test.each([
    ['basic', ['headings', 'bold', 'italics', 'inlineCode', 'links']],
    [
      'standard',
      ['headings', 'bold', 'italics', 'inlineCode', 'links', 'referenceLinks', 'images', 'codeBlocks', 'blockquotes', 'lists', 'hr', 'brs'],
    ],
    [
      'qa',
      ['headings', 'bold', 'italics', 'inlineCode', 'links', 'referenceLinks', 'images', 'codeBlocks', 'blockquotes', 'lists', 'hr', 'brs', 'tables', 'strikethrough', 'indentedCodeBlocks', 'autolink', 'typography', 'htmlWhitelist'],
    ],
    [
      'gfmSafe',
      ['headings', 'emphasis', 'inlineCode', 'links', 'referenceLinks', 'images', 'codeBlocks', 'blockquotes', 'lists', 'hr', 'brs', 'tables', 'strikethrough', 'taskLists', 'autolink', 'indentedCodeBlocks', 'htmlWhitelist'],
    ],
    [
      'gfm',
      ['headings', 'emphasis', 'inlineCode', 'links', 'referenceLinks', 'images', 'codeBlocks', 'blockquotes', 'lists', 'hr', 'brs', 'tables', 'strikethrough', 'taskLists', 'autolink', 'indentedCodeBlocks', 'htmlUnrestricted'],
    ],
    [
      'commonmark',
      ['headings', 'emphasis', 'inlineCode', 'links', 'referenceLinks', 'images', 'codeBlocks', 'blockquotes', 'lists', 'hr', 'brs', 'indentedCodeBlocks', 'autolink', 'htmlUnrestricted'],
    ],
    [
      'vitepress',
      ['headings', 'emphasis', 'inlineCode', 'links', 'referenceLinks', 'images', 'codeBlocks', 'blockquotes', 'lists', 'hr', 'brs', 'tables', 'strikethrough', 'taskLists', 'autolink', 'indentedCodeBlocks', 'htmlUnrestricted', 'frontmatter', 'footnotes', 'emojis', 'headingIds', 'toc', 'containers', 'alerts', 'attrs', 'codeAnnotations', 'codeGroups', 'safeOutput'],
    ],
  ])('includes preset match tip when active modules match %s', (presetName, moduleIds) => {
    const code = generateParserCode(moduleIds);
    expect(code).toContain(
      `// Tip: this selection matches the built-in \`${presetName}\` preset ('tinymkdown/presets')`,
    );
  });

  test('omits preset tip when module selection does not match a built-in preset', () => {
    const code = generateParserCode(['headings', 'bold', 'toc']);
    expect(code).not.toContain('// Tip: this selection matches');
  });

  test('has audited option metadata for every factory module in the playground registry', () => {
    expect(Object.keys(MODULE_OPTIONS_META).sort()).toEqual([...EXPECTED_FACTORY_MODULES].sort());
    for (const id of EXPECTED_FACTORY_MODULES) {
      const meta = MODULE_OPTIONS_META[id];
      expect(meta.length).toBeGreaterThan(0);
      for (const opt of meta) {
        expect(opt.name.length).toBeGreaterThan(0);
        expect(opt.example.length).toBeGreaterThan(0);
        expect(opt.defaultNote.length).toBeGreaterThan(0);
      }
    }
  });
});

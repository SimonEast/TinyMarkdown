import { existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { mkdtempSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import katex from 'katex';
import * as tinyMd from 'tinymkdown';
import * as presets from 'tinymkdown/presets';
import * as streaming from 'tinymkdown/streaming';
import { afterEach, describe, expect, test } from 'vitest';
import {
  buildLlmsArtifacts,
  DOCS_BASE_URL,
  findWidgetTagEnd,
  parseFrontmatter,
  parseJsLiteral,
  parseSidebarGroups,
  parseWidgetTag,
  rewriteInternalLinks,
  stripVitePressNoise,
  transformContainers,
  transformMarkdownForLlm,
} from '../build-llms.mjs';

const engine = { tinyMd, presets, streaming, katex };

describe('parseFrontmatter()', () => {
  test.each([
    [
      'quoted title and plain description',
      '---\ntitle: "Hello World"\ndescription: Simple docs page\n---\n# Body',
      { title: 'Hello World', description: 'Simple docs page' },
      '# Body',
    ],
    [
      'single-quoted title with escaped quote',
      "---\ntitle: 'Tiny''s Guide'\n---\nText",
      { title: "Tiny's Guide" },
      'Text',
    ],
    [
      'no frontmatter present',
      '# Heading\n\nParagraph',
      {},
      '# Heading\n\nParagraph',
    ],
  ])('%s', (_label, input, expectedMeta, expectedBody) => {
    const result = parseFrontmatter(input);
    expect(result.frontmatter).toEqual(expectedMeta);
    expect(result.body).toBe(expectedBody);
  });
});

describe('parseJsLiteral()', () => {
  test.each([
    ['single-quoted string', "'hello\\nworld'", 'hello\nworld'],
    ['backtick template literal', '`line 1\nline 2`', 'line 1\nline 2'],
    ['array of strings', "['bold', 'lists',]", ['bold', 'lists']],
    ['boolean and number', 'true', true],
    ['negative float', '-12.5', -12.5],
    [
      'nested object with trailing commas',
      `{
        markdownInHtml: {
          allowedTags: ['my-callout', 'my-card'],
          allowedAttributes: ['type', 'data-*'],
        },
        htmlWhitelist: {
          tags: ['my-badge'],
          tagAttributes: { 'my-badge': ['label', 'tone'] },
        },
      }`,
      {
        markdownInHtml: {
          allowedTags: ['my-callout', 'my-card'],
          allowedAttributes: ['type', 'data-*'],
        },
        htmlWhitelist: {
          tags: ['my-badge'],
          tagAttributes: { 'my-badge': ['label', 'tone'] },
        },
      },
    ],
  ])('%s', (_label, input, expected) => {
    expect(parseJsLiteral(input)).toEqual(expected);
  });

  test('rejects arbitrary JS expressions instead of evaluating them', () => {
    expect(() => parseJsLiteral('process.exit(1)')).toThrow(SyntaxError);
  });
});

describe('findWidgetTagEnd() & parseWidgetTag()', () => {
  test('ignores `/>` inside backtick template literal attribute', () => {
    const source = [
      '<LiveMarkdownExample',
      '  title="Custom elements"',
      '  :modules="[\'markdownInHtml\', \'htmlWhitelist\']"',
      '  :module-options="{\n    htmlWhitelist: { tags: [\'my-badge\'] },\n  }"',
      '  :markdown="`<my-badge label=&quot;Beta&quot; />\n\n**Hi**`"',
      '/>',
      '\nAfter widget',
    ].join('\n');

    const end = findWidgetTagEnd(source, 0);
    expect(end).toBeGreaterThan(0);
    expect(source.slice(end)).toBe('\n\nAfter widget');

    const parsed = parseWidgetTag(source.slice(0, end));
    expect(parsed.tagName).toBe('LiveMarkdownExample');
    expect(parsed.props.title).toBe('Custom elements');
    expect(parsed.props.modules).toEqual(['markdownInHtml', 'htmlWhitelist']);
    expect(parsed.props.moduleOptions).toEqual({
      htmlWhitelist: { tags: ['my-badge'] },
    });
    expect(parsed.props.markdown).toBe('<my-badge label="Beta" />\n\n**Hi**');
  });

  test('decodes plain HTML entities in static markdown attribute', () => {
    const tag = `<LiveMarkdownExample title="Entities" preset="gfmSafe" markdown="Hi &quot;world&quot;&#10;&#10;&lt;script&gt;alert(1)&lt;/script&gt;" />`;
    const parsed = parseWidgetTag(tag);
    expect(parsed.props.markdown).toBe('Hi "world"\n\n<script>alert(1)</script>');
  });
});

describe('transformMarkdownForLlm()', () => {
  test('expands <LiveMarkdownExample> with real TinyMarkdown output and KaTeX', () => {
    const raw = [
      '---',
      'title: Demo',
      'description: Demo page',
      '---',
      '# Math',
      '',
      '<LiveMarkdownExample',
      '  title="KaTeX demo"',
      '  preset="gfmSafe"',
      '  :katex="true"',
      `  :markdown="'Energy $E = mc^2$'"`,
      '/>',
    ].join('\n');

    const { markdown } = transformMarkdownForLlm(raw, { engine });
    expect(markdown).not.toContain('---');
    expect(markdown).not.toContain('<LiveMarkdownExample');
    expect(markdown).toContain('#### Example: KaTeX demo');
    expect(markdown).toContain('**Input Markdown:**');
    expect(markdown).toContain('**TypeScript:**');
    expect(markdown).toContain("import katex from 'katex';");
    expect(markdown).toContain('**Rendered HTML:**');
    expect(markdown).toContain('katex');
  });

  test('expands <LiveStreamExample> using streaming buffer and widens code fence when input contains triple backticks', () => {
    const raw = `<LiveStreamExample
  title="Stream demo"
  preset="gfmSafe"
  :chunk-size="4"
  :interval-ms="50"
  :auto-heal="true"
  :markdown="'Hello **bold**\n\n\`\`\`ts\nconst x = 1;\n\`\`\`'"
/>`;

    const { markdown } = transformMarkdownForLlm(raw, { engine });
    expect(markdown).not.toContain('<LiveStreamExample');
    expect(markdown).toContain('#### Streaming Example: Stream demo');
    expect(markdown).toContain('chunk size `4`');
    expect(markdown).toContain('interval `50ms`');
    expect(markdown).toContain('auto-heal `on`');
    expect(markdown).toContain('createMarkdownStream');
    expect(markdown).toContain('````markdown');
    expect(markdown).toContain('<strong>bold</strong>');
    expect(markdown).toContain('<code class="language-ts">');
  });

  test('converts VitePress containers, strips Badge/div noise, and rewrites internal links outside code fences', () => {
    const raw = [
      '::: tip Helpful note',
      'Read [Streaming](/learn/streaming#auto-heal).',
      ':::',
      '',
      'Feature <Badge text="New" type="tip" /> <div id="anchor"></div>',
      '',
      '```md',
      '::: tip Keep literal inside code',
      '[keep](/learn/streaming)',
      '```',
    ].join('\n');

    const { markdown } = transformMarkdownForLlm(raw);
    expect(markdown).toContain('> **Tip: Helpful note**');
    expect(markdown).toContain(`(${DOCS_BASE_URL}learn/streaming.md#auto-heal)`);
    expect(markdown).toContain('Feature (New)');
    expect(markdown).not.toContain('<div id="anchor"></div>');
    expect(markdown).toContain('::: tip Keep literal inside code');
    expect(markdown).toContain('[keep](/learn/streaming)');
  });

  test('standalone helpers handle containers, noise, and links cleanly', () => {
    expect(transformContainers('::: warning\nBe careful\n:::')).toBe(
      '> **Warning**\n> Be careful',
    );
    expect(stripVitePressNoise('A <Badge text="v1" /> B')).toBe('A (v1) B');
    expect(rewriteInternalLinks('[Core](/reference/core)')).toBe(
      `[Core](${DOCS_BASE_URL}reference/core.md)`,
    );
    expect(rewriteInternalLinks('[Site](/TinyMarkdown/)')).toBe('[Site](/TinyMarkdown/)');
  });
});

describe('parseSidebarGroups()', () => {
  test('extracts grouped links from docs/.vitepress/config.mts', () => {
    const configSource = readFileSync(resolve(process.cwd(), 'docs/.vitepress/config.mts'), 'utf8');
    const groups = parseSidebarGroups(configSource);
    expect(groups.map((g) => g.text)).toEqual(['Quick Start', 'Learn', 'Guides', 'Reference']);
    const totalItems = groups.reduce((sum, g) => sum + g.items.length, 0);
    expect(totalItems).toBe(24);
  });
});

describe('buildLlmsArtifacts()', () => {
  const tempDirs = [];

  afterEach(() => {
    while (tempDirs.length > 0) {
      rmSync(tempDirs.pop(), { recursive: true, force: true });
    }
  });

  test('emits llms.txt, docs/llms.txt, docs/llms-full.txt, and all 25 per-page .md files with zero raw widgets', async () => {
    const outDir = mkdtempSync(resolve(tmpdir(), 'tmd-llms-'));
    tempDirs.push(outDir);

    const result = await buildLlmsArtifacts({ outDir, engine });
    expect(result.pageCount).toBe(25);
    expect(existsSync(result.rootLlmsPath)).toBe(true);
    expect(existsSync(result.docsLlmsPath)).toBe(true);
    expect(existsSync(result.docsLlmsFullPath)).toBe(true);

    const rootLlms = readFileSync(result.rootLlmsPath, 'utf8');
    expect(rootLlms).toContain('https://simoneast.github.io/TinyMarkdown/docs/llms.txt');
    expect(rootLlms).toContain('tinymkdown');

    const docsLlms = readFileSync(result.docsLlmsPath, 'utf8');
    expect(docsLlms).toContain(`Base URL: ${DOCS_BASE_URL}`);
    expect(docsLlms).toContain('## Quick Start');
    expect(docsLlms).toContain('## Learn');
    expect(docsLlms).toContain('## Guides');
    expect(docsLlms).toContain('## Reference');
    expect(docsLlms).toContain('(guides/custom-components-without-mdx.md)');

    const docsFull = readFileSync(result.docsLlmsFullPath, 'utf8');
    expect(docsFull).not.toMatch(/<(?:LiveMarkdownExample|LiveStreamExample)\b/);
    expect(docsFull).toContain('#### Example: Allowlisted custom elements (Safe Mode)');
    expect(docsFull).toContain('#### Streaming Example: AI streaming response');
  });
});

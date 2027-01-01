import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vitepress';

export default defineConfig({
  title: 'TinyMarkdown',
  description:
    'A tiny, zero-dependency, XSS-safe Markdown-to-HTML parser for JavaScript and TypeScript.',
  base: '/TinyMarkdown/docs/',
  outDir: '../dist-site/docs',
  cleanUrls: true,
  appearance: true,
  srcExclude: [
    'SECURITY.md',
    'RELEASE.md',
  ],
  head: [
    [
      'link',
      {
        rel: 'icon',
        type: 'image/svg+xml',
        href: '/TinyMarkdown/docs/favicon.svg',
      },
    ],
  ],
  transformHead({ pageData }) {
    const mdPath = pageData.relativePath.replace(/\\/g, '/');
    return [
      [
        'link',
        {
          rel: 'describedby',
          href: '/TinyMarkdown/docs/llms.txt',
        },
      ],
      [
        'link',
        {
          rel: 'alternate',
          type: 'text/markdown',
          href: `/TinyMarkdown/docs/${mdPath}`,
        },
      ],
    ];
  },
  themeConfig: {
    nav: [
      { text: 'Home / Playground', link: 'https://simoneast.github.io/TinyMarkdown/', target: '_self' },
      { text: 'Quick Start', link: '/quick-start/browser' },
      { text: 'Learn', link: '/learn/why-tinymarkdown' },
      { text: 'Guides', link: '/guides/user-comments-and-chat' },
      { text: 'Reference', link: '/reference/core' },
    ],
    sidebar: [
      {
        text: 'Quick Start',
        items: [
          { text: 'Browser & Bundlers', link: '/quick-start/browser' },
          { text: 'LLM & Chat Streaming', link: '/quick-start/streaming' },
          { text: 'Node.js, Deno, Bun & SSR', link: '/quick-start/node-ssr' },
        ],
      },
      {
        text: 'Learn',
        items: [
          { text: 'Why TinyMarkdown?', link: '/learn/why-tinymarkdown' },
          { text: 'Core Engine & Plugins', link: '/learn/core-and-plugins' },
          { text: 'Presets & Options', link: '/learn/presets-and-options' },
          { text: '6-Phase Pipeline & IR', link: '/learn/pipeline-and-ir' },
          { text: 'CommonMark Parity', link: '/learn/commonmark-parity' },
          { text: 'HTML Entities', link: '/learn/html-entities' },
          { text: 'Streaming & Auto-Healing', link: '/learn/streaming' },
          { text: 'Security & Threat Models', link: '/learn/security' },
        ],
      },
      {
        text: 'Guides',
        items: [
          { text: 'User Comments, Chat & Q&A', link: '/guides/user-comments-and-chat' },
          { text: 'LLM Streaming Chat', link: '/guides/llm-streaming-chat' },
          { text: 'Syntax Highlighting & Math', link: '/guides/syntax-highlighting-and-math' },
          { text: 'Docs Site & Blog', link: '/guides/docs-site-and-blog' },
          { text: 'Custom Components Without MDX', link: '/guides/custom-components-without-mdx' },
          { text: 'Node.js, SSR & rehype', link: '/guides/node-ssr-and-rehype' },
          { text: 'Write a Custom Plugin', link: '/guides/writing-a-custom-plugin' },
          { text: 'Migrating to TinyMarkdown', link: '/guides/migrating-to-tinymarkdown' },
        ],
      },
      {
        text: 'Reference',
        items: [
          { text: 'Core API', link: '/reference/core' },
          { text: 'Presets', link: '/reference/presets' },
          { text: 'Streaming API', link: '/reference/streaming' },
          { text: 'Core & Security Modules', link: '/reference/modules-core' },
          { text: 'Extension & Utility Modules', link: '/reference/modules-extensions' },
        ],
      },
    ],
    search: {
      provider: 'local',
    },
    outline: [2, 3],
    editLink: {
      pattern: 'https://github.com/SimonEast/TinyMarkdown/edit/main/docs/:path',
      text: 'Edit this page on GitHub',
    },
    socialLinks: [
      { icon: 'github', link: 'https://github.com/SimonEast/TinyMarkdown' },
    ],
    footer: {
      message: 'Released under the MIT License.',
      copyright:
        '<a href="https://github.com/SimonEast/TinyMarkdown/issues/new?title=Docs%3A%20">Suggest a doc improvement</a> &middot; <a href="/TinyMarkdown/docs/llms.txt">llms.txt</a>',
    },
  },
  vite: {
    resolve: {
      alias: {
        // Longer subpath aliases must precede the bare package alias so Vite matches them first.
        'tinymkdown/presets': fileURLToPath(
          new URL('../../src/presets/index.ts', import.meta.url),
        ),
        'tinymkdown/streaming': fileURLToPath(
          new URL('../../src/streaming/index.ts', import.meta.url),
        ),
        tinymkdown: fileURLToPath(
          new URL('../../src/index.ts', import.meta.url),
        ),
      },
    },
  },
});

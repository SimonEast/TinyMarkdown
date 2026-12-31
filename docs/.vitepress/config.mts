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
    'MODULES.md',
    'PRESETS.md',
    'RECIPES.md',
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
  themeConfig: {
    nav: [
      { text: 'Home / Playground', link: 'https://simoneast.github.io/TinyMarkdown/', target: '_self' },
      { text: 'Quick Start', link: '/#quick-start' },
      { text: 'Learn', link: '/#learn' },
      { text: 'Guides', link: '/#guides' },
      { text: 'Reference', link: '/#reference' },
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
        '<a href="https://github.com/SimonEast/TinyMarkdown/issues/new?title=Docs%3A%20">Suggest a doc improvement</a>',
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

import { describe, expect, test, vi } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { codeBlocks } from '../codeBlocks';
import { indentedCodeBlocks } from '../indentedCodeBlocks';
import { safeOutput } from '../safeOutput';
import {
  codeHighlight,
  prismHighlighter,
  shikiHighlighter,
  type PrismLike,
  type ShikiHighlighterLike,
} from '../codeHighlight';

function createMockShiki(loadedLangs: string[] = ['typescript', 'javascript', 'bash']): ShikiHighlighterLike {
  return {
    getLoadedLanguages: () => loadedLangs,
    codeToHtml: (code, opts) => {
      const lang = String(opts.lang);
      if (!loadedLangs.includes(lang)) {
        throw new Error(`Language '${lang}' is not included in this bundle`);
      }
      const themeAttr =
        typeof opts.theme === 'string'
          ? `data-theme="${opts.theme}"`
          : `data-themes="${Object.keys((opts.themes as Record<string, string>) ?? {}).join(',')}"`;
      const escaped = code
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      return `<pre class="shiki" ${themeAttr} tabindex="0"><code><span class="line">${escaped}</span></code></pre>`;
    },
  };
}

function createMockPrism(): PrismLike {
  return {
    languages: {
      javascript: { name: 'javascript' },
      typescript: { name: 'typescript' },
      html: { name: 'html' },
    },
    highlight: (code, _grammar, lang) => {
      const escaped = code
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      return `<span class="token lang-${lang}">${escaped}</span>`;
    },
  };
}

describe('codeHighlight module', () => {
  test('acts as a safe no-op when called with no options', () => {
    const md = tinyMarkdown(codeBlocks, codeHighlight());
    const out = md('```js\nconst x = 1;\n```').html();
    expect(out).toBe('<pre><code class="language-js">const x = 1;\n</code></pre>');
  });

  test('replaces full <pre> block when highlighter returns Shiki-style HTML', () => {
    const shiki = createMockShiki(['typescript']);
    const md = tinyMarkdown(
      codeBlocks,
      codeHighlight({
        highlight: shikiHighlighter(shiki, { theme: 'github-dark' }),
      })
    );
    const out = md('```typescript\nconst a: number = 1 < 2 ? 1 : 0;\n```').html();
    expect(out).toBe(
      '<pre class="shiki" data-theme="github-dark" tabindex="0"><code><span class="line">const a: number = 1 &lt; 2 ? 1 : 0;\n</span></code></pre>'
    );
  });

  test('supports dual-theme Shiki options', () => {
    const shiki = createMockShiki(['javascript']);
    const md = tinyMarkdown(
      codeBlocks,
      codeHighlight({
        highlight: shikiHighlighter(shiki, {
          themes: { light: 'github-light', dark: 'github-dark' },
        }),
      })
    );
    const out = md('```javascript\nconsole.log(1);\n```').html();
    expect(out).toContain('data-themes="light,dark"');
    expect(out).toContain('<span class="line">console.log(1);\n</span>');
  });

  test('injects inner HTML when highlighter returns Prism-style markup', () => {
    const prism = createMockPrism();
    const md = tinyMarkdown(
      codeBlocks,
      codeHighlight({
        highlight: prismHighlighter(prism),
      })
    );
    const out = md('```typescript\nconst x = 42;\n```').html();
    expect(out).toBe(
      '<pre><code class="language-typescript"><span class="token lang-typescript">const x = 42;\n</span></code></pre>'
    );
  });

  test('performs lossless HTML entity round-trip (&lt;, &gt;, &amp;, &quot;, &#39;, &amp;lt;)', () => {
    const seen: string[] = [];
    const md = tinyMarkdown(
      codeBlocks,
      codeHighlight({
        highlight: (code) => {
          seen.push(code);
          return `<span class="ok">${code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</span>`;
        },
      })
    );
    const raw = `<div>"hello" & 'world' &lt;not-decoded&gt;</div>\n`;
    const out = md('```html\n' + raw + '```').html();
    expect(seen).toEqual([raw]);
    expect(out).toBe(
      '<pre><code class="language-html"><span class="ok">&lt;div&gt;"hello" &amp; \'world\' &amp;lt;not-decoded&amp;gt;&lt;/div&gt;\n</span></code></pre>'
    );
  });

  test('falls back cleanly when highlight returns null or undefined', () => {
    const md = tinyMarkdown(
      codeBlocks,
      codeHighlight({
        highlight: (_code, lang) => (lang === 'unknown' ? null : undefined),
      })
    );
    expect(md('```unknown\n<script>alert(1)</script>\n```').html()).toBe(
      '<pre><code class="language-unknown">&lt;script&gt;alert(1)&lt;/script&gt;\n</code></pre>'
    );
    expect(md('```other\n<b>bold</b>\n```').html()).toBe(
      '<pre><code class="language-other">&lt;b&gt;bold&lt;/b&gt;\n</code></pre>'
    );
  });

  test('falls back safely and invokes onError when highlighter throws', () => {
    const onError = vi.fn();
    const err = new Error('boom');
    const md = tinyMarkdown(
      codeBlocks,
      codeHighlight({
        highlight: () => {
          throw err;
        },
        onError,
      })
    );
    const out = md('```js\n<img src=x onerror=alert(1)>\n```').html();
    expect(out).toBe(
      '<pre><code class="language-js">&lt;img src=x onerror=alert(1)&gt;\n</code></pre>'
    );
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(err, 'js');
  });

  test('shikiHighlighter falls back when language is not in getLoadedLanguages()', () => {
    const shiki = createMockShiki(['javascript']);
    const codeToHtmlSpy = vi.spyOn(shiki, 'codeToHtml');
    const md = tinyMarkdown(
      codeBlocks,
      codeHighlight({
        highlight: shikiHighlighter(shiki, { theme: 'github-dark' }),
      })
    );
    const out = md('```rust\nfn main() {}\n```').html();
    expect(out).toBe('<pre><code class="language-rust">fn main() {}\n</code></pre>');
    expect(codeToHtmlSpy).not.toHaveBeenCalled();
  });

  test('shikiHighlighter works when getLoadedLanguages is omitted', () => {
    const shiki: ShikiHighlighterLike = {
      codeToHtml: (code, opts) => `<pre class="shiki"><code>${opts.lang}:${code}</code></pre>`,
    };
    const md = tinyMarkdown(
      codeBlocks,
      codeHighlight({
        highlight: shikiHighlighter(shiki, { theme: 'nord' }),
      })
    );
    expect(md('```py\nx=1\n```').html()).toBe('<pre class="shiki"><code>py:x=1\n</code></pre>');
  });

  test('prismHighlighter falls back on unloaded grammar and ignores prototype keys', () => {
    const prism = createMockPrism();
    const highlightSpy = vi.spyOn(prism, 'highlight');
    const md = tinyMarkdown(
      codeBlocks,
      codeHighlight({
        highlight: prismHighlighter(prism),
      })
    );
    expect(md('```elixir\ndef f, do: 1\n```').html()).toBe(
      '<pre><code class="language-elixir">def f, do: 1\n</code></pre>'
    );
    expect(md('```constructor\nfoo\n```').html()).toBe(
      '<pre><code class="language-constructor">foo\n</code></pre>'
    );
    expect(md('```toString\nbar\n```').html()).toBe(
      '<pre><code class="language-toString">bar\n</code></pre>'
    );
    expect(highlightSpy).not.toHaveBeenCalled();
  });

  test('resolves language aliases and ignores prototype keys in aliases', () => {
    const seenLangs: string[] = [];
    const md = tinyMarkdown(
      codeBlocks,
      codeHighlight({
        aliases: { ts: 'typescript', sh: 'bash' },
        highlight: (code, lang) => {
          seenLangs.push(lang);
          return `[${lang}]${code}`;
        },
      })
    );
    expect(md('```ts\n1\n```\n\n```SH\n2\n```\n\n```toString\n3\n```').html()).toBe(
      '<pre><code class="language-ts">[typescript]1\n</code></pre>\n' +
        '<pre><code class="language-SH">[bash]2\n</code></pre>\n' +
        '<pre><code class="language-toString">[toString]3\n</code></pre>'
    );
    expect(seenLangs).toEqual(['typescript', 'bash', 'toString']);
  });

  test('leaves blocks without language-* class untouched unless fallbackLang is set', () => {
    const highlight = vi.fn((code: string, lang: string) => `<span class="${lang}">${code}</span>`);
    const mdNoFallback = tinyMarkdown(codeBlocks, indentedCodeBlocks, codeHighlight({ highlight }));
    expect(mdNoFallback('```\nplain\n```').html()).toBe('<pre><code>plain\n</code></pre>');
    expect(mdNoFallback('    indented').html()).toBe('<pre><code>indented\n</code></pre>');
    expect(highlight).not.toHaveBeenCalled();

    const mdWithFallback = tinyMarkdown(
      codeBlocks,
      indentedCodeBlocks,
      codeHighlight({ highlight, fallbackLang: 'text' })
    );
    expect(mdWithFallback('```\nplain\n```').html()).toBe(
      '<pre><code class="language-text"><span class="text">plain\n</span></code></pre>'
    );
    expect(mdWithFallback('    indented').html()).toBe(
      '<pre><code class="language-text"><span class="text">indented\n</span></code></pre>'
    );
  });

  test('preserves surrounding HTML and handles multiple code blocks', () => {
    const md = tinyMarkdown(
      codeBlocks,
      codeHighlight({
        highlight: (code, lang) => `<em>${lang}</em>:${code}`,
      })
    );
    const out = md('Before\n\n```js\na\n```\n\nMiddle\n\n```py\nb\n```\n\nAfter').html();
    expect(out).toBe(
      '<p>Before</p>\n' +
        '<pre><code class="language-js"><em>js</em>:a\n</code></pre>\n' +
        '<p>Middle</p>\n' +
        '<pre><code class="language-py"><em>py</em>:b\n</code></pre>\n' +
        '<p>After</p>'
    );
  });

  test('runs at render priority 50 (before safeOutput at 95)', () => {
    const plugin = codeHighlight({ highlight: (c) => c });
    expect(plugin[0].phase).toBe('render');
    expect(plugin[0].priority).toBe(50);

    const safe = safeOutput();
    expect(safe[0].priority).toBe(95);
    expect(plugin[0].priority!).toBeLessThan(safe[0].priority!);
  });

  test('scans adversarial repeated <pre><code> inputs in linear time (< 50ms)', () => {
    const md = tinyMarkdown(
      codeBlocks,
      codeHighlight({
        highlight: (code) => code,
      })
    );
    const adversarial = '<pre><code class="language-js">'.repeat(5000);
    const renderHook = codeHighlight({ highlight: (code) => code })[0];
    const start = performance.now();
    const res = (renderHook.transform as (html: string) => string)(adversarial);
    const elapsed = performance.now() - start;
    expect(res).toBe(adversarial);
    expect(elapsed).toBeLessThan(50);

    // Also verify end-to-end with unclosed fence inside Markdown
    const unclosed = '```js\n' + 'x = 1;\n'.repeat(2000);
    const start2 = performance.now();
    md(unclosed).html();
    expect(performance.now() - start2).toBeLessThan(50);
  });
});

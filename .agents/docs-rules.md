# TinyMarkdown Documentation Rules

Standards for all human-facing documentation in this repository (`README.md` and published pages under `docs/`).

## Voice & Terminology

- Use canonical terms from [`GLOSSARY.md`](../GLOSSARY.md) in one consistent sense.
- Match tone to the page type: warm and concrete on Learn/Tutorial pages, friendly and task-first on Guides and Quick Starts, short and declarative on Reference pages.
- Avoid the phrase `"Plain English"` in user-facing copy.

## Bundle Size Formatting
- **Keep exact byte/KB bundle stats out of VitePress docs pages:** Exact bundle sizes drift quickly as code evolves. In VitePress Quick Starts, Learn pages, Guides, and Reference prose, use clean generalized statements (e.g., *"under 1 KB gzipped"*, *"a compact subset table"*, *"several KB"*) and link readers to the live showcase Sizes & Parity panel (`https://simoneast.github.io/TinyMarkdown/#stats`) for exact build-generated numbers.

- Write **`bytes`** instead of **`B`** (for example, `982 bytes gzipped`, not `982 B min+gzip`).
- Format sizes in **`KB`** once they exceed `1.5 KB` (`> 1,536 bytes`, for example, `1.88 KB` or `25.16 KB`); keep smaller values in `bytes`.
- Keep bundle counts, module counts, preset lists, and CommonMark parity numbers synced with `npm run docs:stats`.

## Public-Only Content

- Keep published docs strictly for end users. Move maintainer notes, build workarounds, ticket/PR history, and test-harness mechanics to `AGENTS.md` or `.agents/`.
- Exclude internal or unmigrated Markdown files inside `docs/` via `srcExclude` in `docs/.vitepress/config.mts`.
- Never publish `TODO` placeholders, aging words (`"new"`, `"recently"`, `"currently"`), or internal status labels.

## Examples & Coverage

- Verify every code snippet and output against the real TinyMarkdown source or built package output; never invent or hand-round results.
- Keep `docs/.vitepress/config.mts` Vite aliases aligned with `src/index.ts`, `src/presets/index.ts`, and `src/streaming/index.ts` so interactive components import live source directly.
- Maintain 100% public export coverage in Reference docs and zero broken internal links (`vitepress build docs`).
- Keep `package.json` `"files"` scoped strictly to library artifacts (`dist`, `README.md`, `LICENSE`) so `npm pack --dry-run` excludes `docs/`.

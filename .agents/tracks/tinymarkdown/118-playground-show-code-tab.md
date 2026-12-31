---
ID: 118
Title: Playground "Show Code" Tab with Dynamic JS/TS Parsing Snippet & Active Module Options
Status: resolved
Priority: high
Review: auto
Type: feature
Track: tinymarkdown
---

# Ticket #118: Playground "Show Code" Tab with Dynamic JS/TS Parsing Snippet & Active Module Options

## Executive Summary + Action Steps
- **Goal**: Add a **"Show Code"** tab to the Playground's right-hand result panel (`index.html`, `demo/app.ts`, `demo/styles.css`) that dynamically generates a copy-ready JS/TS snippet for the parsing step (omitting the markdown input string itself) based on the currently selected modules, listing all available options for every active configurable module with inline comments indicating each option's default value.
- **Action Steps**:
  1. **Audit all configurable factory modules in `src/modules/*.ts`**: Inspect every exported `*Options` interface and default value across all configurable modules in `demo/modules-registry.ts` (e.g., `alerts`, `attrs`, `autolink`, `brs`, `classes`, `codeAnnotations`, `codeGroups`, `codeHighlight`, `commonmarkSpec`, `containers`, `emojis`, `frontmatter`, `headingIds`, `htmlWhitelist`, `markdownInHtml`, `math`, `safeOutput`, `toc`) so every listed option name, type/example, and default is 100% accurate to live code.
  2. **Create `demo/code-snippet.ts`**: Pure, unit-testable generator `generateParserCode(activeModuleIds: readonly string[]): string` (plus exported `MODULE_OPTIONS_META` table) that produces valid, copy-pasteable JS/TS code:
     - Clean `import { tinyMarkdown, ... } from 'tinymkdown';` (single-line for <= 3 imports, tidy multi-line for more).
     - Optional 1-line comment if the active modules exactly match one of the 7 built-in presets (e.g. `// Tip: this selection matches the built-in \`gfmSafe\` preset ('tinymkdown/presets')`).
     - `const md = tinyMarkdown(...)` listing each active module in clean pipeline order:
       - Non-configurable modules as bare identifiers (e.g. `bold,`).
       - Configurable factory modules as `moduleName({\n  // optionName: defaultVal, // default: ...\n}),` so the snippet is immediately runnable as-is (passing `{}` uses all defaults) and developers can uncomment any option to customize it.
       - When 0 modules are active, `const md = tinyMarkdown();`.
     - Parsing call at the bottom without the markdown string itself: `const html = md(markdown).html();`.
  3. **Wire UI in `index.html`, `demo/app.ts`, and `demo/styles.css`**:
     - Add `<button type="button" class="tab-btn" data-tab="code">Show Code</button>` to `.tab-nav` in `index.html` and a matching `#tab-code` pane with a **Copy** button and `<pre class="html-view code-snippet-view"><code id="snippet-code"></code></pre>`.
     - Ensure `#tab-code` and the Copy button look crisp in both Light and Dark modes (`demo/styles.css`).
     - Update `#snippet-code` dynamically on initial load and whenever modules or presets change in `demo/app.ts` (using `textContent` — never `innerHTML` — for XSS safety).
     - Wire the Copy button (`navigator.clipboard.writeText(...)` with `"Copied!"` temporary feedback).
  4. **Tests**:
     - Add unit tests in `demo/tests/code-snippet.test.ts` verifying 0 modules, non-configurable modules, configurable factory modules with option comments + defaults, preset-match tip, valid JS/TS structure, and coverage that every factory module in `demo/modules-registry.ts` has accurate option metadata.
     - Add headless browser UI tests in `demo/tests/ui.test.ts` verifying clicking **Show Code**, dynamic updates when toggling modules in the dropdown, Copy button feedback, and Light/Dark mode visibility.
     - Note: adding `demo/tests/code-snippet.test.ts` increases the repo test file count from `61` → `62`; update `scripts/tests/dump-docs-stats.test.ts` (use a flexible check or `62` — prefer `>= 60` + matching live count or exact `62` per existing style) and `index.html` stats lead if needed so all tests stay green.

## Guardrails
- **Core Engine & Streaming sizes untouched**: `demo/` code must not add a single byte to `dist/` (`Core Engine` stays `982 bytes`, `createMarkdownStream` stays `1,008 bytes`, `npm run size:check` MUST pass).
- **Security**: Always render generated code into `#snippet-code` via `textContent` (never `innerHTML`).
- **UI verification (`AGENTS.md`)**: Verify real computed styles and user interaction flows in `demo/tests/ui.test.ts`.
- **Keep `package.json` at `1.2.1`**.

## Acceptance Criteria
- [x] Playground right panel has a **"Show Code"** tab (`data-tab="code"`) with a **Copy** button and clean code view in both Light and Dark modes.
- [x] Generated JS/TS snippet omits the markdown input string itself (`const html = md(markdown).html();`), updates dynamically on every module/preset selection change, and produces valid, copy-pasteable JS/TS code.
- [x] Every active configurable factory module lists all of its available options as commented properties with their exact defaults (verified against `src/modules/*.ts`).
- [x] Unit tests (`demo/tests/code-snippet.test.ts`) and headless browser UI tests (`demo/tests/ui.test.ts`) pass.
- [x] `npm run typecheck`, `npm run build`, `npm run build:site`, `npm run size:check`, and `npx vitest run --no-color` all pass with 0 failures.

## Changes made [2026-12-31]
- **Model**: unknown
- **Why**: Developers using the interactive Playground needed a copy-ready JS/TS setup snippet matching their live module/preset selection, including exact configurable module options and defaults, without manually transcribing imports and option names.
- **Special things to note**:
  - Audited all 17 configurable factory modules in `demo/modules-registry.ts` directly against `src/modules/*.ts` and `src/internal/linkPolicy.ts` (including shared `LinkRelPolicyOptions`: `allowOpener`, `noreferrer`, `nofollow`). Omitted deprecated `attributes` alias on `htmlWhitelist` in favor of `globalAttributes`.
  - Rendered the generated snippet strictly via `textContent` (`#snippet-code`), never `innerHTML`.
  - `demo/` changes do not touch `src/` or `dist/` (`package.json` remains `1.2.1`, Core Engine `982 bytes`, Streaming `1,008 bytes`).
- **Change outline**:
  - `demo/code-snippet.ts` — new pure module exporting `MODULE_OPTIONS_META`, `ModuleOptionMeta`, and `generateParserCode(activeModuleIds)` with single-line (`<= 3` imports) / multi-line imports, preset-match comment tip across all 7 presets, commented option lines with exact defaults, and `const html = md(markdown).html();`.
  - `index.html` — added `<button type="button" class="tab-btn" data-tab="code">Show Code</button>` and `#tab-code` pane with `#btn-copy-snippet` and `<pre class="html-view code-snippet-view"><code id="snippet-code"></code></pre>`.
  - `demo/styles.css` — added Light/Dark theme-aware `.code-snippet-toolbar`, `.code-snippet-hint`, `.code-copy-btn` (including `.copied` state), and `.code-snippet-view` styles.
  - `demo/app.ts` — wired `currentTab = 'code'`, `lastCodeSnippet` updated via `textContent` on load and every module/preset change, header stats badge line count, and `setupCopySnippet()` clipboard handler with 1.8s `"Copied!"` feedback.
  - `demo/tests/code-snippet.test.ts` — new unit tests covering 0 modules, bare vs factory modules, deduplication, import wrapping, all 7 preset-match tips, and exact factory coverage in `MODULE_OPTIONS_META`.
  - `demo/tests/ui.test.ts` — added headless browser test for Show Code tab visibility, dynamic updates (Core / GFM Safe / toggling `toc`), header line-count badge, Light/Dark computed background change, and Copy button clipboard feedback.
  - `scripts/tests/dump-docs-stats.test.ts` — updated expected repository test file count from `61` to `62`.

## Verification brake
*(Filled in after fresh `/verify-simon` pass)*

- **2026-12-31 — Fresh `/verify-simon` Subagent: `PASS`** (commit `09d6c6a`, `aecbe08..HEAD`, Model: `unknown`). `npm run typecheck` (`0`), `npm run build` (`0`), `npm run build:site` (`0`), `npm run size:check` (Core **`982 bytes`**, Streaming **`1,008 bytes`**), `npx vitest run --no-color`: **`62/62` files, `4,013/4,013` tests** (incl. `13/13` `code-snippet.test.ts` and `19/19` headless `ui.test.ts`). All 17 factory modules verified against `src/modules/*.ts` & `src/internal/linkPolicy.ts`; strict `textContent` rendering confirmed. 0 Critical, 0 Major.

## Code improvement opportunities
- **Share preset definitions between `demo/app.ts` and `demo/code-snippet.ts`**: `PRESET_DEFINITIONS` in `demo/code-snippet.ts` mirrors the preset ID sets in `demo/app.ts`; exporting a single shared map would prevent future drift when presets change.
- **Fallback copy UX when Clipboard API is unavailable**: `setupCopySnippet()` silently returns on `navigator.clipboard.writeText` rejection; showing a brief `"Copy failed"` hint or selecting the `<code id="snippet-code">` text would improve non-HTTPS/restricted browser behavior.
- **Sync `index.html` static test file count on next docs refresh**: Running `npm run docs:stats --refresh` or updating `index.html` stats when convenient will keep any public-facing test-count copy aligned with `62` test files.

## Steps to verify
1. `export PATH="$HOME/.local/node22/bin:$HOME/.local/bin:$PATH"`
2. `npm run typecheck`
3. `npm run build`
4. `npm run build:site`
5. `npm run size:check`
6. `npx vitest run --no-color`

## Completion checklist (do not skip)
- [x] Implementation complete and committed on worktree branch
- [x] Fresh `/verify-simon` subagent returned `PASS`
- [x] All acceptance criteria checked off individually
- [x] Merged `--no-ff` onto `main` and post-merge gates verified

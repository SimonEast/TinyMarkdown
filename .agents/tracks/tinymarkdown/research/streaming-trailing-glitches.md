# Research Report: Streaming Markdown v1 Trailing-Character Glitches (`v1.1`)

- **Branch:** `v1.1` (`TinyMarkdown`)
- **Date:** 2026-12-18
- **Scope:** Empirical audit of truncated trailing constructs across all `v1.1` syntax modules + `completePartialMarkdown`, Strip vs. Auto-Close UX matrix, and architecture recommendation.

---

## Executive Summary + Action Steps

**Recommendation:** Add an **opt-in `stripTrailing` option directly to `completePartialMarkdown(md, { stripTrailing: true })`** (plus fix two small bugs in `completePartialMarkdown` itself), rather than creating an early-phase `block` plugin in `src/engine.ts`.

### Why this wins
1. **Zero Core bloat (`+0 bytes` to Core `912 bytes` gzipped):** `src/engine.ts` has no `'preprocess'` hook phase (`HookPhase = 'block' | 'inline' | 'render'`).
2. **Avoids 5 `block`-priority-1 plugin traps:** Four existing modules (`frontmatter`, `htmlUnrestricted`, `codeBlocks`, `indentedCodeBlocks`) read `context.raw` directly and would desync from a `priority: 1` block mutation; a block plugin would have to re-run `isFenceOpen()` across earlier blocks; it would force callers to maintain **two** `ParserInstance`s (`mdStreaming` vs `mdFinal`); it would run *after* `completePartialMarkdown` (too late to prevent trailing-`\` escaping synthetic closers); and stripping an entire trailing block would emit dangling `<p></p>` unless explicitly popped.
3. **Single-pass coordination:** Stripping trailing incomplete tokens (`\`, `&amp`, `:smi`, `{.clas`, bare `<`, bare `**`/`~~`/`` ` ``, `![alt][ref`, `Note[^1`) in the **same pass** as auto-closing (`**bold`, `` `code ``, `~~strike`) adds only **~180–280 bytes** minified+gzipped to `tinymarkdown/streaming` (tree-shaken to `0 bytes` for non-streaming callers) while preserving all `docs/SECURITY.md` XSS invariants.

### Action Steps
1. **Fix 2 genuine bugs in `completePartialMarkdown` (default behavior, always on):**
   - **Trailing backslash before synthetic closer (`Hello **bold\`):** Currently appends `**` right after `\`, producing `Hello **bold\**` → `<p>Hello *<em>bold*</em></p>` (and breaks `*italic\` and `~~strike\` completely). Fix: strip a dangling unescaped trailing `\` before inserting synthetic emphasis/strikethrough closers (or hold it out of the closer insertion point).
   - **Reference-style image tail (`Look ![alt][ref`):** Currently `![alt`, `![alt]`, and `![alt](url` are stripped, but `![alt][ref` slips through untouched because `scanAndNeutralizeLinks` pops `![alt` on `]` when followed by `[`. Fix: strip trailing `![alt][ref` as well.
2. **Add opt-in `stripTrailing?: boolean` (default `false`) to `CompletePartialMarkdownOptions`:**
   - When enabled, strips trailing incomplete tokens that flash raw syntax and cannot be safely auto-closed: bare `<`, incomplete HTML entities (`&amp`, `&#12`, `&#x1f`), incomplete emoji shortcodes (`:smi`), incomplete `{.attr` blocks, incomplete footnote refs (`[^1`), trailing unescaped `\`, and bare trailing inline openers with no content yet (`*`, `**`, `***`, `_`, `__`, `~~`, `==`, `` ` ``, `` `` ``).
   - Optionally also add `math?: boolean` / `mark?: boolean` (or protect unclosed `$...` / `$$...` from emphasis healing so `Formula $a + *b` does not turn into `Formula $a + <em>b</em>`).
3. **Leave block-level ambiguities (`---` frontmatter, `| a | b` headerless table row, `Title\n-` Setext flash, `::: note`, `> [!NOTE`) out of v1 inline stripping** — or handle them only in Phase 2 (`createMarkdownStream`) where multi-line/block lookahead state exists.
4. **Add character-by-character prefix tests** for `stripTrailing: true` verifying zero XSS regressions, zero ReDoS (`< 50 ms` on 10 KB adversarial inputs), and clean final-frame restoration when `completePartialMarkdown` is bypassed on stream completion.

---

## 1. Empirical Glitch Catalogue (`TinyMarkdown v1.1`)

All outputs below were verified directly against `dist/index.js` (full `allMd` stack with `frontmatter`, `codeBlocks`, `indentedCodeBlocks`, `containers`, `alerts`, `blockquotes`, `tables`, `headings`, `hr`, `lists`, `taskLists`, `footnotes`, `inlineCode`, `math`, `htmlWhitelist`, `htmlEntitiesLite`, `emphasis`, `strikethrough`, `mark`, `subSup`, `brs`, `images`, `links`, `referenceLinks`, `autolink`, `emojis`, `attrs`; plus targeted checks on `htmlUnrestricted`, `markdownInHtml`, and `bold`+`italics`) and `dist/streaming.js` (`completePartialMarkdown`).

| Category | Truncated Example | Raw `v1.1` Rendered Output¹ | Current `completePartialMarkdown` Behavior² | Recommended Strategy³ |
| :--- | :--- | :--- | :--- | :--- |
| **Angle brackets / HTML** | `Hello <` | `<p>Hello &lt;</p>` | Untouched (`Hello <`) — flashes literal `<` | **Strip** (opt-in `stripTrailing`) |
| **Angle brackets / HTML** | `Hello <div` | `<p>Hello &lt;div</p>` | **Already stripped** → `<p>Hello</p>` | **Strip** (done; default on) |
| **Angle brackets / HTML** | `Hello <div class="a` | `<p>Hello &lt;div class="a</p>` | **Already stripped** → `<p>Hello</p>` | **Strip** (done; default on) |
| **Angle brackets / HTML** | `Hello </div` | `<p>Hello &lt;/div</p>` | **Already stripped** → `<p>Hello</p>` | **Strip** (done; default on) |
| **Angle brackets / HTML** | `Hello <!--` / `<!-- draft` | `<p>Hello &lt;!--</p>` | **Already stripped** → `<p>Hello</p>` | **Strip** (done; default on) |
| **Angle brackets / HTML** | `Visit <https://exam` | `<p>Visit &lt;<a href="https://exam">https://exam</a></p>` | **Already stripped** (matched by `/<[a-zA-Z!/]/`) → `<p>Visit</p>` | **Strip** (done; default on) |
| **Angle brackets / HTML** | `Email <user@exam` | `<p>Email &lt;user@exam</p>` | **Already stripped** → `<p>Email</p>` | **Strip** (done; default on) |
| **Angle brackets / HTML** | `Hello <strong>bold</str` | `<p>Hello <strong>bold&lt;/str</p>` | **Already stripped** → `<p>Hello <strong>bold</p>` | **Strip** (done; default on) |
| **Angle brackets / HTML** | `<div class="x">\n**bold` (`htmlUnrestricted`) | `<div class="x">\n**bold` | Heals `**bold**` inside raw HTML block | **Hold** (raw HTML block) |
| **Links** | `Check [text` | `<p>Check [text</p>` | Untouched (`Check [text`) | **Hold** (could be literal `[note]`) |
| **Links** | `Check [text]` | `<p>Check [text]</p>` | Untouched (`Check [text]`) | **Hold** (valid literal text or ref link) |
| **Links** | `Check [text](` | `<p>Check [text](</p>` | **Already neutralized** → `<p>Check text</p>` | **Strip URL / Keep label** (done) |
| **Links** | `Check [text](https://foo` | `<p>Check [text](<a href="https://foo">https://foo</a></p>` | **Already neutralized** → `<p>Check text</p>` | **Strip URL / Keep label** (done) |
| **Links (ref)** | `Check [text][ref` / `[text][` | `<p>Check [text][ref</p>` | Untouched — flashes `[text][ref` | **Strip `[ref` / Keep `text`** (opt-in) |
| **Links (bare autolink)** | `Visit https://ex` | `<p>Visit <a href="https://ex">https://ex</a></p>` | Untouched — live `<a>` mutates `href` on every token | **Hold** (cannot tell when URL ends) |
| **Images** | `Look ![alt` / `Look ![alt]` | `<p>Look ![alt</p>` | **Already stripped** → `<p>Look</p>` | **Strip** (done; default on) |
| **Images** | `Look ![alt](` / `![alt](https://foo` | `<p>Look ![alt](<a href="https://foo">https://foo</a></p>` | **Already stripped** → `<p>Look</p>` (no broken `<img>` fetch) | **Strip** (done; default on) |
| **Images (ref)** | `Look ![alt][ref` | `<p>Look ![alt][ref</p>` | **Bug/Miss:** slips past `scanAndNeutralizeLinks`! | **Strip** (fix in default `links: true`) |
| **Inline code** | `` Run ` `` / `` Run `` `` | `` <p>Run `</p> `` | Untouched — 1-token raw backtick flash | **Strip** (opt-in `stripTrailing`) |
| **Inline code** | `` Run `npm install `` | `` <p>Run `npm install</p> `` | **Already closed** → `<p>Run <code>npm install</code></p>` | **Complete** (done; default on) |
| **Inline code** | `` Run ``code with `tick` `` | `` <p>Run ``code with <code>tick</code></p> `` | **Already closed** → `` <p>Run <code>code with `tick` </code></p> `` | **Complete** (done; default on) |
| **Code fences** | ```` ``` ```` / ```` ```ts ```` | `<pre><code class="language-ts"></code></pre>` | Untouched — `codeBlocks` already renders open fence cleanly | **Hold** (native `v1.1` works) |
| **Code fences** | ```` ```ts\nconst x = 1 ```` | `<pre><code class="language-ts">const x = 1\n</code></pre>` | Untouched — `isFenceOpen()` protects code body | **Hold** (native `v1.1` works) |
| **Code fences (closing)** | ```` ```ts\nconst x = 1\n`` ```` | `<pre>...const x = 1\n``\n</code></pre>` | Untouched — partial closing `` ` `` / `` `` `` flashes inside code | **Strip** trailing partial closer line (opt-in) |
| **Emphasis / Bold** | `Hello *` / `**` / `***` / `_` / `__` | `<p>Hello **</p>` | Untouched — 1-token raw delimiter flash | **Strip** (opt-in `stripTrailing`) |
| **Emphasis / Bold** | `Hello *italic` / `**bold` / `***both` | `<p>Hello **bold</p>` | **Already closed** → `<em>`, `<strong>`, `<em><strong>` | **Complete** (done; default on) |
| **Emphasis / Bold** | `Hello **bold*` / `***both*` / `__bold_` | `<p>Hello *<em>bold</em></p>` | **Already closed** → `<p>Hello <strong>bold</strong></p>` | **Complete** (done; default on) |
| **Strikethrough** | `Hello ~~` | `<p>Hello ~~</p>` | Untouched — 1-token raw `~~` flash | **Strip** (opt-in `stripTrailing`) |
| **Strikethrough** | `Hello ~~strike` / `~~strike~` | `<p>Hello ~~strike</p>` | **Already closed** → `<p>Hello <del>strike</del></p>` | **Complete** (done; default on) |
| **Mark (`==`)** | `Hello ==` / `==mark` / `==mark=` | `<p>Hello ==mark</p>` | Untouched — flashes raw `==` | **Complete** (`==mark` → `==mark==`; strip bare `==` under `stripTrailing`) |
| **Sub/Sup (`~`, `^`)** | `H~2` / `x^2` | `<p>H~2</p>` / `<p>x^2</p>` | Untouched — flashes raw `~` / `^` | **Hold** (high false-positive risk: `~100`, `2^10`, `foo~`) |
| **HTML Entities** | `Tom &amp` / `&#12` / `&#x1f` | `<p>Tom &amp;amp</p>` / `<p>Char &amp;#12</p>` | Untouched — flashes literal `&amp` / `&#12` / `&#x1f` | **Strip** (opt-in `stripTrailing`) |
| **Math (`$` / `$$`)** | `Price $` / `$$` | `<p>Price $</p>` / `<p>$$</p>` | Untouched | **Hold** (bare `$` is often currency!) |
| **Math (`$` / `$$`)** | `Formula $E = mc` | `<p>Formula $E = mc</p>` | Untouched — raw `$E = mc` | **Complete** (opt-in `math: true` only; currency risk if always on) |
| **Math + Emphasis** | `Formula $a + *b` | `<p>Formula $a + *b</p>` | **Glitch:** heals `*b` → `<p>Formula $a + <em>b</em></p>`! | **Protect** unclosed math spans from emphasis healing when `math: true` |
| **Math (display)** | `$$\nE = mc^2` / `$$\nE = mc^2\n$` | `<p>$$\nE = mc^2</p>` | Untouched — raw `$$` until closing `$$` | **Complete** (opt-in `math: true`) |
| **Emojis** | `Hello :smi` / `Hello :+1` | `<p>Hello :smi</p>` | Untouched — flashes literal `:smi` | **Strip** (opt-in `stripTrailing`, guarded against `10:30` & `foo: bar`) |
| **Attrs (`{.class}`)** | `# Title {.clas` / `**bold**{.clas` | `<h1>Title {.clas</h1>` | Untouched — flashes raw `{.clas` | **Strip** (opt-in `stripTrailing`, only when `{` starts with `.` or `#`) |
| **Containers (`:::`)** | `:::` / `::: note\nBody` | `<p>::: note\nBody</p>` | Untouched — `containers.ts` requires closing `:::` | **Hold** (or close in `createMarkdownStream`) |
| **Frontmatter (`---`)** | `---\ntitle: Hi\n--` | `<hr>\n<h2>title: Hi</h2>` | Untouched — flashes `<hr>` + Setext `<h2>`, then vanishes on `---`! | **Hold** (block-level; handle in stream wrapper if `frontmatter` enabled) |
| **Tables** | `\| a \| b` / `\| a \| b \|\n\| --- \|` | `<p>\| a \| b</p>` | Untouched — raw pipes until delimiter row completes | **Hold** (body rows already stream cleanly!) |
| **Alerts** | `> [!` / `> [!NOTE` | `<blockquote><p>[!NOTE</p></blockquote>` | Untouched — renders as blockquote until `]` arrives | **Hold** (graceful degradation) |
| **Headings** | `#` / `###` | `<h1></h1>` / `<h3></h3>` | Untouched — empty heading shell for 1 token | **Hold** (minor; stripping breaks blank-line stability) |
| **Headings (Setext)** | `Title\n-` / `Title\n=` | `<h2>Title</h2>` / `<h1>Title</h1>` | Untouched — premature `<h2>` flash if user meant `---` HR | **Hold** (1-token ambiguity; cannot distinguish Setext vs HR) |
| **Footnotes** | `Note[^1` / `Note[^` | `<p>Note[^1</p>` | Untouched — flashes raw `[^1` | **Strip** (opt-in `stripTrailing`) |
| **Trailing backslash** | `Hello \` / `Line 1\` | `<p>Hello \</p>` | Untouched — flashes literal `\` | **Strip** (opt-in `stripTrailing`) |
| **Trailing `\` + open emphasis** | `Hello **bold\` / `Hello *italic\` / `~~strike\` | `<p>Hello **bold\</p>` | **Bug:** produces `**bold\**` → `<p>Hello *<em>bold*</em></p>`! | **Fix in default healer** (strip/bypass trailing `\` before appending closer) |

¹ **Raw `v1.1` Rendered Output:** Exact HTML produced by TinyMarkdown `v1.1` (`dist/index.js`) without `completePartialMarkdown`.
² **Current `completePartialMarkdown` Behavior:** Exact behavior of `src/streaming/completePartialMarkdown.ts` on `v1.1` with default options.
³ **Recommended Strategy:** **Complete** = append synthetic closer; **Strip** = hide incomplete trailing token until complete; **Hold** = leave untouched because stripping or auto-closing causes worse false positives or requires block-level state.

---

## 2. Strip vs. Complete — Decision Matrix & Trade-offs

### (a) What `completePartialMarkdown` already handles vs. what it misses
`completePartialMarkdown` (`src/streaming/completePartialMarkdown.ts`, 507 lines) **already uses a hybrid strategy**:
- **Auto-closes:** inline code (`` `code ``, `` ``code ``), emphasis (`*`, `**`, `***`, `_`, `__`, including partial closers like `**bold*`), and GFM strikethrough (`~~`, `~~del~`).
- **Already strips/neutralizes:** incomplete links (`[label](https://foo` → `label`), incomplete images (`![alt`, `![alt]`, `![alt](https://foo` → `""`), and incomplete raw HTML tags (`<div`, `</div`, `<!--`, `<https://exam`, `<user@exam` → `""`).

**What it misses today:**
1. **Two subtle bugs in existing passes:**
   - Trailing `\` inside an open emphasis/strikethrough span (`Hello **bold\` → `Hello **bold\**` → `<p>Hello *<em>bold*</em></p>`).
   - Reference-style image tail (`Look ![alt][ref` slips past `scanAndNeutralizeLinks`).
2. **Incomplete trailing tokens that flash raw punctuation/syntax:**
   - Bare `<` at EOF (`Hello <`)
   - Bare inline openers with no content yet (`Hello *`, `Hello **`, `Hello ***`, `Hello _`, `Hello __`, `Hello ~~`, `` Run ` ``, `` Run `` ``)
   - Incomplete HTML entities (`&amp`, `&#12`, `&#x1f`)
   - Incomplete emoji shortcodes (`:smi`, `:+1`)
   - Incomplete attribute blocks (`{.clas`, `{#my-id`)
   - Incomplete footnote references (`[^1`, `[^`)
   - Incomplete reference links (`[text][ref`)
   - Trailing unescaped backslash (`Hello \`)
   - Partial closing fence line inside an open code block (```` ```ts\nconst x = 1\n`` ````)
3. **Extended-module syntax not covered by default GFM heuristics:**
   - `==mark` / `==mark=` (from `mark`)
   - `$E = mc` / `$$\nE = mc^2` (from `math`) — plus `$a + *b` leaking `<em>b</em>` when `emphasis` heals inside unclosed math!
   - `---\ntitle: Hi\n--` (from `frontmatter` colliding with `hr` + Setext `<h2>`)
   - `::: note\nBody` (from `containers`)

### (b) When Stripping is Strictly Better UX than Auto-Closing

| Strategy | Best For | Why |
| :--- | :--- | :--- |
| **Strip** | `<div`, `</div`, `<!--`, `<` (bare), `![alt](url`, `![alt][ref`, `&amp` / `&#12` / `&#x1f`, `:smi`, `{.clas`, `[^1`, trailing `\`, bare openers (`**`, `~~`, `` ` ``), partial closing fence `\n`` ` | **Cannot be meaningfully rendered half-formed** or **unsafe/broken if auto-closed**: auto-closing `![alt](url` triggers broken `<img>` icons + 404/exfiltration requests on every token; auto-closing `<div` or `<scr` risks XSS under `htmlUnrestricted`/`htmlWhitelist`; auto-closing `&amp` or `:smi` guesses the wrong entity/emoji; auto-closing bare `**` produces empty `<strong></strong>` or raw `**`. Hiding 1–6 trailing chars for ~50 ms until the next token arrives is invisible to the reader and eliminates flicker. |
| **Neutralize (Strip URL, Keep Label)** | `[label](https://foo`, `[label][ref` | The user already wants to read `label` as it streams, without seeing raw `[...](` or a broken/half-typed clickable `<a>` link. |
| **Auto-Close (Complete)** | `**bold text`, `*italic`, `***both`, `~~strike`, `==mark`, `` `code ``, `$$math` (opt-in) | The text *inside* the span is human-readable prose/code that is actively growing word by word. Stripping the whole span would hide an entire sentence for seconds; auto-closing renders it cleanly in its final style immediately. |
| **Hold (Leave Untouched)** | `~sub`, `^sup`, bare `$`, bare `[text`, bare `https://ex`, `\| a \| b`, `###`, `Title\n-`, `> [!NOTE` | High ambiguity with normal prose (`Price $50`, `~100 items`, `x^2`, `[TODO]`, `2 * 3`). Stripping or auto-closing would cause *more* visual jitter (text disappearing and reappearing) than leaving it alone. |

---

## 3. Architecture Evaluation: Option on `completePartialMarkdown` vs. Early-Phase `block` Plugin

### How `src/engine.ts` Actually Executes
Inspecting `src/engine.ts` (173 lines):
- **Phase 1 (lines 91–102):** Normalizes `raw` (`\u001A` strip, CRLF→LF, outer blank lines) and freezes `context.raw = normalized` (`readonly`).
- **Phase 1b (lines 119–122):** Splits `normalized` on `/\n\s*\n/` into `['p', chunk, undefined][]`.
- **Phase 2 (lines 124–127):** Runs `blockHooks` sorted by `priority` (earliest built-in hooks: `frontmatter` at `5`, `markdownInHtml` at `18`, `htmlUnrestricted` at `19`, `codeBlocks` at `20`, `containers` at `22`, `blockquotes` at `25`).
- **There is NO `'preprocess'` phase** (`HookPhase = 'block' | 'inline' | 'render'`).

### Why an Early-Phase `block` Plugin (`priority: 1`) is the Wrong Fit
While a `block` hook at `priority: 1` *could* mutate `blocks[blocks.length - 1][1]`, it runs into **5 concrete problems** in TinyMarkdown's actual architecture:

1. **`context.raw` desyncs from 4 block modules:** `frontmatter.ts:129`, `htmlUnrestricted.ts:130`, `codeBlocks.ts:155`, and `indentedCodeBlocks.ts:12` read `context.raw` directly rather than only `blocks`. Mutating `blocks[blocks.length - 1]` leaves `context.raw` stale.
2. **Fence-state duplication:** Because Phase 1b already split on `\n\s*\n`, a `priority: 1` block hook cannot tell from `blocks[blocks.length - 1]` alone whether an earlier block opened a fenced code block (```` ```ts\nline 1\n\nline 2 ````). It must re-scan `context.raw` with `isFenceOpen()`, duplicating work `completePartialMarkdown` already does.
3. **Two-parser-instance ergonomic penalty:** Stripping must be **disabled on the final render** when the stream ends (otherwise legitimate final text ending in `Hello \`, `x <`, or `:note` would be silently truncated). Making it a parser plugin forces every consumer to create and manage two `ParserInstance`s (`mdStreaming` and `mdFinal`) instead of one.
4. **Ordering hazard with `completePartialMarkdown`:** If a caller uses both `completePartialMarkdown(buf)` (pre-parse) and a `priority: 1` block plugin (in-parse), `completePartialMarkdown` runs *first* — so trailing `\` or bare openers are already mangled (e.g., `Hello **bold\` → `Hello **bold\**`) before the block plugin ever sees them.
5. **Empty trailing block leak:** Stripping `"Para 1\n\n<div"` down to `['p', '']` inside Phase 2 emits a stray `<p></p>` unless the plugin explicitly pops empty trailing tuples.

### Recommended Architecture: Opt-In Option on `completePartialMarkdown`

Keep **all** streaming healing and stripping in one cohesive, stateless, single-pass function in `tinymarkdown/streaming` with **zero changes to `src/engine.ts`**:

```ts
export interface CompletePartialMarkdownOptions {
  // Existing options (all default true)
  inlineCode?: boolean;
  emphasis?: boolean;
  strikethrough?: boolean;
  links?: boolean;
  incompleteHtml?: boolean;

  /**
   * Strip trailing incomplete tokens that flash raw syntax mid-stream and
   * cannot be safely auto-closed: bare `<`, incomplete HTML entities (`&amp`,
   * `&#12`, `&#x1f`), incomplete emoji shortcodes (`:smi`), incomplete `{.attr`
   * blocks, incomplete footnote refs (`[^1`), trailing unescaped `\`, bare
   * trailing inline openers (`*`, `**`, `~~`, `` ` ``), and partial closing
   * code-fence lines (`\n`` `).
   * @default false
   */
  stripTrailing?: boolean;

  /**
   * Auto-close unclosed `==mark` highlights (and protect unclosed `$`/`$$`
   * math spans from emphasis healing). Opt-in because `$` collides with currency.
   * @default false
   */
  mark?: boolean;
  math?: boolean;
}
```

#### Execution Order Inside `completePartialMarkdown` (Single Pass, Strictly $O(N)$)
1. **Open code fence check (`isFenceOpen`):** If open, return `markdown` untouched — *except* when `stripTrailing: true`, strip a trailing partial closing fence line (`/(\r?\n)[ \t]{0,3}(?:`{1,2}|~{1,2})$/` matching the open fence char) so `` ` `` / `` `` `` doesn't flash inside the code block.
2. **Scope to trailing block (`findTrailingBlockStart`).**
3. **Inline code scan (`scanAndHealInlineCode`).**
4. **Link & image neutralization (`scanAndNeutralizeLinks`)** — including the `![alt][ref` fix (and `[text][ref` when `stripTrailing: true`).
5. **Incomplete trailing token stripping** (outside `codeSpans`, never appending `>` or `)`):
   - Always when `incompleteHtml: true`: `/<[a-zA-Z!/][^>]*$/` (existing).
   - When `stripTrailing: true`: strip trailing unescaped `\`, bare `<`, `&(?:#[xX][0-9a-fA-F]*|#[0-9]*|[a-zA-Z][a-zA-Z0-9]*)$`, `:[a-zA-Z0-9_+-]+$` (only after whitespace/start so `10:30` and `http://` are untouched), `\{[.#][^}\n]*$`, `\[\^[^\]\s]*$`.
6. **Emphasis, strikethrough, and optional `mark` healing (`healEmphasisAndStrike`):**
   - **Bug fix (always on):** If `coreTail` ends with an unescaped `\`, strip that trailing `\` (or insert synthetic closers *before* it) so `**bold\` never becomes `**bold\**`.
   - When `stripTrailing: true`: instead of leaving bare trailing openers (`Hello **`, `Run \``) untouched, strip the dangling unclosed opener run at EOF.

### Bundle Size & Security Impact

| Metric | Estimate / Measured Value |
| :--- | :--- |
| **Core Engine (`src/engine.ts`) impact** | **`+0 bytes`** (stays at `912 bytes` gzipped; `<= 1,024 bytes` cap untouched) |
| **Non-streaming bundle impact** | **`+0 bytes`** (tree-shakable subpath `tinymarkdown/streaming`) |
| **Current `dist/streaming-*.js` (unminified ESM)** | `6,267 bytes` raw / `2,231 bytes` gzipped |
| **Incremental cost of `stripTrailing` + 2 bug fixes** | **~`180–280 bytes`** minified + gzipped (mostly a small anchored tail-strip helper + 3-line `\` & `![alt][ref` guards) |
| **Incremental cost if instead built as separate `block` plugin** | **~`450–650 bytes`** minified + gzipped (must duplicate `isFenceOpen` + code-span guard + empty-block cleanup) |
| **XSS / Security (`docs/SECURITY.md`)** | **Strict superset of current invariants:** stripping only *removes* trailing characters (never synthesizes `<`, `>`, `(`, `)`, or `\u001A`), so it cannot forge tags, attributes, URLs, or stash sentinels. All new regexes are end-anchored (`$`) with disjoint character classes → linear $O(N)$ / zero ReDoS. |

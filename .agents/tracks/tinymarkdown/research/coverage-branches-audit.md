# TinyMarkdown `v1.1` — V8 Branch-Coverage Audit

**Audited ref:** Branch `v1.1` (`bdedf34`)  
**Date:** 2026-12-18  
**Test run:** `npx vitest run --coverage --coverage.reporter=json --coverage.reporter=text --no-color` (Vitest `5.1.2`, V8 provider)  
**Test suite:** 49 test files passed, 3,186 tests passed (0 failed)

---

## Executive Summary

TinyMarkdown `v1.1` sits at **94.81% branch coverage** (**2,432 / 2,565** branches covered), leaving **133 uncovered branches** across **21** source files under `src/`. The remaining 18 executable source files (`src/presets/index.ts` and 17 modules under `src/modules/`) are already at **100%** branch coverage, and 3 barrel/type files (`src/index.ts`, `src/types.ts`, `src/streaming/index.ts`) contain 0 branches.

### Overall Coverage Metrics (`v1.1`, `bdedf34`)

| Metric | Coverage | Covered / Total | Uncovered |
| :--- | ---: | ---: | ---: |
| **Statements**¹ | 98.06% | — | — |
| **Branches**² | 94.81% | 2,432 / 2,565 | 133 |
| **Functions**³ | 99.32% | — | — |
| **Lines**⁴ | 99.01% | — | — |

¹ *Statements:* Percentage of executable JavaScript statements hit during the test suite.  
² *Branches:* Percentage of V8-instrumented conditional arms (`if`/`else`, ternaries, short-circuit `&&`/`||`/`??`) hit during the test suite.  
³ *Functions:* Percentage of declared functions invoked at least once (`src/streaming/completePartialMarkdown.ts` accounts for the sole uncovered function-body arms in `mergeSkipSpans`).  
⁴ *Lines:* Percentage of executable source lines hit at least once.

### Uncovered Branch Breakdown by Category

| Category | Uncovered Branches | Share of 133 | Projected Impact if Addressed |
| :--- | ---: | ---: | :--- |
| **Real missing test / edge case**¹ | 82 | 61.7% | Raises branch coverage to **98.01%** (2,514 / 2,565) |
| **Defensive / belt-and-suspenders guard**² | 33 | 24.8% | Keep intact (security / invariant protection) |
| **Environment / V8 instrumentation artifact**³ | 11 | 8.3% | 9 stem from `ParseContext.unstash?` optionality |
| **Dead / redundant branch**⁴ | 7 | 5.3% | Safe to prune; combined with tests reaches **98.28%** (2,514 / 2,558) |
| **Total** | **133** | **100.0%** | — |

¹ *Real missing test / edge case:* Reachable user-input or plugin-composition behavior that no current test exercises.  
² *Defensive / belt-and-suspenders guard:* Intentional safety or invariant check (e.g., `isSafeUrl()` after an allowlisted regex, or guards against malformed external/custom-plugin IR).  
³ *Environment / V8 instrumentation artifact:* Unreachable fallback forced by TypeScript types (`ParseContext.unstash?` optional chaining/ternary or `Map.get()` `??` narrowing).  
⁴ *Dead / redundant branch:* Provably unreachable given prior checks in the same function; pruning saves bundle bytes with zero behavior change.

---

## Action Steps

1. **Add P0 security & DoS-invariant tests (~20 lines of test code, closes 16 branches):**
   - `htmlWhitelist.ts` (5 branches): test `<a href="..." rel="nofollow">` without `target="_blank"`, `<a rel href="...">`, `rel="opener"` stripped to empty (no `rel=""` emitted), and pre-existing `rel="noopener noreferrer"` with `target="_blank"`.
   - `markdownInHtml.ts` (4 security-relevant branches): test `&tab;` / `&newline;` and `&#999999;` in opted-in URL attributes, `<div title='markdown="1"'>` false-trigger rejection, and unbalanced single-line `<div markdown="1"><div>x</div>`.
   - `headingSlug.ts` (2 DoS-guard branches): test repeated unclosed raw `<h1>` via `htmlUnrestricted` + `headingIds`/`toc` to exercise `noClose[level]`.
   - `emphasis.ts` (3 branches): test `openersBottom` O(N) short-circuit (`*a _b_ c_` / repeated unmatched closers) and astral-plane Unicode emoji (`😀`) flanking `*`/`_`.
   - `htmlUnrestricted.ts` (5 unclosed-construct branches): test unclosed inline `<!--`, `<![CDATA[`, `<!DOCTYPE`, `<?php`, and `<!123>`.
2. **Add P1 streaming & CommonMark correctness tests (closes 26 branches):**
   - `streaming/fenceState.ts` (6 branches): test closing-fence lines with trailing spaces/tabs (` ```   `) and trailing non-whitespace (` ``` info`), plus `>` without a trailing space (`>```js`).
   - `streaming/completePartialMarkdown.ts` (6 branches): test combined inline code + completed link in the same trailing block (both disjoint and nested `` [a](url/`x`) ``), whitespace-only post-strip tail (`"   <scr"`), and mismatched delimiter closer (`**a _b**`).
   - `referenceLinks.ts` (6 branches): test empty/whitespace label `[   ]: url`, missing destination `[foo]:`, unclosed `<url`, unbalanced `(` in bare URL, trailing whitespace line after destination, and `[   ]` lookup.
   - `lists.ts` (3 branches), `containers.ts` (3 branches), `headerlessTables.ts` (2 branches): test 5+ spaces after list marker (`-     code`), indented continuation after empty list item (`-\n  text`), tilde fences and short-close lines inside `containers`, and 4-space-indented `| --- |` / non-table `foo | bar` with `headerlessTables`.
3. **Add P2 `attrs.ts`, `blockquotes.ts`, `htmlEntities.ts`, and `inlineLinkParser.ts` edge-case tests (closes 40 branches):**
   - `attrs.ts` alone holds **20** missing-test branches (nested container targeting, headings with `{not-attr}` / `{.a} {.b}`, `allowed: ['id']`, invalid class tokens, escaped `\\`, boolean existing attrs, non-tag sentinels).
4. **Prune the 7 genuinely dead branches** (zero-risk micro bundle-size win across `attrs.ts`, `htmlEntities.ts`, `htmlUnrestricted.ts`, and `completePartialMarkdown.ts`).
5. **Defer `ParseContext.unstash` non-optionality to `v2.0`** (or keep as a known V8/TS artifact on `v1.x` to avoid any breaking TypeScript signature change for custom `ParseContext` mocks).

---

## Per-File Summary (`< 100%` Branch Coverage)

| File | % Branch | Covered / Total | Uncovered | Missing Test | Defensive | Dead | V8 / TS Artifact |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `src/modules/attrs.ts` | 87.64% | 241 / 275 | 34 | 20 | 9 | 2 | 3 |
| `src/modules/markdownInHtml.ts` | 94.09% | 191 / 203 | 12 | 12 | 0 | 0 | 0 |
| `src/modules/htmlUnrestricted.ts` | 93.64% | 162 / 173 | 11 | 6 | 4 | 1 | 0 |
| `src/streaming/completePartialMarkdown.ts` | 94.82% | 183 / 193 | 10 | 6 | 0 | 3 | 1 |
| `src/modules/emphasis.ts` | 92.56% | 112 / 121 | 9 | 3 | 5 | 0 | 1 |
| `src/modules/referenceLinks.ts` | 95.38% | 186 / 195 | 9 | 6 | 2 | 0 | 1 |
| `src/modules/blockquotes.ts` | 92.77% | 77 / 83 | 6 | 5 | 1 | 0 | 0 |
| `src/streaming/fenceState.ts` | 87.23% | 41 / 47 | 6 | 6 | 0 | 0 | 0 |
| `src/modules/htmlWhitelist.ts` | 94.25% | 82 / 87 | 5 | 5 | 0 | 0 | 0 |
| `src/modules/lists.ts` | 96.71% | 147 / 152 | 5 | 3 | 2 | 0 | 0 |
| `src/internal/inlineLinkParser.ts` | 95.56% | 86 / 90 | 4 | 1 | 0 | 0 | 3 |
| `src/modules/containers.ts` | 94.59% | 70 / 74 | 4 | 3 | 1 | 0 | 0 |
| `src/modules/footnotes.ts` | 92.68% | 38 / 41 | 3 | 0 | 2 | 0 | 1 |
| `src/modules/htmlEntities.ts` | 93.18% | 41 / 44 | 3 | 2 | 0 | 1 | 0 |
| `src/internal/headingSlug.ts` | 92.31% | 24 / 26 | 2 | 2 | 0 | 0 | 0 |
| `src/modules/autolink.ts` | 96.49% | 55 / 57 | 2 | 0 | 2 | 0 | 0 |
| `src/modules/headerlessTables.ts` | 95.35% | 41 / 43 | 2 | 2 | 0 | 0 | 0 |
| `src/modules/indentedCodeBlocks.ts` | 96.15% | 50 / 52 | 2 | 0 | 2 | 0 | 0 |
| `src/utils.ts` | 94.12% | 32 / 34 | 2 | 0 | 1 | 0 | 1 |
| `src/engine.ts` | 97.37% | 37 / 38 | 1 | 0 | 1 | 0 | 0 |
| `src/modules/frontmatter.ts` | 98.15% | 53 / 54 | 1 | 0 | 1 | 0 | 0 |
| **Total (21 files)** | **94.81%**¹ | **2,432 / 2,565**¹ | **133** | **82** | **33** | **7** | **11** |

¹ *Total row percentage and Covered/Total include all 41 `src/` files (including the 18 files at 100% branch coverage).*

---

## Detailed Uncovered Branch Breakdown by File

### 1. `src/engine.ts` — 1 uncovered (37 / 38, 97.37%)

- **L108** (`stashList[Number(idx)] ?? ''`, arm 1/2, counts `[32944, 0]`) — **Defensive guard**: Phase 1 strips all `\u001A` from user input, so every sentinel index in `str` exists in `stashList` unless a buggy third-party plugin fabricates an out-of-range sentinel.

### 2. `src/utils.ts` — 2 uncovered (32 / 34, 94.12%)

- **L62** (`context.unstash?.(tag) ?? tag`, arm 1/2, counts `[5536, 0]`) — **V8 / TS artifact**: `ParseContext.unstash?` is typed optional in `src/types.ts`, though `engine.ts` always supplies it.
- **L86** (`if (idx !== -1)`, false arm, counts `[5601, 0]`) — **Defensive guard**: Fallback in `recoverRawGap` if an earlier block hook mutated `content` so `raw.indexOf(content, rawPos)` no longer matches.

### 3. `src/internal/headingSlug.ts` — 2 uncovered (24 / 26, 92.31%)

- **L154** (`if (noClose[level]) continue;`, true arm, counts `[0, 1580]`) — **Real missing test / edge case**: O(N) ReDoS-prevention short-circuit when a second unclosed `<hN>` of the same level appears after a prior unclosed `<hN>`. Reachable with `htmlUnrestricted` + `headingIds`/`toc` on `<h1>a <h1>b`.
- **L159** (`if (closeIdx === -1)`, true arm, counts `[0, 1580]`) — **Real missing test / edge case**: Marks `noClose[level] = true` on the first unclosed `<hN>`. Paired with L154.

### 4. `src/internal/inlineLinkParser.ts` — 4 uncovered (86 / 90, 95.56%)

- **L27** (`context.unstash ? context.unstash(raw) : raw`, false arm, counts `[33, 0]`) — **V8 / TS artifact**: Optional `ParseContext.unstash?` fallback.
- **L45** (`context.unstash ? context.unstash(text) : text`, false arm, counts `[79, 0]`) — **V8 / TS artifact**: Optional `ParseContext.unstash?` fallback.
- **L158** (`if (quoteEnd !== -1)`, false arm, counts `[35, 0]`) — **Real missing test / edge case**: Unclosed quote in an inline link/image title (e.g., `[text](https://example.com "unclosed)`).
- **L174** (`context.unstash ? context.unstash(rawUrl) : rawUrl`, false arm, counts `[10356, 0]`) — **V8 / TS artifact**: Optional `ParseContext.unstash?` fallback.

### 5. `src/modules/attrs.ts` — 34 uncovered (241 / 275, 87.64%)

- **L137** (`if (openIdx >= lastBrace) return -1;`, true arm, counts `[0, 2078]`) — **Real missing test / edge case**: An inline `{` after the last `}` in the paragraph (e.g., `**a**{.x} **b**{unclosed`).
- **L146** (`else if (ch === '\n') return -1;`, true arm, counts `[0, 475]`) — **Real missing test / edge case**: Newline inside a quoted attribute value (`**a**{title="line1\nline2"}`).
- **L203** (`if (valid.length === 0) return;`, true arm, counts `[0, 12061]`) — **Real missing test / edge case**: Class token(s) that all fail `SAFE_TOKEN_REGEX` (e.g., `**a**{.bad$class}` or `{class="!!!"}`).
- **L205** (`if (merged) parsed.set('class', merged);`, false arm, counts `[12061, 0]`) — **Dead / redundant**: L203 already returns when `valid.length === 0`, and `SAFE_TOKEN_REGEX` requires non-empty tokens, so `mergeClassTokens(..., valid)` is guaranteed non-empty.
- **L218** (`if (allowedSet.has('class')) addClasses([token]);`, false arm, counts `[12057, 0]`) — **Real missing test / edge case**: Shorthand `.foo` when `attrs({ allowed: ['id'] })` excludes `class`.
- **L238** (`if (i === keyStart || i >= len || rawInside[i] !== '=') return null;`, true arm, counts `[0, 42]`) — **Real missing test / edge case**: Bare word or non-`=` token in a `{...}` block that reaches `parseAttrBlock` (e.g., `**a**{bareword}` or `**a**{=val}`).
- **L254** (`rawInside[i + 1] === '\\'`, arm 3/4, counts `[509, 2, 2, 0]`) — **Real missing test / edge case**: Backslash-escaped backslash (`\\`) inside a quoted attribute value (`{title="a\\b"}`).
- **L267** (`if (!closed) return null;`, true arm, counts `[0, 39]`) — **Defensive guard**: `findClosingBrace` already rejects unclosed quotes before calling `parseAttrBlock`.
- **L272** (`if (!rawVal) return null;`, true arm, counts `[0, 2]`) — **Real missing test / edge case**: Empty unquoted attribute value (`{title= .foo}`).
- **L312** (`if (!tagMatch || tagMatch[1]) return openTag;`, true arm, counts `[0, 39]`) — **Defensive guard**: `applyAttrsToOpeningTag` only receives opening tags matched by `HTML_TAG_AT_START_REGEX`.
- **L325** (`attrMatch[3] !== undefined ? ... : (attrMatch[4] ?? null)`, 3 arms: `bid=54 arm=1/2`, `bid=55 arm=0/2`, `bid=55 arm=1/2`):
  - Ternary false (`bid=54 arm=1/2`) — **Real missing test / edge case**: Existing opening tag with a boolean attribute (e.g., `htmlWhitelist` `<span hidden>hi</span>{.x}`).
  - Unquoted `attrMatch[4]` (`bid=55 arm=0/2`) — **Defensive guard**: TinyMarkdown and `htmlWhitelist` always double-quote valued attributes; only raw/custom HTML emits unquoted attributes.
  - Boolean `?? null` (`bid=55 arm=1/2`) — **Real missing test / edge case**: Paired with `bid=54` for boolean attributes on an existing tag.
- **L326** (`if (!merged.has(key)) merged.set(key, val);`, false arm, counts `[17, 0]`) — **Defensive guard**: Duplicate attribute already present on an existing raw opening tag.
- **L332** (`merged.get('class') ?? ''`, arm 1/2, counts `[2, 0]`) — **Defensive guard**: `merged.has('class')` is true; only `null` if an existing raw tag had a valueless boolean `class` attribute.
- **L342** (`v === null ? k : ...`, true arm, counts `[0, 67]`) — **Real missing test / edge case**: Re-serializing a boolean attribute (`v === null`) on an existing tag (paired with L325).
- **L344** (`parts.length > 0 ? ' ' + parts.join(' ') : ''`, false arm, counts `[39, 0]`) — **Dead / redundant**: L310 returns early if `parsed.size === 0`, so `merged` and `parts` always have `>= 1` entry.
- **L354** (`if (parsed.size === 0) return tuple;`, true arm, counts `[0, 2021]`) — **Real missing test / edge case**: Block-level `{...}` where all attributes are disallowed/stripped (e.g., `## Title {onclick="x"}`), leaving `parsed.size === 0`.
- **L388** (`if (depth === 0) return i;`, false arm, counts `[4, 0]`) — **Real missing test / edge case**: Standalone `{.outer}` after a nested same-tag container (e.g., nested `<ul>` inside `<ul>` or nested `<blockquote>` inside `<blockquote>`) where `depth` decrements from `> 1` before reaching `0`.
- **L418** (`if (closeIdx !== lastIdx) return null;`, true arm, counts `[0, 2015]`) — **Real missing test / edge case**: Standalone line starting with `{` and ending with `}` containing multiple blocks (`{.a} {.b}`).
- **L437** (`if (openIdx <= 0) return null;`, true arm, counts `[0, 10]`) — **Real missing test / edge case**: Heading whose text starts with `{` or has no `{` before trailing `}` (e.g., `## {.foo}` or `## text}`).
- **L451** (`if (closeIdx !== end - 1) return null;`, true arm, counts `[0, 8]`) — **Real missing test / edge case**: Heading with unclosed quote or multiple brace groups before trailing `}` (e.g., `## Title {.a} {.b}` or `## Title {a="x}`).
- **L458** (`if (!parsed) return null;`, true arm, counts `[0, 8]`) — **Real missing test / edge case**: Heading ending with non-attribute braces (`## Title {name}` or `## Title {}`).
- **L506** (`context.unstash?.(parts[lastElPartIdx]) ?? parts[lastElPartIdx]`, arm 1/2, counts `[7, 0]`) — **V8 / TS artifact**: Optional `ParseContext.unstash?` fallback.
- **L508** (`if (firstClose !== -1 && resolved.startsWith('<'))`, false arm, counts `[7, 0]`) — **Defensive guard**: `lastElIsSentinel` is only set when `HTML_TAG_AT_START_REGEX` matched `^<...>` on the unstashed sentinel; only fails if `context.unstash` were absent.
- **L516** (`context.unstash?.(parts[lastElPartIdx]) ?? parts[lastElPartIdx]`, arm 1/2, counts `[42, 0]`) — **V8 / TS artifact**: Optional `ParseContext.unstash?` fallback.
- **L535** (`if (sentMatch)`, false arm, counts `[10, 0]`) — **Defensive guard**: Stray `\u001A` not matching `\u001A\d+\u001A` (impossible after Phase 1 strips `\u001A`).
- **L538** (`context.unstash?.(sentinel) ?? ''`, arm 1/2, counts `[10, 0]`) — **V8 / TS artifact**: Optional `ParseContext.unstash?` fallback.
- **L556** (`if (stack[s].tag === tagName)`, false arm, counts `[3, 0]`) — **Real missing test / edge case**: Closing sentinel tag from `htmlWhitelist` that doesn't match the top of `stack` (e.g., `<span><em>hi</span>{.x}`).
- **L565** (`} else {` of `if (tagMatch)`, false arm, counts `[10, 0]`) — **Real missing test / edge case**: Non-tag Phase-3 sentinel (e.g., backslash escape `\*` or `htmlEntities`) inside a block that contains `{...}`.
- **L578** (`if (tagMatch)`, false arm, counts `[97, 0]`) — **Defensive guard**: Raw `<` in Phase-5 text not matching `HTML_TAG_AT_START_REGEX` (Phase 4 escapes all user `<`).
- **L596** (`if (stack[s].tag === tagName)`, false arm, counts `[47, 0]`) — **Defensive guard**: Phase-5 closing tag not matching top of `stack`.
- **L689** (`block[3] !== undefined ? ... : ...`, true arm, counts `[0, 8]`) — **Defensive guard**: Preserves `isRaw` (`block[3]`) on heading tuples if set by a custom plugin.
- **L716** (`block[3] !== undefined ? ... : ...`, true arm, counts `[0, 2002]`) — **Defensive guard**: Preserves `isRaw` (`block[3]`) on paragraph tuples if set by a custom plugin.

### 6. `src/modules/autolink.ts` — 2 uncovered (55 / 57, 96.49%)

- **L155** (`if (!isSafeUrl(rawHref)) return full;`, true arm, counts `[0, 41]`) — **Defensive guard**: `angleMatcher` only matches `https?://` and `(mailto:)?email`, which always pass `isSafeUrl()`. Intentionally retained as defense-in-depth per `docs/SECURITY.md`.
- **L194** (`isSafeUrl(href) ? ... : full`, false arm, counts `[141, 0]`) — **Defensive guard**: `bareMatcher` likewise only constructs `https?://` or `mailto:` URLs; intentionally retained as defense-in-depth.

### 7. `src/modules/blockquotes.ts` — 6 uncovered (77 / 83, 92.77%)

- **L173** (`if (idx >= currentPStart && idx < pEnd)`, false arm, counts `[1, 0]`) — **Real missing test / edge case**: Nested blockquote splitting a paragraph with inherited lazy Setext indices outside the current slice `[currentPStart, pEnd)`.
- **L174** (`if (!shifted) shifted = new Set()`, false arm, counts `[1, 0]`) — **Real missing test / edge case**: Two or more inherited lazy Setext underline lines in the same nested-blockquote paragraph.
- **L178** (`if (shifted)`, false arm, counts `[1, 0]`) — **Real missing test / edge case**: Flushed paragraph slice in a nested blockquote that had `inheritedLazy` on another slice of the block, but none in this slice.
- **L218** (`if (context)`, false arm, counts `[13186, 0]`) — **Defensive guard**: `engine.ts` always supplies `context` to block hooks; guards direct hook invocation without `context`.
- **L222** (`if (!lazySetextIndices) lazySetextIndices = new Set()`, false arm, counts `[5, 0]`) — **Real missing test / edge case**: Two or more lazy Setext underline lines (`---` / `===`) in a single blockquote paragraph.
- **L230** (`if (!map)`, false arm, counts `[5, 0]`) — **Real missing test / edge case**: Two or more separate blockquote paragraphs with lazy Setext underlines in the same document (reusing existing `WeakMap`).

### 8. `src/modules/containers.ts` — 4 uncovered (70 / 74, 94.59%)

- **L124** (`if (bqDepth > 0) bqDepth--;`, false arm, counts `[4, 0]`) — **Defensive guard**: Stray `/blockquote` IR tuple when `bqDepth === 0`.
- **L160** (`if (closeCode && closeCode[1].length >= openFenceLen)`, false arm, counts `[2, 0]`) — **Real missing test / edge case**: Inside a raw code fence (when `containers` runs without `codeBlocks`), a line starting with the fence char that is too short or has trailing text (e.g., ```` ```js ```` inside ```` ```` ````).
- **L171** (`if (openCode)`, false arm, counts `[2, 0]`) — **Real missing test / edge case**: Line starting with `` ` `` or `~` (e.g., inline `` `code` `` or `~~strike~~`) that is not a 3+ char code fence.
- **L172** (`openCode[1] ?? openCode[2]`, arm 1/2, counts `[2, 0]`) — **Real missing test / edge case**: Tilde code fence (`~~~`) shielding `:::` inside `containers` without `codeBlocks`.

### 9. `src/modules/emphasis.ts` — 9 uncovered (112 / 121, 92.56%)

- **L62** (`context.unstash?.(...) ?? ''`, arm 1/2, counts `[40, 0]`) — **V8 / TS artifact**: Optional `ParseContext.unstash?` fallback.
- **L71** (`if (gt !== -1)`, false arm, counts `[20044, 0]`) — **Defensive guard**: Raw `<` without `>` in Phase-5 text (Phase 4 escapes all user `<`).
- **L74** (`if (scopeStack.length > 1) scopeStack.pop();`, false arm, counts `[10021, 0]`) — **Defensive guard**: Unmatched Phase-5 closing tag `</...>` at root scope.
- **L92** (`if (end !== -1)`, false arm, counts `[36, 0]`) — **Defensive guard**: Unclosed `\u001A` sentinel (impossible after Phase 1 strips `\u001A`).
- **L113** (`gt !== -1 ? ... : nc`, false arm, counts `[5023, 0]`) — **Defensive guard**: Raw `<` without `>` immediately after `*`/`_` in Phase-5 text.
- **L116** (`end !== -1 ? ... : nc`, false arm, counts `[4, 0]`) — **Defensive guard**: Unclosed `\u001A` immediately after `*`/`_`.
- **L118** (`text.codePointAt(i)! > 0xffff ? 2 : 1`, true arm, counts `[0, 82112]`) — **Real missing test / edge case**: Astral-plane Unicode character (e.g., emoji `*😀*`) immediately following `*`/`_`.
- **L166** (`text.codePointAt(i)! > 0xffff ? 2 : 1`, true arm, counts `[0, 127411]`) — **Real missing test / edge case**: Astral-plane Unicode character in plain text scanned by `emphasis` (e.g., `😀 *text*`).
- **L198** (`if (opener[D.INDEX] <= bottomIndex)`, true arm, counts `[0, 12779]`) — **Real missing test / edge case**: CommonMark O(N) `openersBottom` short-circuit when two unmatched closers of the same `(char, orig % 3, canOpen)` class appear in sequence (key DoS-prevention path).

### 10. `src/modules/footnotes.ts` — 3 uncovered (38 / 41, 92.68%)

- **L25** (`if (!context?.data) return [new Map(), new Map()];`, true arm, counts `[0, 2424]`) — **Defensive guard**: `ParseContext.data` is required and always created by `engine.ts`.
- **L163** (`defs.get(id) ?? ''`, arm 1/2, counts `[2035, 0]`) — **V8 / TS artifact**: Every `id` in `refs` passed `if (!id || !defs.has(id)) return match;` at L140, so `defs.get(id)` is guaranteed defined; `?? ''` exists solely for TypeScript `Map.get()` narrowing.
- **L163** (`renderedDefs.get(...) ?? ''`, arm 1/2, counts `[2035, 0]`) — **Defensive guard**: Fallback if a custom block hook removed an emitted `['x-fn', ...]` tuple before render phase.

### 11. `src/modules/frontmatter.ts` — 1 uncovered (53 / 54, 98.15%)

- **L131** (`typeof b[1] === 'string' ? b[1] : ''`, false arm, counts `[3, 0]`) — **Defensive guard**: Fallback reconstruction when `context.raw` is omitted and a block tuple has non-string content (`engine.ts` always populates `context.raw`).

### 12. `src/modules/headerlessTables.ts` — 2 uncovered (41 / 43, 95.35%)

- **L48** (`if (INDENTED_CODE_LINE_REGEX.test(rawLines[0])) return [block];`, true arm, counts `[0, 77]`) — **Real missing test / edge case**: 4-space-indented `| --- | --- |` block (must remain an indented code block, not a headerless table).
- **L64** (`else if (lines.length >= 2 && firstRowCells.length > 0 && firstRowCells.every((c) => c === ''))`, false arm, counts `[4, 0]`) — **Real missing test / edge case**: Ordinary paragraph containing `|` (e.g., `foo | bar`) that matches neither Pattern 1 nor Pattern 2.

### 13. `src/modules/htmlEntities.ts` — 3 uncovered (41 / 44, 93.18%)

- **L106** (`if (named !== undefined) return getEntityMap().get(named);` + L107 `return undefined;`, false arm, counts `[61, 0]`) — **Dead / redundant**: `ENTITY_REGEX` has 3 mutually exclusive capturing groups `(dec | hex | named)`, so `named` is guaranteed defined once `dec` and `hex` are `undefined`.
- **L116** (`if (!text.includes('&')) return text;`, true arm, counts `[0, 7]`) — **Real missing test / edge case**: A `referenceLinks` definition without `&` when `htmlEntities` is registered.
- **L119** (`decoded !== undefined ? decoded : match`, false arm, counts `[10, 0]`) — **Real missing test / edge case**: Unknown named entity (e.g., `&notanentity;`) inside a `referenceLinks` URL or title with `htmlEntities` enabled.

### 14. `src/modules/htmlUnrestricted.ts` — 11 uncovered (162 / 173, 93.64%)

- **L127** (`if (!context?.data) return blocks;`, true arm, counts `[0, 182]`) — **Defensive guard**: `ParseContext.data` is always created by `engine.ts`.
- **L151** (`if (htmlLines.length > 0)`, false arm, counts `[43, 0]`) — **Dead / redundant**: `flushHtml()` is only invoked when `inHtmlBlock` is `true`, and `inHtmlBlock = true` is always paired with `htmlLines.push(line)`, so `htmlLines.length` is always `> 0`.
- **L163** (`if (inHtmlBlock) flushHtml();`, true arm, counts `[0, 17]`) — **Real missing test / edge case**: Non-`p` block (e.g., `blockquote` or `pre`) encountered while an unclosed Type 1–5 HTML block is open (e.g., on the priority-27.5 post-blockquote pass).
- **L174** (`if (idx !== -1)`, false arm, counts `[1218, 0]`) — **Defensive guard**: `raw.indexOf(content, rawPos)` miss if an earlier hook altered `content`.
- **L177** (`if (BLANK_GAP_REGEX.test(gap))`, false arm, counts `[10, 0]`) — **Defensive guard**: Gap between consecutive blocks in `raw` not matching `^\n\s*\n$`.
- **L312** (`if (end !== -1) matchEnd = end + 3;`, false arm, counts `[12002, 0]`) — **Real missing test / edge case**: Unclosed inline HTML comment (`<!-- unclosed`).
- **L316** (`if (end !== -1) matchEnd = end + 3;`, false arm, counts `[5501, 0]`) — **Real missing test / edge case**: Unclosed inline CDATA (`<![CDATA[unclosed`).
- **L317** (`else if (isAsciiAlpha(text.charCodeAt(pos + 2)))`, false arm, counts `[15001, 0]`) — **Real missing test / edge case**: `<!` followed by a non-letter (e.g., `<!123>` or `<! >`).
- **L319** (`if (end !== -1) matchEnd = end + 1;`, false arm, counts `[15001, 0]`) — **Real missing test / edge case**: Unclosed inline declaration (`<!DOCTYPE html` without `>`).
- **L323** (`if (end !== -1) matchEnd = end + 2;`, false arm, counts `[24001, 0]`) — **Real missing test / edge case**: Unclosed inline processing instruction (`<?php echo 1` without `?>`).
- **L431** (`store[Number(idx)] ?? ''`, arm 1/2, counts `[43, 0]`) — **Defensive guard**: Out-of-range `\u001AhbN` placeholder index.

### 15. `src/modules/htmlWhitelist.ts` — 5 uncovered (82 / 87, 94.25%)

- **L232** (`if (attrValue === undefined) continue;`, true arm, counts `[0, 1]`) — **Real missing test / edge case**: Valueless boolean `rel` on `<a>` (`<a href="https://example.com" rel>`).
- **L257** (`if (hasTargetBlank)`, false arm, counts `[3, 0]`) — **Real missing test / edge case**: `<a href="https://example.com" rel="nofollow">` without `target="_blank"`.
- **L259** (`if (!lower.has('noopener'))`, false arm, counts `[3, 0]`) — **Real missing test / edge case**: `<a href="..." target="_blank" rel="noopener">` (verifying no duplicate `noopener`).
- **L260** (`if (!lower.has('noreferrer'))`, false arm, counts `[3, 0]`) — **Real missing test / edge case**: `<a href="..." target="_blank" rel="noreferrer">` (verifying no duplicate `noreferrer`).
- **L262** (`if (tokens.length > 0)`, false arm, counts `[3, 0]`) — **Real missing test / edge case**: `<a href="https://example.com" rel="opener">` (without `target="_blank"`), where `opener` is stripped and no empty `rel=""` should be emitted (RT-07).

### 16. `src/modules/indentedCodeBlocks.ts` — 2 uncovered (50 / 52, 96.15%)

- **L36** (`if (e > s)`, false arm, counts `[49, 0]`) — **Defensive guard**: `flushCode()` receiving all-blank `codeLines` (Phase 1/1b strips outer/separator blank lines, so only a custom plugin injecting a whitespace-only `p` block could trigger it).
- **L84** (`else if (inCode && !line.trim())`, true arm, counts `[0, 6]`) — **Defensive guard**: A `< 4`-space whitespace-only line inside the same `p` tuple immediately after an indented code line (Phase 1b `split(/\n\s*\n/)` already splits on blank lines).

### 17. `src/modules/lists.ts` — 5 uncovered (147 / 152, 96.71%)

- **L267** (`spaceWidth >= 5 ? 1 : spaceWidth`, true arm, counts `[0, 11731]`) — **Real missing test / edge case**: CommonMark §5.2 indented code block in a list item (5+ spaces after marker, e.g., `-     code`).
- **L326** (`lastTuple[0] === 'p'`, arm 2/3, counts `[3, 3, 0]`) — **Real missing test / edge case**: Indented continuation line inside a mixed block immediately after an attached `['p', ...]` continuation tuple.
- **L327** (`lastTuple[1] ? ... : ''`, false arm, counts `[3, 0]`) — **Real missing test / edge case**: Indented continuation line immediately following an empty list item (`-\n  continued`).
- **L328** (`} else { closeAllContainers(); currentP.push(line);`, false arm, counts `[3, 0]`) — **Defensive guard**: Indented continuation when `lastTuple` is neither `'li'` nor `'p'`.
- **L396** (`if (openLi.length > 0) openLi[openLi.length - 1] = true;`, false arm, counts `[10020, 0]`) — **Defensive guard**: `<ul>`/`<ol>` following `</li>` when `openLi` is empty (cannot occur in valid serialized list IR).

### 18. `src/modules/markdownInHtml.ts` — 12 uncovered (191 / 203, 94.09%)

- **L160** (`named.toLowerCase() === 'colon' ? ':' : ''`, false arm, counts `[1, 0]`) — **Real missing test / edge case**: `&tab;` or `&newline;` obfuscation in an opted-in URL attribute (`<a markdown="1" href="java&tab;script:alert(1)">`).
- **L163** (`+('0' + num) < 65536 ? ... : ''`, false arm, counts `[2, 0]`) — **Real missing test / edge case**: Out-of-range numeric entity (`&#999999;`) in an opted-in URL attribute.
- **L201** (`afterName === '\t'`, arm 4/5, counts `[20, 4, 1, 1, 0]`) — **Real missing test / edge case**: Plain inner same-tag element with a tab after tag name (`<div\tclass="x">`) inside `<div markdown="1">`.
- **L210** (`if (qEnd === -1) break;`, true arm, counts `[0, 1]`) — **Real missing test / edge case**: Unclosed quote inside a plain inner same-tag element (`<div title="unclosed`) scanned by `countSameTagDelta`.
- **L219** (`if (closed)`, false arm, counts `[4, 0]`) — **Real missing test / edge case**: Unclosed plain inner `<div ...` (no `>`) in `countSameTagDelta`. Paired with L210.
- **L222** (`else if (text[j - 1] !== '/')`, false arm, counts `[2, 0]`) — **Real missing test / edge case**: Self-closing plain inner same-tag element (`<div />`) inside `<div markdown="1">`.
- **L283** (`if (endIdx === -1) return null;`, true arm, counts `[0, 7041]`) — **Real missing test / edge case**: Unclosed opening tag whose only `>` is inside a quoted attribute (e.g., `<div title="a>b" markdown="1"`).
- **L354** (`if (!safeAttrs) safeAttrs = Object.create(null);`, false arm, counts `[1, 0]`) — **Real missing test / edge case**: Boolean attribute (e.g., `open`) appearing *after* another allowed valued attribute (`<details class="x" open markdown="1">`).
- **L359** (`if (!mode) return null;`, true arm, counts `[0, 7039]`) — **Real missing test / edge case**: `markdown="1"` appearing inside another attribute's value (`<div title='markdown="1"'>`), passing `HAS_MARKDOWN_ATTR_REGEX` but having no actual `markdown` attribute.
- **L399** (`frame.tagName === 'p' ? SPAN_P_TAG : frame.tagName`, true arm, counts `[0, 5]`) — **Real missing test / edge case**: Multi-line `<p markdown="span">\n**bold**\n</p>` (only single-line `<p markdown="span">` is currently tested).
- **L505** (`if (countSameTagDelta(inner, openTag.tagName) === 0)`, false arm, counts `[2006, 0]`) — **Real missing test / edge case**: Single-line `<div markdown="1"><div>inner</div>` where trailing `</div>` closes the inner `<div>`, not the outer container.
- **L655** (`b[0] === SPAN_P_TAG ? ... : b`, false arm, counts `[1, 0]`) — **Real missing test / edge case**: Document containing both `<p markdown="span">` and another block (e.g., a normal `<p>`), so the priority-99 pass maps over non-`SPAN_P_TAG` tuples too.

### 19. `src/modules/referenceLinks.ts` — 9 uncovered (186 / 195, 95.38%)

- **L71** (`context.unstash ? context.unstash(raw) : raw`, false arm, counts `[1596, 0]`) — **V8 / TS artifact**: Optional `ParseContext.unstash?` fallback.
- **L137** (`if (!normLabel) return null;`, true arm, counts `[0, 113]`) — **Real missing test / edge case**: Whitespace-only reference label (`[   ]: https://example.com`).
- **L144** (`if (p >= len || text[p] === '\n') return null;`, true arm, counts `[0, 113]`) — **Real missing test / edge case**: Reference definition with missing destination (`[foo]:` or `[foo]:\n\nbar`).
- **L166** (`if (!foundClose) return null;`, true arm, counts `[0, 4]`) — **Real missing test / edge case**: Unclosed angle-bracket destination at EOF (`[foo]: <https://example.com`).
- **L187** (`if (q === p || parenDepth !== 0) return null;`, true arm, counts `[0, 106]`) — **Real missing test / edge case**: Bare destination with unbalanced `(` (`[foo]: https://example.com/(a`).
- **L211** (`p < len ? text[p] : ''`, false arm, counts `[42, 0]`) — **Real missing test / edge case**: Reference definition followed by `\n   ` (trailing whitespace on next line at EOF).
- **L271** (`if (tagEnd !== -1)`, false arm, counts `[7, 0]`) — **Defensive guard**: Unclosed `<` in Phase-5 text (Phase 4 escapes all user `<`).
- **L314** (`if (tagEnd !== -1)`, false arm, counts `[4, 0]`) — **Defensive guard**: Unclosed `<` inside `[label]` in Phase-5 text.
- **L365** (`lookupKey ? defs.get(lookupKey) : undefined`, false arm, counts `[1596, 0]`) — **Real missing test / edge case**: Whitespace-only reference link `[   ]` in a document that has at least one definition.

### 20. `src/streaming/completePartialMarkdown.ts` — 10 uncovered (183 / 193, 94.82%)

- **L124** (`lastRunByLen.get(opener.len) ?? -1`, arm 1/2, counts `[5031, 0]`) — **V8 / TS artifact**: `lastRunByLen` is populated for every run in `runs` during Step 1, so `.get(opener.len)` is never `undefined`; `?? -1` is only for TypeScript narrowing.
- **L128** (`if (k < runs.length)`, false arm, counts `[5019, 0]`) — **Dead / redundant**: L124 already verified `lastRunByLen.get(opener.len) > r`, guaranteeing a matching run at some `k` with `r < k < runs.length`.
- **L291** (`if (a.length === 0) return b;`, false arm, counts `[12, 0]`) — **Real missing test / edge case**: Active trailing block containing *both* an inline code span and a completed link destination (e.g., `` `code` [link](https://example.com) **bold ``).
- **L297** (`if (curr[0] <= prev[1])`, true arm, counts `[0, 0]`) — **Real missing test / edge case**: Overlapping spans in `mergeSkipSpans`, reachable when a completed link destination contains a code span (`` [a](https://example.com/`x`) **bold ``).
- **L298** (`if (curr[1] > prev[1]) prev[1] = curr[1];`, 2 arms, counts `[0, 0]`):
  - False arm (`curr[1] <= prev[1]`) — **Real missing test / edge case**: Nested code span inside a link destination (paired with L297).
  - True arm (`curr[1] > prev[1]`) — **Dead / redundant**: Partial overlap is impossible because `scanAndNeutralizeLinks` skips entire `codeSpans` before matching `)`, and neither `codeSpans` nor `destSpans` self-overlap.
- **L299** (`} else { merged.push(curr);`, false arm of L297, counts `[0, 0]`) — **Real missing test / edge case**: Disjoint code span and completed link destination in the same trailing block (paired with L291).
- **L320** (`if (coreEnd === 0) return tail;`, true arm, counts `[0, 255]`) — **Real missing test / edge case**: `tail` reduced to whitespace-only after stripping an incomplete trailing image or HTML tag (e.g., `"   <scr"` or `"   ![alt"`).
- **L374** (`if (top.char !== ch) break;`, true arm, counts `[0, 20]`) — **Real missing test / edge case**: Closing delimiter that does not match the innermost open delimiter on the stack (e.g., `**foo _bar**`).
- **L399** (`if (ch === '~' && runLen < 2) continue;`, true arm, counts `[0, 5047]`) — **Dead / redundant**: A single `~` (`runLen === 1`) only passes L356 when `i === coreTail.length` (EOF), where `next === ''` forces `canOpen === false`; and `runLen === 2` can never decrement to `1` because single `~` is never pushed onto `stack`.

### 21. `src/streaming/fenceState.ts` — 6 uncovered (41 / 47, 87.23%)

- **L34** (`if (i < end && markdown[i] === ' ') i++;`, false arm, counts `[2, 0]`) — **Real missing test / edge case**: Blockquote prefix `>` without a trailing space (e.g., `>```js` or bare `>` line).
- **L70** (`if (markdown[j] !== ' ' && markdown[j] !== '\t')`, 4 arms: `bid=20` true/false + `bid=21` left/right, counts `[0, 0]` each) — **Real missing test / edge case**: The entire trailing-character check loop on closing fences has 0 hits; no test has spaces/tabs (` ```   \t`) OR non-whitespace (` ``` info`) after a closing fence on the same line.
- **L75** (`if (onlyWs)`, false arm, counts `[1, 0]`) — **Real missing test / edge case**: CommonMark §4.5 rule that a fence line with trailing non-whitespace (` ``` not-a-close`) must **not** close the open code block.

---

## Prioritized Recommendations

### (a) High-Value Missing Tests to Add (82 branches total)

| Priority | Target Files | Branches Closed | Focus |
| :--- | :--- | ---: | :--- |
| **P0 — Security & DoS Invariants** | `htmlWhitelist.ts`, `markdownInHtml.ts`, `headingSlug.ts`, `emphasis.ts`, `htmlUnrestricted.ts` | 19 | `rel="opener"` stripping & dedup, `&tab;`/`&#999999;` URL obfuscation, false `markdown="1"` inside attr value, `noClose[level]` O(N) unclosed heading guard, `openersBottom` O(N) emphasis guard, unclosed inline HTML constructs |
| **P1 — Streaming & CommonMark Correctness** | `fenceState.ts`, `completePartialMarkdown.ts`, `referenceLinks.ts`, `lists.ts`, `containers.ts`, `headerlessTables.ts` | 26 | Closing fence trailing-char validation (`fenceState.ts`), `mergeSkipSpans` code+link interaction, invalid ref-def forms, 5+-space list code blocks, empty-`li` continuation, tilde fences in `containers`, indented/non-table `headerlessTables` |
| **P2 — Edge-Case Completeness** | `attrs.ts`, `markdownInHtml.ts` (remaining), `blockquotes.ts`, `htmlEntities.ts`, `inlineLinkParser.ts`, `htmlUnrestricted.ts` (L163) | 37 | `attrs.ts` nested container targeting, heading/inline malformed `{...}`, `allowed` subsets, boolean attrs, `\\` escapes; multi-line `<p markdown="span">`; multi-lazy-Setext blockquotes; unknown entities in ref links; unclosed link title quote |

### (b) Dead / Redundant Branches to Prune (7 branches — Free Bundle-Size Savings)

1. **`src/modules/attrs.ts:205`** — Replace `if (merged) parsed.set('class', merged);` with `parsed.set('class', merged);` (L203 already guards `valid.length === 0`).
2. **`src/modules/attrs.ts:344`** — Replace `const attrOut = parts.length > 0 ? ' ' + parts.join(' ') : '';` with `const attrOut = ' ' + parts.join(' ');` (L310 already guards `parsed.size === 0`).
3. **`src/modules/htmlEntities.ts:106–107`** — Replace `if (named !== undefined) return getEntityMap().get(named); return undefined;` with `return getEntityMap().get(named!);` (`ENTITY_REGEX` guarantees one of `dec`/`hex`/`named` matched).
4. **`src/modules/htmlUnrestricted.ts:151`** — Remove `if (htmlLines.length > 0)` inside `flushHtml()` (every caller checks `inHtmlBlock`, which is only true when `htmlLines.length > 0`).
5. **`src/streaming/completePartialMarkdown.ts:128`** — Remove `if (k < runs.length)` wrapper (L124 guarantees a matching run exists at `k > r`).
6. **`src/streaming/completePartialMarkdown.ts:298`** — Simplify `if (curr[0] <= prev[1]) { if (curr[1] > prev[1]) prev[1] = curr[1]; }` to `if (curr[0] > prev[1]) merged.push(curr);` (eliminates the impossible partial-overlap arm while preserving nested-span merging).
7. **`src/streaming/completePartialMarkdown.ts:399`** — Remove `if (ch === '~' && runLen < 2) continue;` (mathematically unreachable because `canOpen` is always `false` for single `~` at EOF).

### (c) Note on `ParseContext.unstash?` (9 of 11 V8/TS Artifacts)

Nine uncovered branches across `src/utils.ts` (L62), `src/internal/inlineLinkParser.ts` (L27, L45, L174), `src/modules/attrs.ts` (L506, L516, L538), `src/modules/emphasis.ts` (L62), and `src/modules/referenceLinks.ts` (L71) exist solely because `ParseContext.unstash?` is marked optional in `src/types.ts` even though `engine.ts` unconditionally provides it. Keeping it optional preserves backward compatibility for custom `ParseContext` mocks in `v1.x`; making `unstash` required in a future `v2.0` would cleanly remove all 9 branches and save a few bytes in every consumer module.

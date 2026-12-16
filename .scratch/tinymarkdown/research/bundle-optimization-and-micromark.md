# Bundle-Size Optimization Pass & `micromark` Architecture Research

- **Date**: 2026-12-17
- **Commits**: `115b8c5` (code optimizations), plus docs/website/baseline refresh

## Executive Summary & Action Steps

1. **Bundle-Size Optimization Results**: Applied 100%-parity, security-preserving gzip optimizations across Core Engine and all 24 modules — cutting **Full Library** from `25.38 KB` → **`21.24 KB` gzip** (`-4,237 bytes`, `-16.3%`), **Presets Bundle** from `24.07 KB` → **`20.18 KB` gzip** (`-3,982 bytes`, `-16.2%`), and **Core Engine** from `926 bytes` → **`912 bytes` gzip**, while **improving** `fullSafe` CommonMark 0.31.2 conformance from `487 / 652` → **`490 / 652` (75.2%)** with zero test or security regressions (`2,263 / 2,263` tests passing, `99.58%` line / `100%` function coverage).
2. **`micromark` Research & State-Machine Assessment**: `micromark` is ~`14–15 KB` gzipped for CommonMark core (~`22 KB` with GFM), ESM-only with `18` dependencies, safe by default (`allowDangerousHtml: false`, `allowDangerousProtocol: false`), and achieves 100% CommonMark via a unified character-code state machine. TinyMarkdown's tree-shakable presets (`basicPreset` `2.50 KB`, `standardPreset` `6.07 KB`, `gfmSafePreset` `9.23 KB` pre-opt) already beat `micromark` on client bundle size, and rewriting isolated TinyMarkdown modules as `micromark`-style state machines would **increase** gzip size (`+120` to `+700 B` per module).
3. **Action Steps**:
   - **Adopted now**: Compact base-36 delta encoding + programmatic math-alphanumeric generation in `htmlEntities.ts` (`-3,308 B` gzip), tuple-based internal structures (`DelimNode`, `WorkItem`, footnote state) to avoid unmangled object keys, unified URL/whitespace/raw-gap helpers, and `micromark` added to the comparison tables in `README.md` and `index.html`.
   - **Deferred / Optional Split-Outs for CEO Decision**: `htmlEntitiesLite` (`-7+ KB`), `autolink` split (`-150–490 B`), `blockquotesSimple` (`-1,009 B`), `headingsAtx` (`-398 B`), `referenceImages` (`-580 B` standalone), and `htmlUnrestrictedInline` (`-1.1 KB`).

---

## Top Module Savings (Minified + Gzipped)

| Module | Before | After | Gzip Delta | Key Technique |
| :--- | ---: | ---: | ---: | :--- |
| `htmlEntities` | 11,126 B | 7,818 B | **-3,308 B** | Base-36 code-point deltas + 8-char suffix table + 133 math-alpha loop |
| `blockquotes` | 1,503 B | 1,347 B | **-156 B** | `[0\|1, tuple]` work items, linear regex `stripNestedQuotes`, merged interrupt regex |
| `htmlWhitelist` | 1,677 B | 1,599 B | **-78 B** | Space-delimited allowlists, unified `isSafeUrlList`, hoisted `Map.get` |
| `emphasis` | 1,220 B | 1,143 B | **-77 B** | 10-element `DelimNode` tuple + 2-bit flags, `text.slice` instead of `fromCodePoint` |
| `footnotes` | 1,005 B | 929 B | **-76 B** | Dropped `referencedOrder[]`, `Symbol()` tuple state, `<x-fn>` internal tag |
| `codeBlocks` | 816 B | 761 B | **-55 B** | Shared `recoverRawGap`, regex `dedentLine`, inlined `isClosingFence` |
| `images` / `headings` / `lists` / `autolink` | — | — | **-35 to -52 B each** | Shared `escapeAndStashAttr`/`updateAnchorDepth`, merged Setext blockers, multiline `LIST_ANY_LINE` |

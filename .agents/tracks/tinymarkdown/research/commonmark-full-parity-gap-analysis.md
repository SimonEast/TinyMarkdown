# CommonMark 0.31.2 Full Parity — Gap Analysis & Feasibility

- **Date**: 2026-12-22
- **Pinned commit**: `TinyMarkdown@bb4c948` (`main`)
- **Conformance suite**: CommonMark 0.31.2 (`652` total examples via `node tests/conformance/run.mjs`)

## Executive Summary + Action Steps

- **Bottom line**: **100% (`652/652`) CommonMark 0.31.2 parity is not achievable without breaking TinyMarkdown's two core goals** (`.agents/overseer/goals.md`):
  1. **Security-first conflict (6 failures, 12.2% of remaining)**: `isSafeUrl()` intentionally blocks non-allowlisted URI schemes (`irc://`, `a+b+c:d`, `made-up-scheme://`, `localhost:5001`, `foo):`), and `codeBlocks.ts` intentionally truncates fenced info strings at `&` to neutralize HTML entity payloads (`CVE-2025-66400`). Passing these requires weakening security defaults.
  2. **Architectural ceiling (25 failures, 51.0% of remaining)**: `src/engine.ts` partitions blocks on blank lines (`/\n\s*\n/`) and runs discrete priority-ordered passes over a flat IR rather than a stateful line-by-line block/inline AST parser. Closing container-in-list nesting (20 failures), Phase-3 cross-construct precedence (2 failures), and tab expansion in containers (3 failures) would require either heavy recursive container duplication or a core rewrite that blows past the `1,024 bytes` gzipped core budget (currently `957 bytes`, `67 bytes` headroom).
- **Practical ceiling on the current architecture**: **~620–626 / 652 (95.1%–96.0%)** while keeping security intact and Core Engine `<= 1,024 bytes` gzipped.
- **Instant 0-byte win discovered**: `src/presets/index.ts` configures `commonmark` and `commonmarkFull` with `autolink()` (defaults: `emails: false, bareUrls: true`), whereas the conformance suite's `fullCommonMark` profile uses `autolink({ emails: true, bareUrls: false })`. Fixing that one option closes **6 failures immediately at 0 extra bytes** (`597 → 603 / 652`, `91.6% → 92.5%`).

### Recommended Action Steps
1. **M1 — Preset option alignment (`0 bytes`, ~15 min)**: Pass `autolink({ emails: true, bareUrls: false })` in `src/presets/index.ts` for `commonmark` and `commonmarkFull` (`597 → 603 / 652`, `92.5%`).
2. **M2 — High-ROI opt-in link polish (`0 bytes` core, ~150–400 bytes in opt-in modules, 1–2 days)**: Add RFC 3986 link destination percent-encoding (`+8`), parenthesized titles `(title)` (`+1`), multi-level bracket depth counter (`+1`), and `referenceLinks` backslash label matching (`+1`) → **614 / 652 (94.2%)**.
3. **Hold at ~94%–96%**: Defer container-in-list rewrites (`lists.ts`), Phase-3 scanner unification (`engine.ts`), and tab-stop expansion unless TinyMarkdown intentionally pivots away from its ultra-minimal core philosophy.
4. **Never weaken the 6 security-gated tests** in default presets; keep them documented as intentional XSS-safety deviations.

---

## 1. Live Conformance Snapshot (`TinyMarkdown@bb4c948`)

| Profile | Passed / Total | Pass Rate | Failures | Delta vs `fullCommonMark` |
| :--- | ---: | ---: | ---: | :--- |
| `standard` | 439 / 652 | 67.3% | 213 | -164 (lightweight `bold`/`italics`, no raw HTML/entities/indented code/autolink) |
| `fullSafe` | 490 / 652 | 75.2% | 162 | -113 (`htmlWhitelist()` vs `htmlUnrestricted`, no `htmlEntities`, lightweight `bold`/`italics`) |
| `commonmark` (preset) | 588 / 652 | 90.2% | 64 | -15 (6 autolink default diffs + 9 omitted `htmlEntities`: `#25–#27, #37–#41, #506`) |
| `commonmarkFull` (preset) | 597 / 652 | 91.6% | 55 | -6 (autolink default diffs: `#597, #602, #604, #605, #608, #611`) |
| `fullCommonMark` (profile) | **603 / 652** | **92.5%** | **49** | Baseline upper bound |

**Bundle sizes (`node scripts/verify-size.mjs --check`)**:
- **Core Engine**: `957 bytes` gzipped (`1,747 bytes` min) — guardrail `<= 1,024 bytes` (`67 bytes` headroom)
- **Presets Bundle**: `31.70 KB` gzipped (`82,979 bytes` min)
- **Full Library**: `39.52 KB` gzipped (`107,644 bytes` min)

---

## 2. Root-Cause Breakdown of All 49 Remaining Failures (`fullCommonMark`)

All 49 failures partition cleanly into 7 mutually exclusive clusters (`20 + 8 + 6 + 5 + 5 + 3 + 2 = 49`):

| Cluster | Count | % of 49 | Spec Sections | Responsible File(s) | Difficulty |
| :--- | ---: | ---: | :--- | :--- | :--- |
| **A. Container blocks inside list items** | 20 | 40.8% | List items (15), Lists (4), Thematic breaks (1) | `lists.ts`, `blockquotes.ts`, `codeBlocks.ts`, `indentedCodeBlocks.ts`, `headings.ts`, `hr.ts` | Hard (architectural) |
| **B. Link destination percent-encoding (RFC 3986)** | 8 | 16.3% | Entity refs (2), Link ref defs (2), Links (4) | `internal/inlineLinkParser.ts`, `referenceLinks.ts` | Easy (quick win) |
| **C. Intentional / security-gated exclusions** | 6 | 12.2% | Autolinks (4), CodeBlocks/Entities (1), Links (1) | `autolink.ts`, `codeBlocks.ts`, `utils.ts` (`isSafeUrl`) | Won't-fix (security) |
| **D. Nested links & bracket precedence** | 5 | 10.2% | Links (5) | `internal/inlineLinkParser.ts`, `referenceLinks.ts` | Easy (`#512`) to Hard (4) |
| **E. Link parser & reference label edge cases** | 5 | 10.2% | Links (5) | `internal/inlineLinkParser.ts`, `referenceLinks.ts` | Easy–Medium |
| **F. Tab expansion (4-col stops) in containers** | 3 | 6.1% | Tabs (3) | `lists.ts`, `blockquotes.ts`, `indentedCodeBlocks.ts` | Medium–Hard |
| **G. Cross-construct inline precedence (Phase 3)** | 2 | 4.1% | Code spans (2) | `engine.ts`, `inlineCode.ts`, `htmlUnrestricted.ts`, `autolink.ts` | Hard (architectural) |

### Cluster Notes & Representative Examples
- **A (20)**: `#61, #254, #263, #264, #270, #271, #273, #274, #278, #286, #287, #288, #290, #292, #293, #300, #318, #320, #321, #324`. E.g. `#263` (fenced code block + blockquote inside numbered list item) and `#61` (`- * * *` thematic break inside list item). `lists.ts` does not recursively re-run block hooks on stripped list-item contents.
- **B (8)**: `#32, #33, #202, #206, #502, #503, #504, #507`. E.g. `#32` (`href="/föö"` vs expected `href="/f%C3%B6%C3%B6"`), `#502` (`href="foo\\bar"` vs `href="foo%5Cbar"`). Purely opt-in link-destination encoding.
- **C (6)**: `#34` (`CVE-2025-66400` entity truncation in `codeBlocks.ts`), `#500` (`isSafeUrl("foo):")` returns `false`), `#596, #598, #599, #601` (`isSafeUrl()` rejects `irc://`, `a+b+c:d`, `made-up-scheme://`, `localhost:5001`).
- **D (5)**: `#512` (Easy: `nested` boolean allows only 1 bracket level instead of a depth counter) and `#518, #519, #520, #533` (Hard: outer-first scan vs CommonMark innermost-wins / no-links-in-links rule).
- **E (5)**: `#505` (Easy: parenthesized `(title)` in `inlineLinkParser.ts`), `#545` (Easy: `referenceLinks.ts` unescapes backslashes when matching labels), `#491, #494` (Medium: Phase-4 HTML escaping runs before Phase-5 `inlineLinkParser.ts`), `#540` (Medium: Unicode case folding `ẞ` → `ss`).
- **F (3)**: `#5, #6, #7` — 4-column tab stops inside `>` blockquotes and `-` list markers before indented code blocks.
- **G (2)**: `#344, #346` — `inlineCode` (Phase 3 priority 10) always runs across the full block before `htmlUnrestricted` (15) and `autolink` (18), instead of left-to-right first-opener-wins scanning.

---

## 3. Parity Milestones & Trade-Offs

| Milestone | Scope | Expected `commonmarkFull` Score | Effort | Core Impact | Recommendation |
| :--- | :--- | ---: | :--- | :--- | :--- |
| **M0: Current `main`** | As-is (`autolink()` default mismatch in preset) | 597/652 (91.6%) preset / 603/652 (92.5%) profile | — | `957 bytes` gz | — |
| **M1: Preset Alignment** | `autolink({ emails: true, bareUrls: false })` on `commonmark` & `commonmarkFull` | **603 / 652 (92.5%)** | ~15 min | **0 bytes** | **Do now** |
| **M2: High-ROI Polish** | Cluster B (+8), `#505` (+1), `#512` (+1), `#545` (+1) | **614 / 652 (94.2%)** | 1–2 days | **0 bytes** (~150–400 bytes opt-in) | **Recommended for v1.x** |
| **M3: Practical Ceiling** | `#491/#494` (+2), `#540` (+1), partial container-in-list support | **~620–626 / 652 (95.1%–96.0%)** | 1–2 weeks | **0 bytes** (if opt-in; ~1.5–3.5 KB in `lists.ts`) | **Optional** |
| **M4: 100% Full Spec** | Stateful line-by-line AST rewrite + disabling 6 security checks | 652 / 652 (100%) | Multi-week rewrite | **Breaks `<= 1,024 bytes` & XSS policy** | **Do NOT do** |

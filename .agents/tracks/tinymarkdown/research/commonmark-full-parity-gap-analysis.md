# CommonMark 0.31.2 Full Parity — Gap Analysis & Remaining 38 Items (Post-M1 + M2)

- **Date**: 2026-12-22
- **Updated after**: Ticket `#97` (M1 preset `autolink` alignment) and Ticket `#98` (M2 high-ROI link & reference polish) merged on `main`.
- **Conformance suite**: CommonMark 0.31.2 (`652` total examples via `node tests/conformance/run.mjs`).

## Executive Summary + Action Steps

- **Where we are now**: **`commonmarkFull` matches `fullCommonMark` exactly at `614 / 652` (`94.2%`, `38` remaining failures)** — up from `597 / 652` (`91.6%`, `55` failures) with **`0 bytes` added to the Core Engine** (`957 bytes` gzipped, `67 bytes` headroom under `1,024 bytes`).
- **19 of 26 CommonMark 0.31.2 sections are at `100.0%` parity** (including Backslash escapes, Thematic? no `18/19`, ATX & Setext headings, Indented & Fenced code blocks, HTML blocks, Link reference definitions, Paragraphs, Blank lines, Block quotes, Inlines, Emphasis & strong emphasis `132/132`, Images `22/22`, Raw HTML `20/20`, Hard & Soft line breaks, and Textual content).
- **Can we reach 100% without rewriting `src/engine.ts`?** **Yes — see [Multi-Pass / Sentinel Architecture Research](commonmark-multipass-sentinel-architecture.md)**:
  - **Up to `646 / 652` (`99.1%`)** with default XSS safety intact via an opt-in Phase-2 block parser reading `context.raw` (Design B, `0` core bytes, est. `~3.5–6 KB` gz opt-in).
  - **`652 / 652` (`100%`)** only if developers *explicitly and knowingly* opt in to relaxing the 6 security-gated tests (`Cluster C`) via trusted-only flags (never enabled by default).

### Action Steps
1. Decide whether to cut **`v1.2.0`** now (with VitePress parity `#92`–`#96` + CommonMark M1/M2 `#97`–`#98` at `94.2%` parity) or land Ticket `#67` (`createMarkdownStream`) first.
2. Optional future zero-core-byte opt-in work (only if desired):
   - **Quickest remaining wins (+6 tests → `620/652`, `95.1%`)**: Cluster G Phase-3 left-to-right scanner (`#344`, `#346`) + Cluster D innermost-bracket stack (`#518`, `#519`, `#520`, `#533`).
   - **Opt-in `commonmarkSpec` block parser (+23 tests → `646/652`, `99.1%`)**: Design B on `context.raw` for Cluster A (`20`) + Cluster F (`3`).
   - **Opt-in trusted-only security flags (+6 tests → `652/652`, `100%`)**: Explicit `allowAnyScheme` / `allowEntityInfoString` flags for Cluster C (`6`).

---

## 1. Live Conformance Snapshot (Post-M1 + M2)

| Profile | Before (M0) | After (M1 + M2) | Delta | Remaining Failures |
| :--- | ---: | ---: | ---: | ---: |
| `standard` | 439 / 652 (67.3%) | **447 / 652 (68.6%)** | +8 | 205 |
| `fullSafe` | 490 / 652 (75.2%) | **498 / 652 (76.4%)** | +8 | 154 |
| `commonmark` (preset) | 588 / 652 (90.2%) | **602 / 652 (92.3%)** | +14 | 50 (38 + 12 omitted `htmlEntities`) |
| `commonmarkFull` (preset) | 597 / 652 (91.6%) | **614 / 652 (94.2%)** | **+17** | **38** |
| `fullCommonMark` (profile) | 603 / 652 (92.5%) | **614 / 652 (94.2%)** | **+11** | **38** |

**Exact 38 Remaining Failing Example IDs (`commonmarkFull` / `fullCommonMark`)**:
`[5, 6, 7, 34, 61, 254, 263, 264, 270, 271, 273, 274, 278, 286, 287, 288, 290, 292, 293, 300, 318, 320, 321, 324, 344, 346, 491, 494, 500, 518, 519, 520, 533, 540, 596, 598, 599, 601]`

**Bundle sizes (`node scripts/verify-size.mjs --check`)**:
- **Core Engine**: `957 bytes` gzipped (`1,747 bytes` min) — guardrail `<= 1,024 bytes` (`67 bytes` headroom, **0 bytes delta**)
- **Presets Bundle**: `31.88 KB` gzipped (`83,406 bytes` min)
- **Full Library**: `39.69 KB` gzipped (`108,067 bytes` min)

---

## 2. Complete Inventory of All 38 Remaining Failures

Every single remaining failure is accounted for once (`20 + 6 + 4 + 3 + 3 + 2 = 38`):

| Cluster | Count | % of 38 | Exact Failing Example IDs | Spec Sections | Responsible File(s) | Path Forward (0 Core Bytes) |
| :--- | ---: | ---: | :--- | :--- | :--- | :--- |
| **A. Container blocks inside list items** | 20 | 52.6% | `#61, #254, #263, #264, #270, #271, #273, #274, #278, #286, #287, #288, #290, #292, #293, #300, #318, #320, #321, #324` | List items (15), Lists (4), Thematic breaks (1) | `lists.ts`, `blockquotes.ts`, `codeBlocks.ts`, `indentedCodeBlocks.ts`, `headings.ts`, `hr.ts` | Opt-in Phase-2 block parser on `context.raw` (Design B) |
| **C. Security-gated exclusions** | 6 | 15.8% | `#34, #500, #596, #598, #599, #601` | Autolinks (4), CodeBlocks/Entities (1), Links (1) | `autolink.ts`, `codeBlocks.ts`, `utils.ts` (`isSafeUrl`) | Keep secure by default; optional explicit trusted-only opt-in flags |
| **D. Nested links & bracket precedence** | 4 | 10.5% | `#518, #519, #520, #533` | Links (4) | `internal/inlineLinkParser.ts`, `referenceLinks.ts` | Replace outer-first scan with innermost-bracket stack |
| **E. Link & reference edge cases** | 3 | 7.9% | `#491, #494, #540` | Links (3) | `internal/inlineLinkParser.ts`, `referenceLinks.ts` | Phase ordering for `#491/#494` (`<b>`/`<foo` before Phase-4 escape); Unicode case fold `ẞ` → `ss` for `#540` |
| **F. 4-col tab stops in containers** | 3 | 7.9% | `#5, #6, #7` | Tabs (3) | `lists.ts`, `blockquotes.ts`, `indentedCodeBlocks.ts` | Container-aware tab expansion in Design B |
| **G. Cross-construct inline precedence** | 2 | 5.3% | `#344, #346` | Code spans (2) | `inlineCode.ts`, `htmlUnrestricted.ts`, `autolink.ts` | Phase-3 priority `5` left-to-right opener scanner |

*(Cluster B — 8 RFC 3986 link destination percent-encoding tests — plus `#505`, `#512`, and `#545` are **100% resolved** in Ticket `#98`.)*

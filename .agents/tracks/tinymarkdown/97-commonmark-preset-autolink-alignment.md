# Ticket #97: Align `autolink` Options in CommonMark Presets (M1)

- **Type**: bug
- **Status**: resolved
- **Priority**: high
- **Review**: auto
- **Target**: v1.2
- **Blocked by**: none

## Goal
Align the `commonmark` and `commonmarkFull` presets in `src/presets/index.ts` with the CommonMark 0.31.2 specification (and the `fullCommonMark` conformance profile in `tests/conformance/profiles.mjs`) by passing `autolink({ emails: true, bareUrls: false })` instead of bare `autolink()`.

## Acceptance Criteria
- [x] `commonmark` and `commonmarkFull` presets pass `autolink({ emails: true, bareUrls: false })` (keeping `basic`, `standard`, `qa`, `gfmSafe`, `gfm`, and `vitepress` unchanged).
- [x] Conformance check passes all 6 previously mismatched autolink tests (`#597`, `#602`, `#604`, `#605`, `#608`, `#611`) in both `commonmark` (`588 → 594 / 652` before #98, `602 / 652` after #98) and `commonmarkFull` (`597 → 603 / 652` before #98, `614 / 652` after #98).
- [x] `tests/conformance/baseline.json` updated to reflect the improved baseline.
- [x] Core Engine remains `<= 1,024 bytes` gzipped (`957 bytes`, `0 bytes` impact).
- [x] Unit tests, `npm run build`, `npx vitest run --no-color`, `node scripts/verify-size.mjs --check`, and `node tests/conformance/run.mjs` all pass.

## Verification brake
- Fresh-context `/verify-simon` audit (`036d25f7..bae40ecf`): **`PASS`** (0 Critical, 0 Major).
  - Verified `_commonmarkPlugins` uses `autolink({ emails: true, bareUrls: false })`, no other presets changed, no security regressions in `autolink.ts` / `isSafeUrl()`, `56/56` test files / `3,722/3,722` tests passing, `957 bytes` Core Engine gzipped.

## Completion checklist (do not skip)
- [x] Code changes reviewed against `AGENTS.md` and `docs/SECURITY.md`
- [x] Fresh `/verify-simon` subagent returned `PASS`
- [x] Ticket status updated and committed on branch
- [x] Merged `--no-ff` to `main` and pushed

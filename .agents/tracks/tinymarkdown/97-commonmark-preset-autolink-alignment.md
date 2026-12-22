# Ticket #97: Align `autolink` Options in CommonMark Presets (M1)

- **Type**: bug
- **Status**: claimed
- **Priority**: high
- **Review**: auto
- **Target**: v1.2
- **Blocked by**: none

## Goal
Align the `commonmark` and `commonmarkFull` presets in `src/presets/index.ts` with the CommonMark 0.31.2 specification (and the `fullCommonMark` conformance profile in `tests/conformance/profiles.mjs`) by passing `autolink({ emails: true, bareUrls: false })` instead of bare `autolink()`.

## Acceptance Criteria
- [x] `commonmark` and `commonmarkFull` presets pass `autolink({ emails: true, bareUrls: false })` (keeping `basic`, `standard`, `qa`, `gfmSafe`, `gfm`, and `vitepress` unchanged).
- [x] Conformance check passes all 6 previously mismatched autolink tests (`#597`, `#602`, `#604`, `#605`, `#608`, `#611`) in both `commonmark` (`588 → 594 / 652`) and `commonmarkFull` (`597 → 603 / 652`).
- [x] `tests/conformance/baseline.json` updated to reflect the improved baseline.
- [x] Core Engine remains `<= 1,024 bytes` gzipped (`0 bytes` impact).
- [x] Unit tests, `npm run build`, `npx vitest run --no-color`, `node scripts/verify-size.mjs --check`, and `node tests/conformance/run.mjs` all pass.

## Changes made 2026-12-22
- **Why**: `commonmark` and `commonmarkFull` previously used bare `autolink()`, which differed from CommonMark 0.31.2 (missing angle-bracket email autolinks / enabling bare URL autolinks).
- **Special things to note**:
  - Only `_commonmarkPlugins` (and the `commonmark` JSDoc) was modified; `_commonmarkFullPlugins` inherits it via spread. All other presets (`basic`, `standard`, `qa`, `gfmSafe`, `gfm`, `vitepress`) remain unchanged.
  - `README.md` / `index.html` stats update not performed in this isolated M1 slice; follow up with `npm run docs:stats` after merge if desired.
- **Change outline**:
  - `src/presets/index.ts`: changed `autolink()` → `autolink({ emails: true, bareUrls: false })` in `_commonmarkPlugins` and updated `commonmark` JSDoc.
  - `src/presets/tests/presets.test.ts`: added assertions verifying angle-bracket email autolinks and disabled bare URL autolinks for `commonmark` and `commonmarkFull`.
  - `tests/conformance/baseline.json`: regenerated via `node tests/conformance/run.mjs --write-baseline` (`commonmark`: `588→594`, `commonmarkWithFullEntities`: `597→603`).

## Steps to verify
1. Run `npm run build && npx vitest run --no-color && node scripts/verify-size.mjs --check && node tests/conformance/run.mjs`.
2. Confirm `commonmark` is `594/652 (91.1%)` and `commonmarkWithFullEntities` is `603/652 (92.5%)` with `0` baseline delta.
3. Confirm `commonmark('<foo@bar.example.com>').html()` outputs `<p><a href="mailto:foo@bar.example.com">foo@bar.example.com</a></p>` and `commonmark('https://example.com').html()` outputs `<p>https://example.com</p>`.

## Verification brake
*(Handed back to parent Overseer — subagent spawning is unavailable in this environment)*

## Code improvement opportunities
- Run `npm run docs:stats` after merging to sync `README.md` and queue `index.html` parity numbers (`commonmark` 90.2% → 91.1%, `commonmarkFull` 91.6% → 92.5%).
- Consider removing the `commonmarkFull` / `fullCommonMark` parity gap note in `tests/conformance/profiles.mjs` if they now share identical conformance scores (603/652).

## Completion checklist (do not skip)
- [ ] Code changes reviewed against `AGENTS.md` and `docs/SECURITY.md`
- [ ] Fresh `/verify-simon` subagent returned `PASS`
- [ ] Ticket status updated and committed on branch
- [ ] Merged `--no-ff` to `main` and pushed

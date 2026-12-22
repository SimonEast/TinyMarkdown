# Ticket #97: Align `autolink` Options in CommonMark Presets (M1)

- **Type**: bug
- **Status**: ready
- **Priority**: high
- **Review**: auto
- **Target**: v1.2
- **Blocked by**: none

## Goal
Align the `commonmark` and `commonmarkFull` presets in `src/presets/index.ts` with the CommonMark 0.31.2 specification (and the `fullCommonMark` conformance profile in `tests/conformance/profiles.mjs`) by passing `autolink({ emails: true, bareUrls: false })` instead of bare `autolink()`.

## Acceptance Criteria
- [ ] `commonmark` and `commonmarkFull` presets pass `autolink({ emails: true, bareUrls: false })` (keeping `basic`, `standard`, `qa`, `gfmSafe`, `gfm`, and `vitepress` unchanged).
- [ ] Conformance check passes all 6 previously mismatched autolink tests (`#597`, `#602`, `#604`, `#605`, `#608`, `#611`) in both `commonmark` (`588 → 594 / 652`) and `commonmarkFull` (`597 → 603 / 652`).
- [ ] `tests/conformance/baseline.json` updated to reflect the improved baseline.
- [ ] Core Engine remains `<= 1,024 bytes` gzipped (`0 bytes` impact).
- [ ] Unit tests, `npm run build`, `npx vitest run --no-color`, `node scripts/verify-size.mjs --check`, and `node tests/conformance/run.mjs` all pass.

## Verification brake
*(To be completed by a fresh `/verify-simon` subagent)*

## Completion checklist (do not skip)
- [ ] Code changes reviewed against `AGENTS.md` and `docs/SECURITY.md`
- [ ] Fresh `/verify-simon` subagent returned `PASS`
- [ ] Ticket status updated and committed on branch
- [ ] Merged `--no-ff` to `main` and pushed

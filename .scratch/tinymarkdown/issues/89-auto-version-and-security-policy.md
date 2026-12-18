# 89 — Auto-Update Website Version from `package.json` & Add GitHub Security Policy Header (`main` + `v1.1`)

- **Type:** chore
- **Status:** resolved
- **Target:** v1.1 (also backport to `main`)
- **Review:** auto

## Executive Summary + Action Steps

**Goal:** Eliminate manual version drift on the GitHub Pages website by auto-injecting `package.json`'s `version` into `index.html` at Vite dev & build time, and turn `docs/SECURITY.md` into a proper GitHub Security Policy while preserving its living audit log.

**Action Steps:**
1. **Auto-inject website version from `package.json`:**
   - Add a small Vite `transformIndexHtml` plugin (used by both `vite.config.ts` for `vite` dev/tests and `vite.site.config.ts` for `npm run build:site`) that reads `package.json` `version` and replaces `%PKG_VERSION%` (or injects `v${pkg.version}` into `data-stat="pkg-version"` version pills) in `index.html`.
   - Update both version pills in `index.html` (desktop sticky header + mobile hero) to use `data-stat="pkg-version"` / `%PKG_VERSION%` so every future `npm version` bump updates the site automatically with zero manual edits and zero extra runtime JS.
   - Add a headless browser check in `demo/tests/ui.test.ts` verifying the rendered version pill matches `v${pkg.version}` from `package.json`.
   - Also deduplicate the pre-existing duplicate `htmlEntities` key in `demo/modules-registry.ts` (`FRIENDLY_NAMES`).
2. **GitHub Security Policy header in `docs/SECURITY.md`:**
   - Add a clear, concise GitHub Security Policy header at the top of `docs/SECURITY.md` (which GitHub natively detects as the repo's Security Policy tab):
     - **Supported Versions** table (latest `1.x` minor/patch supported; `< 1.0` unsupported).
     - **Reporting a Vulnerability**: direct reporters to submit privately via GitHub Security Advisories (`https://github.com/SimonEast/TinyMarkdown/security/advisories`) rather than opening public issues; outline helpful report details (repro Markdown input, enabled modules/preset, expected vs. actual HTML) and expected response/coordinated disclosure process.
     - **Security Scope**: concise summary of default XSS-safe model (`htmlUnrestricted` opt-in caveat).
   - Keep the existing `## Core Security Invariants`, `## Historical Findings & Fixes`, `## Mutation Ideas for Future Security Audits`, and `## Regression Test Suite` intact below.
3. **Apply to both `v1.1` and `main`** so the live `v1.0.1` GitHub Pages site updates to `v1.0.1` immediately and GitHub's default-branch Security tab reflects the new policy.

## Acceptance Criteria
- [x] `index.html` version pills automatically display `v${pkg.version}` during both `vite` dev (`npm run test:ui`) and `npm run build:site` (verified in built `dist-site/index.html` or equivalent output).
- [x] `demo/tests/ui.test.ts` asserts rendered version pill equals `v${pkg.version}` from `package.json`.
- [x] `docs/SECURITY.md` starts with a clear GitHub Security Policy section pointing private reports to `https://github.com/SimonEast/TinyMarkdown/security/advisories`.
- [x] `npm run typecheck`, `npx vitest run --no-color`, `npm run build:site`, and `npm run size:check` pass.

## Changes made [2026-12-18]
- Created shared Vite `transformIndexHtml` helper `scripts/vite-pkg-version.ts` (`pkgVersionPlugin()`) that reads `package.json`'s `version` and replaces `%PKG_VERSION%` tokens with `v${pkg.version}`.
- Wired `pkgVersionPlugin()` into both `vite.config.ts` (for `vite` dev/tests) and `vite.site.config.ts` (for `npm run build:site`).
- Updated only the two version pills in `index.html` (lines 21 and 61) to `<span class="badge-pill" data-stat="pkg-version">%PKG_VERSION%</span>`.
- Added a headless browser test in `demo/tests/ui.test.ts` verifying both `[data-stat="pkg-version"]` pills render `v${pkg.version}` from `package.json` with zero leftover `%PKG_VERSION%`.
- Removed the duplicate `htmlEntities: 'HTML Entities (Opt-in)'` key in `demo/modules-registry.ts` (`FRIENDLY_NAMES`), preserving `htmlEntities: 'HTML Entities (Full)'`.
- Prepended a GitHub Security Policy header to `docs/SECURITY.md` (Supported Versions table, private Reporting a Vulnerability section via GitHub Security Advisories, Response & Disclosure Process, and Security Scope) while preserving all existing audit log sections intact below.

## Steps to verify
1. Run `npm run dev` (or `npm run test:ui`) and inspect the desktop sticky header (`#nav-meta-pills`) and mobile hero (`#hero-meta-pills`, viewport ≤ 768px): both `[data-stat="pkg-version"]` pills should display `v1.0.0` (matching `package.json`) with no `%PKG_VERSION%` placeholder.
2. Run `npm run build:site` and inspect `dist-site/index.html`: confirm both `data-stat="pkg-version"` spans contain `v1.0.0` and `%PKG_VERSION%` does not appear anywhere in the file.
3. Temporarily bump `version` in `package.json` (or inspect `scripts/vite-pkg-version.ts`) to confirm both dev and `build:site` pick up the new version automatically without editing `index.html`.
4. Open `demo/modules-registry.ts` and confirm `FRIENDLY_NAMES` contains only one `htmlEntities` entry (`'HTML Entities (Full)'`).
5. Review `docs/SECURITY.md` from top to bottom: confirm the GitHub Security Policy header appears first with the private advisories link (`https://github.com/SimonEast/TinyMarkdown/security/advisories`), and that `## Core Security Invariants`, `## Historical Findings & Fixes`, `## Mutation Ideas for Future Security Audits`, and `## Regression Test Suite` remain intact below.

## Verification brake
- [x] Pass 1 (`c_d15378ece72a112b`): **PASS** — fresh `/verify-simon` verified `scripts/vite-pkg-version.ts`, both Vite configs, `index.html` minimal diff, `dist-site/index.html` output (`v1.0.0` × 2, zero `%PKG_VERSION%`), headless Chrome test, `demo/modules-registry.ts` dedup, `docs/SECURITY.md` policy header + preserved audit log, `typecheck`, `3,529/3,529` tests, `build:site`, and `size:check` (Core `912 bytes` gzip).

## Code improvement opportunities
- Guard `typeof pkg.version === 'string' && pkg.version.trim()` in `pkgVersionPlugin()` to fail fast on a malformed `package.json`.
- Consider adding a lightweight unit test for `pkgVersionPlugin` (e.g., passing a temp `package.json` path) if more build-time HTML tokens are added later.

## Completion checklist (do not skip)
- [x] Implementation complete and tested
- [x] `/verify-simon` PASS recorded
- [x] Merged to `v1.1` (and backported when `v1.1` merges into `main`)

# 89 — Auto-Update Website Version from `package.json` & Add GitHub Security Policy Header (`main` + `v1.1`)

- **Type:** chore
- **Status:** ready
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
   - Add a clear, concise GitHub Security Policy section at the top of `docs/SECURITY.md` (which GitHub natively detects as the repo's Security Policy tab):
     - **Supported Versions** table (latest `1.x` minor/patch supported; `< 1.0` unsupported).
     - **Reporting a Vulnerability**: direct reporters to submit privately via GitHub Security Advisories (`https://github.com/SimonEast/TinyMarkdown/security/advisories`) rather than opening public issues; outline helpful report details (repro Markdown input, enabled modules/preset, expected vs. actual HTML) and expected response/coordinated disclosure process.
     - **Security Scope**: concise summary of default XSS-safe model (`htmlUnrestricted` opt-in caveat).
   - Keep the existing `## Core Security Invariants`, `## Historical Findings & Fixes`, `## Mutation Ideas for Future Security Audits`, and `## Regression Test Suite` intact below.
3. **Apply to both `v1.1` and `main`** so the live `v1.0.1` GitHub Pages site updates to `v1.0.1` immediately and GitHub's default-branch Security tab reflects the new policy.

## Acceptance Criteria
- [ ] `index.html` version pills automatically display `v${pkg.version}` during both `vite` dev (`npm run test:ui`) and `npm run build:site` (verified in built `dist-site/index.html` or equivalent output).
- [ ] `demo/tests/ui.test.ts` asserts rendered version pill equals `v${pkg.version}` from `package.json`.
- [ ] `docs/SECURITY.md` starts with a clear GitHub Security Policy section pointing private reports to `https://github.com/SimonEast/TinyMarkdown/security/advisories`.
- [ ] `npm run typecheck`, `npx vitest run --no-color`, `npm run build:site`, and `npm run size:check` pass.

## Verification brake
- [ ] Fresh `/verify-simon` subagent returns `PASS`

## Completion checklist (do not skip)
- [ ] Implementation complete and tested
- [ ] `/verify-simon` PASS recorded
- [ ] Merged to `v1.1` (and backported cleanly to `main`)

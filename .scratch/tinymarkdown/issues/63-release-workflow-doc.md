# Ticket #63: Release Workflow Guide (`docs/RELEASE.md`)

- **Status:** ready-for-review
- **Type:** docs
- **Priority:** medium
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary & Action Steps
Create a clear, repeatable release runbook at `docs/RELEASE.md` covering version bumping, `CHANGELOG.md` updates, pre-release verification gates, git tagging, GitHub Releases, npm publishing (`npm pack --dry-run` / `npm publish`), and GitHub Pages deployment via `docs/deploy-pages.yml` so v1.0 and all future releases are fast, low-risk, and reproducible.

## Scope & Acceptance Criteria
1. **Create `docs/RELEASE.md`** covering:
   - Pre-release verification checklist (`npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage`, `npm run size:check`, `npm run conformance`, `npm run build`, `npm run build:site`, `npm pack --dry-run`).
   - Stats & docs freshness sync (`npm run size`, `npm run conformance -- --write-baseline`, `npm run docs:stats`, `README.md`, `index.html`).
   - SemVer version bumping (`npm version patch|minor|major`), `CHANGELOG.md` entry format (Keep a Changelog), annotated git tags (`v1.0.0`), and GitHub Release creation.
   - npm publishing steps (2FA / provenance, `prepublishOnly` hook, verifying unpacked tarball contents, post-publish smoke test).
   - GitHub Pages deployment note referencing the saved workflow template at `docs/deploy-pages.yml`.
2. **Create starter `CHANGELOG.md`** (with `[Unreleased]` section summarizing key pre-v1.0 capabilities cleanly).
3. **Link `docs/RELEASE.md`** briefly from `README.md` `## Development` section (1 line, keeping `README.md` concise).

## Completion checklist (do not skip)
- [x] `docs/RELEASE.md` created with complete, accurate commands verified against `package.json`
- [x] Starter `CHANGELOG.md` created
- [x] `README.md` Development section links to `docs/RELEASE.md`
- [x] Fresh `/verify-simon` subagent returned `PASS`

## Changes made 2026-12-16
- Created `docs/RELEASE.md` with a step-by-step release runbook verified against `package.json` and `docs/deploy-pages.yml`, covering stats/docs freshness sync (`npm run size`, `npm run conformance -- --write-baseline`, `npm run docs:stats`, `README.md`, `index.html`), pre-release verification gates (`npm ci`, `npm run typecheck`, `npx vitest run --no-color`, `npm run test:coverage`, `npm run size:check`, `npm run conformance`, `npm run build`, `npm run build:site`, `npm pack --dry-run`), SemVer version bumping (`npm version patch|minor|major` + initial `v1.0.0` tag note), Keep a Changelog updates, annotated git tags, npm publishing (`prepublishOnly`, tarball inspection, 2FA local vs. CI `--provenance`, post-publish ESM/CJS smoke test), GitHub Release creation, and GitHub Pages activation from the `docs/deploy-pages.yml` template.
- Created starter `CHANGELOG.md` in Keep a Changelog 1.1.0 format with an `[Unreleased]` section summarizing TinyMarkdown's core engine, 24 modular plugins, 7 tree-shakable presets, security hardening, and CommonMark 0.31.2 conformance tooling.
- Added a 1-line link to `docs/RELEASE.md` in `README.md` under `## Development` without modifying any other section.
- Verified `npm run typecheck` (PASS) and `npm run size:check` (PASS; Core Engine 847 B gzip <= 1,024 B, read-only, `demo/build-stats.json` untouched).

## Steps to verify
1. Read `docs/RELEASE.md` and cross-check every `npm run ...` command against `package.json` `scripts`, `"files"`, and `"exports"` (`dist/index.*`, `dist/presets.*`).
2. Confirm `docs/RELEASE.md` covers all 5 required areas: pre-release verification gates, stats/docs freshness sync, SemVer + `CHANGELOG.md` + annotated tag + GitHub Release, npm publish (`prepublishOnly`, 2FA, CI `--provenance`, tarball check, post-publish smoke check), and the `docs/deploy-pages.yml` template note.
3. Read `CHANGELOG.md` and verify Keep a Changelog format, `[Unreleased]` summary accuracy (core engine, 24 modules, 7 presets, security hardening, CommonMark 0.31.2 conformance), and valid comparison link.
4. Check `git diff README.md` to confirm only a single concise link line was added inside `## Development`.
5. Run `npm run typecheck` and `npm run size:check` and confirm `git status` shows no modifications to `demo/build-stats.json`, `tests/conformance/baseline.json`, or any `src/` file.

## Verification brake
- **2026-12-16 — PASS** (Fresh `/verify-simon` Subagent ID: `c_2dbf51a5cf1483e5`): Verified every npm script and command in `docs/RELEASE.md` against `package.json`, confirmed `docs/deploy-pages.yml` template note, verified starter `CHANGELOG.md`, verified 1-line `README.md` Development link, confirmed `demo/build-stats.json` and `tests/conformance/baseline.json` untouched, and confirmed `npm run typecheck` (exit 0) and `npm run size:check` (`847 B` gzip PASS).

## Code improvement opportunities
- **Optional `CHANGELOG.md` in npm tarball**: `package.json` `"files"` currently lists `["dist", "README.md", "LICENSE"]`. If you want `CHANGELOG.md` shipped inside the published npm tarball, add `"CHANGELOG.md"` to `"files"` in a future release prep commit (adds ~1–2 KB unpacked).
- **Automated release workflow (`.github/workflows/release.yml`)**: Once `.github/workflows/` files are added manually, a tag-triggered GitHub Actions workflow (`on: push: tags: ['v*']`) could run the verification gates and publish to npm with `--provenance` automatically via npm Trusted Publishing.
- **Keep `docs/RELEASE.md` in sync with `package.json`**: If `package.json` script names or `exports` entry points change later, update `docs/RELEASE.md` in the same PR.

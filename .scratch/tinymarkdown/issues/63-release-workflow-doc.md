# Ticket #63: Release Workflow Guide (`docs/RELEASE.md`)

- **Status:** ready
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
- [ ] `docs/RELEASE.md` created with complete, accurate commands verified against `package.json`
- [ ] Starter `CHANGELOG.md` created
- [ ] `README.md` Development section links to `docs/RELEASE.md`
- [ ] Fresh `/verify-simon` subagent returned `PASS`

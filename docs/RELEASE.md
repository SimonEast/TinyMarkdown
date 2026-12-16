# Release Workflow Guide

Repeatable checklist for cutting `v1.0.0` and all future releases of **TinyMarkdown** (`tinymarkdown`). Every command below is verified against `package.json`.

## Responsibility Split (90% Agent / 10% Maintainer)

- **Agent (Steps 1–3, 4.1, 4.3, 5):** Syncs stats & docs, runs all verification gates, updates `CHANGELOG.md`, bumps version & creates the annotated git tag, pushes `main` + tags, inspects the `npm pack` tarball, and (after publish) runs the post-publish smoke check and creates the GitHub Release.
- **Maintainer / CEO (Step 4.2):** Performs final sign-off / spot-check and runs `npm publish --access public` locally (authenticated with npm 2FA).

---

## 1. Sync Stats & Freshness Docs *(Agent)*

If any code, modules, presets, or tests changed since the last stats refresh, regenerate live metrics before starting the release:

```bash
npm run size                              # Recalculates bundle & module sizes → demo/build-stats.json
npm run conformance -- --write-baseline   # Updates CommonMark 0.31.2 baseline → tests/conformance/baseline.json
npm run docs:stats                        # Emits ready-to-paste Markdown tables (add `-- --json` for JSON)
```

Then verify and update:
- **`README.md`**: bundle sizes, module list, 7-preset descriptions, CommonMark 0.31.2 coverage, and test counts.
- **`index.html`**: public showcase site stats and module/preset copy (use `bytes` up to `1.5 KB` / `1,536 bytes`, and `KB` above `1.5 KB`).

Commit any refreshed stats and docs to `main` before bumping the version.

---

## 2. Pre-Release Verification Gates *(Agent)*

Start from a clean `main` working tree (`git status` clean, latest `origin/main` pulled) and run every gate:

```bash
npm ci
npm run typecheck          # TypeScript check (tsc --noEmit)
npx vitest run --no-color  # Full test suite (unit, security, headless Chromium UI; same as `npm test`)
npm run test:coverage      # V8 coverage report across src/
npm run size:check         # Read-only bundle budget check (Core Engine <= 1,024 bytes gzip)
npm run conformance        # CommonMark 0.31.2 spec suite (652 examples)
npm run build              # Library build → dist/ (ESM, CJS, .d.ts)
npm run build:site         # Showcase site + interactive demo → dist-site/
npm pack --dry-run         # Preview exact files included in the npm tarball
```

All commands must exit `0`. Confirm `npm pack --dry-run` includes only `package.json`, `README.md`, `LICENSE`, and `dist/` (per `"files"` in `package.json`) — never `tests/`, `demo/`, `dist-site/`, or `.scratch/`.

---

## 3. Update `CHANGELOG.md` & Bump Version *(Agent)*

TinyMarkdown follows [Semantic Versioning 2.0.0](https://semver.org/) and [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/).

1. **Update `CHANGELOG.md`**:
   - Move items from `## [Unreleased]` under a new dated release heading: `## [X.Y.Z] - YYYY-MM-DD` (grouped under `Added`, `Changed`, `Deprecated`, `Removed`, `Fixed`, `Security` as applicable).
   - Leave an empty `## [Unreleased]` section at the top.
   - Update the comparison links at the bottom of `CHANGELOG.md`.
   - Commit the changelog update:
     ```bash
     git add CHANGELOG.md
     git commit -m "docs(release): prepare changelog for vX.Y.Z"
     ```

2. **Bump `package.json` & create an annotated git tag**:
   - **Standard releases (`v1.0.1+`)**: use `npm version`, which updates `package.json` / `package-lock.json`, commits the bump, and creates an annotated `vX.Y.Z` tag:
     ```bash
     npm version patch -m "chore(release): v%s"   # bug fixes & security patches
     # or: npm version minor -m "chore(release): v%s"   # backward-compatible features/modules
     # or: npm version major -m "chore(release): v%s"   # breaking API or output changes
     ```
   - **Initial `v1.0.0` release** (`package.json` is already set to `"1.0.0"`): create the annotated tag directly on the release commit:
     ```bash
     git tag -a v1.0.0 -m "Release v1.0.0"
     ```

3. **Push commit and tag to GitHub**:
   ```bash
   git push --follow-tags
   ```

---

## 4. Publish to npm

`package.json` defines a `prepublishOnly` hook that automatically enforces:

```json
"prepublishOnly": "npm run typecheck && npm test && npm run size:check && npm run build"
```

### 4.1 Inspect the unpacked tarball *(Agent)*

Before handing off for publish, verify the real tarball contents:

```bash
npm pack
tar -tzf tinymarkdown-*.tgz
rm tinymarkdown-*.tgz
```

Verify that both entry points and their TypeScript declarations are present:
- `package/dist/index.js`, `package/dist/index.cjs`, `package/dist/index.d.ts`
- `package/dist/presets.js`, `package/dist/presets.cjs`, `package/dist/presets/index.d.ts`
- `package/README.md`, `package/LICENSE`, `package/package.json`

### 4.2 Final Check & Publish *(Maintainer / CEO)*

Pull `main` locally, do a final spot-check, and publish with npm 2FA:

```bash
git pull
npm whoami
npm publish --access public
```

Enter your 2FA one-time password when prompted (or pass `--otp=<code>`).

*(For CI/GitHub Actions Trusted Publishing with `permissions: id-token: write`, use `npm publish --provenance --access public`; do not pass `--provenance` when publishing from a local machine.)*

### 4.3 Post-publish smoke check *(Agent)*

Once published, install the package into a clean temporary directory and verify both ESM and CommonJS imports (root + `./presets`):

```bash
mkdir -p /tmp/tmd-smoke && cd /tmp/tmd-smoke
npm init -y
npm install tinymarkdown@latest
node --input-type=module -e "import { tinyMarkdown, bold } from 'tinymarkdown'; import { tinyMarkdownBasic } from 'tinymarkdown/presets'; console.log(tinyMarkdown(bold)('**ok**').html(), tinyMarkdownBasic('*ok*').html());"
node -e "const { tinyMarkdown, bold } = require('tinymarkdown'); const { tinyMarkdownBasic } = require('tinymarkdown/presets'); console.log(tinyMarkdown(bold)('**ok**').html(), tinyMarkdownBasic('*ok*').html());"
rm -rf /tmp/tmd-smoke
```

Confirm both commands print `<p><strong>ok</strong></p> <p><em>ok</em></p>` and spot-check `https://www.npmjs.com/package/tinymarkdown`.

---

## 5. Create the GitHub Release *(Agent)*

Create a GitHub Release for the pushed tag (`v1.0.0` / `vX.Y.Z`) using the matching `CHANGELOG.md` section as the release notes:

- **Via GitHub CLI (`gh`)**:
  ```bash
  gh release create v1.0.0 --title "v1.0.0" --notes "See CHANGELOG.md for full details."
  ```
  *(Or pass `--notes-file <path>` with the extracted `CHANGELOG.md` section.)*
- **Via GitHub Web UI** *(if `gh` auth is unavailable in VM)*: open **Releases → Draft a new release**, select the `vX.Y.Z` tag, paste the prepared changelog section, and click **Publish release**.

---

## 6. GitHub Pages Deployment *(Active — Automatic)*

Automatic GitHub Pages deployment is **active** via `.github/workflows/deploy-pages.yml` on `main`. Every push to `main` (or a manual **Actions → Deploy GitHub Pages → Run workflow** trigger) runs `npm ci`, builds `dist-site/` via `npm run build:site`, and publishes directly to `https://simoneast.github.io/TinyMarkdown/`.

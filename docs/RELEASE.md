# Release Workflow Guide

Repeatable checklist for cutting `v1.0.0` and all future releases of **TinyMarkdown** (`tinymarkdown`). Every command below is verified against `package.json`.

---

## 1. Sync Stats & Freshness Docs (When Code, Modules, or Presets Changed)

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

## 2. Pre-Release Verification Gates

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

## 3. Update `CHANGELOG.md` & Bump Version (SemVer)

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
   git push origin main --follow-tags
   ```

---

## 4. Publish to npm

`package.json` defines a `prepublishOnly` hook that automatically enforces:

```json
"prepublishOnly": "npm run typecheck && npm test && npm run size:check && npm run build"
```

### 4.1 Inspect the unpacked tarball

Before publishing, verify the real tarball contents:

```bash
npm pack
tar -tzf tinymarkdown-*.tgz
rm tinymarkdown-*.tgz
```

Verify that both entry points and their TypeScript declarations are present:
- `package/dist/index.js`, `package/dist/index.cjs`, `package/dist/index.d.ts`
- `package/dist/presets.js`, `package/dist/presets.cjs`, `package/dist/presets/index.d.ts`
- `package/README.md`, `package/LICENSE`, `package/package.json`

### 4.2 Publish (2FA & Provenance)

- **Local publish (with npm 2FA enabled)**:
  ```bash
  npm whoami
  npm publish --access public
  ```
  Enter your 2FA one-time password when prompted (or pass `--otp=<code>`).

- **GitHub Actions / Trusted Publishing (with npm provenance)**:
  ```bash
  npm publish --provenance --access public
  ```
  `--provenance` generates a signed SLSA provenance attestation and requires a supported CI environment (e.g. GitHub Actions with `permissions: id-token: write`). Do not pass `--provenance` when publishing from a local machine.

### 4.3 Post-publish smoke check

Install the newly published package into a clean temporary directory and verify both ESM and CommonJS imports (root + `./presets`):

```bash
mkdir -p /tmp/tmd-smoke && cd /tmp/tmd-smoke
npm init -y
npm install tinymarkdown@latest
node --input-type=module -e "import { tinyMarkdown, bold } from 'tinymarkdown'; import { tinyMarkdownBasic } from 'tinymarkdown/presets'; console.log(tinyMarkdown(bold)('**ok**').html(), tinyMarkdownBasic('*ok*').html());"
node -e "const { tinyMarkdown, bold } = require('tinymarkdown'); const { tinyMarkdownBasic } = require('tinymarkdown/presets'); console.log(tinyMarkdown(bold)('**ok**').html(), tinyMarkdownBasic('*ok*').html());"
rm -rf /tmp/tmd-smoke
```

Confirm both commands print `<p><strong>ok</strong></p> <p><em>ok</em></p>` and spot-check the package page at `https://www.npmjs.com/package/tinymarkdown`.

---

## 5. Create the GitHub Release

Create a GitHub Release for the pushed tag (`v1.0.0` / `vX.Y.Z`) using the matching `CHANGELOG.md` section as the release notes:

- **Via GitHub CLI (`gh`)**:
  ```bash
  gh release create v1.0.0 --title "v1.0.0" --notes "See CHANGELOG.md for full details."
  ```
  *(Or pass `--notes-file <path>` with the extracted `CHANGELOG.md` section.)*
- **Via GitHub Web UI**: open **Releases → Draft a new release**, select the `vX.Y.Z` tag, paste the changelog section, and click **Publish release**.

---

## 6. GitHub Pages Deployment

The showcase website and interactive demo (`npm run build:site` → `dist-site/`) use the saved GitHub Actions workflow template at [`docs/deploy-pages.yml`](deploy-pages.yml).

> **Template note:** `docs/deploy-pages.yml` is stored under `docs/` as a template and is **not active** until manually copied into `.github/workflows/deploy-pages.yml` (fine-grained PATs without `workflow` scope cannot push `.github/workflows/*`).

To enable automatic GitHub Pages deployments (one-time setup):
1. Copy `docs/deploy-pages.yml` to `.github/workflows/deploy-pages.yml` and push it to `main`.
2. In GitHub repository **Settings → Pages**, set **Build and deployment → Source** to **GitHub Actions**.
3. Every push to `main` (or a manual **Actions → Deploy GitHub Pages → Run workflow** trigger) will run `npm ci`, build `dist-site/` via `npm run build:site`, and publish to `https://simoneast.github.io/TinyMarkdown/`.

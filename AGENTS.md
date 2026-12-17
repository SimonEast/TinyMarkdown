# AGENTS.md

This repository contains the TinyMarkdown library, a lightweight and modular JavaScript library for parsing and rendering Markdown into HTML. The goal is to keep the core minimal while allowing users to import only the modules they need, ensuring efficient and tree-shakable code.

Read before you write. Other users or agents may be making changes in the project folder. Whenever you touch a file that you haven't looked at in the immediate step, always re-read the relevant portion. Never assume the file on disk matches what was in memory earlier.

## Ask questions to resolve ambiguity
- *Ask multiple clarifying questions* when anything is unclear or could be interpreted multiple ways. Don't make assumptions. But research and gather context/facts first.
- Use the `ask_user_question` tool (or similar) for all multiple-choice questions, it greatly reduces keystrokes
- Do NOT follow the text-based question format in the `grilling` skill, use `ask_user_question` (or similar) instead
- If your question necessitates an explanation or context greater than 1-2 sentences, output this *immediately prior* to triggering the question tool, so that I have enough info/context to answer. Explain clearly.
- Batch multiple questions together in a single call where possible, to reduce latency and round-trips, unless later questions depend on earlier answers
- Try to provide a recommended answer for each question, based on your understanding of the spec, the codebase, and best-practices, highlighting it as the first option
- Consider adding a "Explain the options in more detail" option. If I select it, it indicates I need more information to make a decision, so you should provide deeper explanation of the details, consequences and ramifications of each option and then present the question to me again.

It's OK to disagree. If you think I'm taking a suboptimal path that I might regret later, speak up. Flag it. Explain why.

Additional agent skills are located in the parent folder at `../.agents/skills` - refer to these when relevant.

## Repo structure
- `src/` — Core parser engine (`engine.ts`, `types.ts`, `utils.ts`, `index.ts`), modular plugins (`src/modules/*.ts` + `src/modules/tests/*.test.ts`), and presets (`src/presets/`).
- `demo/` — Interactive web demo, module registry, IR inspector, and headless UI tests (`demo/tests/ui.test.ts`).
- `scripts/` — Build/verification helpers (e.g. `verify-size.mjs`).
- `docs/agents/` — Repo-specific agent conventions (`issue-tracker.md`, `triage-labels.md`, `domain.md`).
- `.scratch/tinymarkdown/` — Local issue tracker (`issues/`), specs (`spec.md`), wayfinder maps, prototypes, and research docs.
- `.agents/overseer/` — Persistent Overseer state (`goals.md`, `state.md`, `friction.md`).

## Coding style
Read [coding-style.md](../.agents/coding-style.md) before writing any code.

### Module Syntax Documentation Rule (Mandatory)
Every module under `src/modules/*.ts` that implements Markdown syntax MUST include in its top-level exported plugin JSDoc:
- **Supported syntax**: A clear bulleted list of concrete syntax examples the module supports.
- **Not supported**: A clear bulleted list of notable syntax or edge cases the module intentionally does **not** support, explicitly pointing to the separate TinyMarkdown module that handles each case (when one exists, e.g., *"Nested/Rule-of-3 emphasis → use `emphasis`"* or *"Reference-style `[text][id]` links → use `referenceLinks`"*).

All `/verify-simon` verification passes MUST check that any new or modified syntax module follows this rule.

### README & Website Freshness Rule (Mandatory After Feature Changes)
Whenever a ticket adds, removes, or changes a Markdown module, preset, default option, or materially shifts bundle sizes, test coverage, or CommonMark parity:
1. **Update `README.md` promptly** alongside or immediately after the code change.
2. **Schedule/queue a Website (`index.html`) stats update** in `.agents/overseer/state.md` (the public website can lag slightly behind code/`README.md` and doesn't need to block every single ticket, but must always stay queued so it never drifts).
3. **Human-readable size formatting (Website, README, and docs)**:
   - Write **`bytes`** instead of **`B`** (e.g., `Core: 847 bytes gzipped`, not `Core: 847 B min+gzip`).
   - Format sizes in **`KB`** once they exceed **`1.5 KB`** (`> 1,536 bytes`, e.g., `1.88 KB`, `2.50 KB`); keep smaller sizes in `bytes` (e.g., `847 bytes`, `1,254 bytes`).
   - Do not include internal implementation notes (like `demo/build-stats.json` or `tests/conformance/baseline.json` sync mechanics) in public-facing website copy.
4. Keep module lists, 7-preset memberships, default options, CommonMark 0.31.2 parity numbers, and test coverage stats in sync via `npm run docs:stats`.

## Core philosophy: Extreme minimalism & Security First
- **Security is top priority**: Preventing XSS injections from untrusted Markdown into HTML is mandatory. Every code review, audit, and new module must verify URL protocol allowlists, HTML/attribute escaping, sentinel stash isolation, and injection edge cases. Always consult and update [docs/SECURITY.md](docs/SECURITY.md) during security audits and fixes so past vectors are mutated to hunt for novel bypasses.
- **Keep it light**: Do NOT overengineer. Avoid speculative abstractions, unnecessary defensive gymnastics, and verbose procedural loops.
- **Prefer clean functional primitives**: Use native array methods (`filter`, `map`, `flat`) over multi-line procedural code whenever it makes code shorter and clearer.
- **Cut fat ruthlessly**: If the IR or data structure can represent the output directly, don't invent complex runtime state machines to transform it.

## Git & Push Policy
- **Merging to `main`**: Agents are permitted to merge verified changes into `main` and push **only after** a fresh `/verify-simon` subagent returns `PASS`.
- **Review tiers**:
  - `Review: auto` → transition to `Status: resolved`, merge to `main`, and push.
  - `Review: batch` → merge to `main`, transition to `Status: ready-for-review`, and push.
  - `Review: gate` → push to `agent/<slug>` and pause dependent tickets until the CEO replies `"Approved"`, then transition to `Status: resolved`, merge to `main`, and push.
- **Never force-push `main`** without explicit, direct user authorization.
- **Never squash tickets onto `main`**: Keep each ticket committed separately on `main` (use standard `git merge` or per-ticket cherry-picks — never `git merge --squash` or `git reset --soft` to bundle multiple tickets into one commit), so git history preserves a clear per-ticket audit trail.
- **Always push before reporting done**: Cloud VM changes are invisible to the user until pushed.

## Writing tests
You MUST review [testing.md](../.agents/testing.md) when writing new tests.
- For UI components, verify real computed styles and user interaction flows using the headless browser suite (`npm run test:ui`). Never rely on class name checks alone (see [UI verification memory](../.agents/memory/failures/ui-verification.md)).
- **Complexity, recursion & coverage-timing guardrails** *(added post-`#53`/`#59`)*: Check new regexes for overlapping quantifiers (e.g., `(\s*\n)+`) that cause ReDoS, prefer iterative stacks over deep recursion for arbitrarily nested Markdown constructs (e.g., nested blockquotes/containers), and calibrate ReDoS/performance timing assertions with `>= 150ms` ceilings (or relative scaling ratios) verified under `npm run test:coverage` (V8 instrumentation slows tight `< 50ms` assertions).
- **Consumer TypeScript declaration check** *(added post-`#62`/`#64`)*: Whenever `package.json`, `vite.config.ts`, `tsconfig.json`, or `scripts/bundle-dts.ts` changes, run an isolated consumer `tsc --noEmit` check (both `bundler` and `node16` ESM/CJS resolution) against the built `dist/` declarations during `/verify-simon` so broken declaration rollups are caught pre-merge.

## Markdown Extensions Reference: MultiMarkdown (MultiMD)
When designing or implementing markdown extensions or plugins that stray outside standard CommonMark/GFM (e.g. headerless tables, table captions, footnotes, definition lists), use MultiMarkdown (MultiMD) syntax as the primary reference standard. Keeping syntax consistent with MultiMD maximizes compatibility and portability across markdown engines.

## Agent skills

### Issue tracker

Local markdown issue tracker. See `docs/agents/issue-tracker.md`.

### Triage labels

Canonical triage roles and ticket states. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout. See `docs/agents/domain.md`.

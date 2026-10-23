# Interactive Testing UI & Phase Inspector

Type: feature
Status: ready-for-review
Blocked by: 16, 17

## What to build

Create an interactive testing UI styled after the early prototype (`flat-ir-nesting-demo.html`) that allows live testing of TinyMarkdown without adding any code or size overhead to the core engine or library:
- Left pane: Input `<textarea>` with sample markdown presets.
- Right pane: Tabbed results viewer switching between:
  - Live Browser DOM Rendering
  - Raw Serialized HTML (with syntax highlighting and byte stats)
  - Phase-by-phase Intermediate Representation (IR) inspector (inspecting IR after Phase 1, after each block plugin, and final IR after Phase 5)
- Module Configurator: Dynamic checkboxes to enable/disable each of the 12 plugins (`headings`, `bold`, `italics`, `inlineCode`, `codeBlocks`, `blockquotes`, `lists`, `hr`, `links`, `images`, `brs`, `htmlWhitelist`, `indentedCodeBlocks`) and quick-select presets (Core Only, Basic Preset, Standard Preset, Full Suite).
- Non-Invasive Phase Inspector: A lightweight tap/inspector wrapper module that intercepts IR transitions between hooks during parsing, leaving `src/engine.ts` and production bundles 100% untouched.

## Acceptance criteria

- [x] Input `<textarea>` on the left with live real-time parsing as the user types.
- [x] Right pane with tabs:
  - "Rendered": Live DOM preview of rendered HTML.
  - "HTML": Syntax-formatted raw HTML source with byte/character counts.
  - "IR (Final)": Formatted IR tuple list with color-coded badges for opening tags, closing tags, and leaf blocks.
  - "IR Phases": Step-by-step inspector showing IR state transitions (Phase 1 Initial -> After Block Plugins -> Phase 5 Final).
- [x] Module toggles: Interactive controls to toggle any module on/off individually, plus preset buttons ("Core Only", "Basic", "Standard", "All").
- [x] Sample markdown dropdown/buttons to quickly test common patterns (Headings & Formatting, Nested Lists & Blockquotes, Fenced & Indented Code, Links & Images, Security/XSS).
- [x] Zero bloat: The core engine (`src/engine.ts`), library modules, and npm distribution are completely untouched.
- [x] Dev script: `npm run dev` starts Vite development server to instantly open and interact with the UI.

## Implementation Tasks

- [x] Task 1: Create non-invasive Phase Inspector utility (`demo/inspector.ts` or standalone helper) that captures IR snapshots across pipeline phases without touching `src/engine.ts`.
- [x] Task 2: Build `index.html` (interactive UI) using styling, CSS variables, and layout from `flat-ir-nesting-demo.html`.
- [x] Task 3: Implement module toggles, sample presets, tab switching, and real-time live updates.
- [x] Task 4: Add `"dev": "vite"` script to `package.json` for running the local playground server.
- [x] Task 5: Verify all acceptance criteria, check bundle sizes remain unchanged, and run test suite.

## Changes made

1. **`demo/inspector.ts`**:
   - Implemented `createInspectorParser` which non-invasively instruments active block and render hooks with tap listeners and captures Phase 1, Phase 2 per-plugin, Phase 2 complete, Phase 5 final, and Phase 6 HTML snapshots.
   - Core engine (`src/engine.ts`) remains 100% unmodified and free of test-specific hooks.
2. **`demo/app.ts`**:
   - Integrated all 12 modules, presets (`basicPreset`, `standardPreset`), sample documents, live event listeners, and formatted IR tuple visualizers.
3. **`index.html`**:
   - Reused design language, CSS variables, tag badges, card structures, and responsive 2-column layout from `flat-ir-nesting-demo.html`.
   - Built 4-tab result viewer: Live Rendered View, Raw HTML Source, Final IR, and Step-by-Step Phase Pipeline.
4. **`package.json`**:
   - Added `"dev": "vite"` script.
5. **`demo/tests/inspector.test.ts`**:
   - Added unit test verifying accurate phase snapshot progression without modifying parser output.

## Steps to verify

1. Start development server:
   ```bash
   npm run dev
   ```
2. Open the URL printed by Vite (typically `http://localhost:5173/`).
3. Happy path testing:
   - Type Markdown on the left; observe real-time updates on the right.
   - Switch between tabs ("Rendered", "HTML", "Final IR", "Phase Pipeline").
   - Click "Phase Pipeline" to verify step-by-step IR transformations across phases.
   - Toggle individual module pills (e.g. disable `bold` or enable `indentedCodeBlocks`); confirm output updates immediately.
   - Click preset buttons ("Core Only", "Basic Preset", "Standard Preset", "All Modules") to verify instant configuration changes.
   - Click sample buttons ("Standard Demo", "Nested Lists", "Code & Indent", "Security / XSS") to test key scenarios.
4. Production bundle verification:
   - Run `npm run build && npm run size` to verify that core engine (679 B min+gzip) and presets are completely unchanged.

## Code improvement opportunities

- Could add a "Copy HTML" button and "Download IR JSON" button in the testing UI.
- Dark mode toggle could be added using CSS color-scheme variables.

## Follow-up Fixes & Enhancements Applied

### Issues Identified & Resolved
1. **Added `brs` (Line breaks) to Standard Preset**:
   - `src/presets/index.ts`: Included `brs` in `standardPreset` and `tinyMarkdownStandard`.
   - `src/presets/tests/presets.test.ts`: Added unit test asserting trailing space line breaks in standard preset.
2. **Fixed JS Runtime Error in IR Rendering**:
   - In `demo/app.ts`, `irStatsEl` referenced an element ID not present in `index.html`, which threw a `TypeError` preventing `renderIRTuples` and `renderPipeline` from running.
   - Fixed by removing broken DOM references, unifying stats in `header-stats`, and adding defensive null checks across all DOM manipulations.
   - Enhanced the IR tab into an **IR Tree Graph** view with visual nesting guides (`├─`, `└─`, `•`), container depth indentation, and tuple index badges.
3. **Moved Config Controls into Sleek Top-Right Dropdowns**:
   - Removed the bulky horizontal `.controls-panel` to maximize vertical editing space.
   - Added **Samples** dropdown in header right for quick scenario switching.
   - Added **Enabled Modules** popover dropdown with quick preset buttons (`Core`, `Basic`, `Standard`, `All`), individual checkboxes with category tags, individual module gzip sizes, and dynamic total bundle size calculation.
   - Resolved dropdown dismiss behavior: Added explicit `✕` close button, "Done" button at bottom of popover, `Escape` key dismiss, and robust outside-click detection using `!dropdown.contains(target)` instead of aggressive `stopPropagation`.
4. **Dynamic Module Discovery & Build Stats Automation**:
   - `demo/modules-registry.ts`: Dynamically discovers all exported modules from `src/index.ts`, automatically adding new modules to the UI without manual code changes.
   - `scripts/verify-size.mjs`: Automatically measures individual module sizes and writes `demo/build-stats.json` on every build/size run, keeping UI size stats synchronized.

5. **Resolved Modules Dropdown Display Bug & Removed Redundant Buttons**:
   - **Root Cause**: `.modules-popover` specified `display: flex;` after `.dropdown-menu { display: none; }` with equal specificity (`(0, 1, 0)`). Consequently, `#menu-modules` was displayed with `display: flex;` unconditionally from page load, even when `.open` was not on parent `#dropdown-modules`.
   - **Resolution**: Scoped `display: flex;` strictly to `.dropdown.open > .dropdown-menu.modules-popover`. Default display inherits `display: none` from `.dropdown-menu`.
   - Removed redundant "Done" and `✕` close buttons per user specification; clicking the toggle button or clicking anywhere outside cleanly dismisses the dropdown.
6. **Dark Mode Badge Styling**:
   - Upgraded `.badge-pill` and `.mod-badge` (`.badge-block`, `.badge-inline`) in `[data-theme="dark"]` to use darker, translucent backgrounds (`rgba(...)`) with soft pastel text and rounded borders (`border-radius: 999px; border: 1px solid rgba(...)`), eliminating bright neon pastels in dark mode.
7. **Headless Browser Automated Verification Infrastructure**:
   - Configured `puppeteer-core` connected to macOS system Chrome (`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`) for zero-download, lightning-fast DOM and computed style verification (`npm run test:ui`).
   - Automated tests confirm computed styles toggle between `'none'` and `'flex'`, outside clicks dismiss, inside clicks stay open, and dark mode badge styles apply correctly.

### Root Cause Reflection (Dropdown Defect)
- **Why did the failure occur?** CSS cascade order: `.modules-popover { display: flex; }` was defined after `.dropdown-menu { display: none; }`, overriding it with equal specificity.
- **Why didn't earlier tests catch it?** Previous checks asserted JavaScript class toggling (`el.classList.contains('open')`), rather than querying the browser's computed style (`getComputedStyle(el).display`).
- **Preventive mechanism**: Automated headless testing via `puppeteer-core` (`npm run test:ui`) directly asserts real computed styles, click coordinates, and DOM visibility.

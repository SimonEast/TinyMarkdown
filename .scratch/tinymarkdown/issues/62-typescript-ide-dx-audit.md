# Ticket #62: TypeScript Types & IDE Developer Experience Audit

- **Status:** ready
- **Type:** research
- **Priority:** high
- **Review:** batch
- **Created:** 2026-12-16

## Executive Summary & Action Steps
Audit TinyMarkdown's public TypeScript API (`src/index.ts`, `src/types.ts`, `src/engine.ts`, `src/utils.ts`, `src/presets/index.ts`, `src/modules/*.ts`, and generated `dist/*.d.ts` declarations) from an external consumer's perspective to verify whether types are clearly specified for all key functions, options, plugins, presets, and return values, and whether JSDoc + `.d.ts` output delivers crisp IDE autocomplete, hover documentation, and strict type safety.

## Scope & Acceptance Criteria
1. **Public `.d.ts` & Export Surface Inspection**:
   - Inspect generated `dist/index.d.ts`, `dist/presets/index.d.ts`, `dist/types.d.ts`, and module declarations.
   - Check every exported function, parser factory (`tinyMarkdown`), preset parser (`tinyMarkdownBasic`, `tinyMarkdownGfmSafe`, etc.), plugin, option interface (`AutolinkOptions`, `HtmlWhitelistOptions`, etc.), and utility (`escapeHtml`, `escapeAttr`, `isSafeUrl`, etc.) for explicit, non-`any`, consumer-friendly parameter and return types.
2. **IDE Autocomplete, Hover Docs & Consumer Type-Checking**:
   - Check JSDoc completeness (`@param`, `@returns`, `@example`, `@security` warnings) for IntelliSense hover cards in VS Code / TypeScript Language Server.
   - Check for any leaky internal types, overly wide types (`any`, `unknown`, `Record<string, any>`), missing `readonly` / literal union types, or missing option type exports.
   - Check `package.json` `exports` / `types` resolution under modern TypeScript `moduleResolution: "bundler"` and `"node16"`/`"nodenext"` (both ESM `import` and CJS `require`).
3. **Durable Report & Actionable Follow-Ups**:
   - Record findings in this ticket (with **Executive Summary + Action Steps**, scored/categorized gap list, and concrete follow-up ticket recommendations for any real type or IDE DX gaps found).

## Completion checklist (do not skip)
- [ ] All public `.d.ts` files and exported APIs inspected
- [ ] `package.json` `exports` / `types` compatibility verified for `bundler` and `node16`
- [ ] Concrete findings and prioritized fix recommendations documented in `## Findings`

/**
 * Zero-dependency TypeScript declaration bundler for TinyMarkdown.
 *
 * Uses the installed TypeScript compiler API to emit `.d.ts` files in memory
 * and roll up each public entry point (`index`, `presets`) into self-contained
 * `.d.ts` and `.d.cts` files with:
 * - Zero extensionless relative imports
 * - Zero dead `.d.ts.map` files
 * - Zero leaked internal declarations (e.g. `dist/internal/`, `TABLES_ACTIVE`, `isEscaped`)
 * - Full preservation of JSDoc comments (`Supported syntax`, `Not supported`, `@security`, `@deprecated`, etc.)
 */

import ts from 'typescript';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

export interface BundleDtsOptions {
  /** Path to `tsconfig.json` */
  tsconfigPath: string;
  /** Output directory (e.g. `dist`) */
  outDir: string;
  /** Map of output base name (e.g. `index`, `presets`) to source `.ts` entry path */
  entries: Record<string, string>;
}

/**
 * Extracts the declared symbol name(s) of a top-level TypeScript declaration statement.
 */
function getStatementNames(stmt: ts.Statement): string[] {
  if (
    ts.isInterfaceDeclaration(stmt) ||
    ts.isTypeAliasDeclaration(stmt) ||
    ts.isFunctionDeclaration(stmt) ||
    ts.isClassDeclaration(stmt) ||
    ts.isEnumDeclaration(stmt)
  ) {
    return stmt.name ? [stmt.name.text] : [];
  }

  if (ts.isVariableStatement(stmt)) {
    const names: string[] = [];
    for (const decl of stmt.declarationList.declarations) {
      if (ts.isIdentifier(decl.name)) {
        names.push(decl.name.text);
      }
    }
    return names;
  }

  return [];
}

/**
 * Collects all identifier names referenced anywhere inside an AST node.
 */
function collectIdentifiers(node: ts.Node): Set<string> {
  const ids = new Set<string>();
  const visit = (n: ts.Node): void => {
    if (ts.isIdentifier(n)) {
      ids.add(n.text);
    }
    ts.forEachChild(n, visit);
  };
  visit(node);
  return ids;
}

/**
 * Extracts a declaration's source text together with its immediately preceding
 * JSDoc comment (skipping any detached file-level banner comments above it).
 */
function extractDeclarationWithJsDoc(sourceFile: ts.SourceFile, stmt: ts.Statement): string {
  const text = sourceFile.text;
  const commentRanges = ts.getLeadingCommentRanges(text, stmt.getFullStart());
  let start = stmt.getStart(sourceFile);

  if (commentRanges && commentRanges.length > 0) {
    // Only attach the immediately preceding JSDoc block (`/** ... */`)
    const last = commentRanges[commentRanges.length - 1];
    if (last.kind === ts.SyntaxKind.MultiLineCommentTrivia && text.slice(last.pos, last.pos + 3) === '/**') {
      start = last.pos;
    }
  }

  return text.slice(start, stmt.getEnd()).trim();
}

/**
 * Resolves a relative specifier from a `.d.ts` file against the in-memory emitted map.
 */
function resolveDtsImport(
  fromDtsPath: string,
  specifier: string,
  emitted: Map<string, string>
): string {
  const base = resolve(dirname(fromDtsPath), specifier.replace(/\.[cm]?js$/, ''));
  const candidates = [`${base}.d.ts`, resolve(base, 'index.d.ts')];
  for (const candidate of candidates) {
    if (emitted.has(candidate)) {
      return candidate;
    }
  }
  throw new Error(`[bundle-dts] Unable to resolve "${specifier}" from "${fromDtsPath}"`);
}

/**
 * Emits all project `.d.ts` files into an in-memory map using the TypeScript compiler API.
 */
function emitDeclarationsInMemory(tsconfigPath: string): Map<string, string> {
  const absConfigPath = resolve(tsconfigPath);
  const configFile = ts.readConfigFile(absConfigPath, ts.sys.readFile);
  if (configFile.error) {
    throw new Error(ts.flattenDiagnosticMessageText(configFile.error.messageText, '\n'));
  }

  const parsed = ts.parseJsonConfigFileContent(
    configFile.config,
    ts.sys,
    dirname(absConfigPath)
  );

  const compilerOptions: ts.CompilerOptions = {
    ...parsed.options,
    declaration: true,
    emitDeclarationOnly: true,
    declarationMap: false,
    noEmit: false,
    outDir: undefined,
  };

  const program = ts.createProgram(parsed.fileNames, compilerOptions);
  const emitted = new Map<string, string>();

  const emitResult = program.emit(
    undefined,
    (fileName, content) => {
      if (fileName.endsWith('.d.ts')) {
        emitted.set(resolve(fileName), content);
      }
    },
    undefined,
    true
  );

  const diagnostics = emitResult.diagnostics;
  if (diagnostics.length > 0) {
    const message = diagnostics
      .map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'))
      .join('\n');
    throw new Error(`[bundle-dts] TypeScript declaration emit failed:\n${message}`);
  }

  return emitted;
}

/**
 * Rolls up a single entry `.ts` file into a self-contained `.d.ts` string.
 */
function bundleEntry(entryTsPath: string, emitted: Map<string, string>): string {
  const entryDtsPath = resolve(entryTsPath).replace(/\.ts$/, '.d.ts');
  if (!emitted.has(entryDtsPath)) {
    throw new Error(`[bundle-dts] Missing emitted declaration for entry "${entryDtsPath}"`);
  }

  const parsedCache = new Map<string, ts.SourceFile>();
  const getSourceFile = (dtsPath: string): ts.SourceFile => {
    let sf = parsedCache.get(dtsPath);
    if (!sf) {
      const content = emitted.get(dtsPath);
      if (content === undefined) {
        throw new Error(`[bundle-dts] Missing declaration file "${dtsPath}"`);
      }
      sf = ts.createSourceFile(dtsPath, content, ts.ScriptTarget.ESNext, true);
      parsedCache.set(dtsPath, sf);
    }
    return sf;
  };

  const emittedKeys = new Set<string>();
  const sections: string[] = [];

  // Step 1: Recursively emit declarations (and their transitive relative-import dependencies)
  function collectFromFile(dtsPath: string, requestedNames: Set<string> | null): void {
    const sf = getSourceFile(dtsPath);

    // Map local declaration name -> AST statement for transitive dependency resolution
    const declByName = new Map<string, ts.Statement>();
    for (const stmt of sf.statements) {
      for (const name of getStatementNames(stmt)) {
        declByName.set(name, stmt);
      }
    }

    // Build map of imported identifier -> { targetPath, originalName }
    const importMap = new Map<string, { targetPath: string; originalName: string }>();
    for (const stmt of sf.statements) {
      if (
        ts.isImportDeclaration(stmt) &&
        ts.isStringLiteral(stmt.moduleSpecifier) &&
        stmt.moduleSpecifier.text.startsWith('.')
      ) {
        const targetPath = resolveDtsImport(dtsPath, stmt.moduleSpecifier.text, emitted);
        const bindings = stmt.importClause?.namedBindings;
        if (bindings && ts.isNamedImports(bindings)) {
          for (const spec of bindings.elements) {
            const localName = spec.name.text;
            const originalName = spec.propertyName ? spec.propertyName.text : localName;
            importMap.set(localName, { targetPath, originalName });
          }
        }
      }
    }

    // Compute transitive closure of local declarations needed when `requestedNames` is specified
    const neededLocalNames = new Set<string>();
    if (requestedNames !== null) {
      const queue = [...requestedNames].filter((name) => declByName.has(name));
      while (queue.length > 0) {
        const name = queue.shift()!;
        if (neededLocalNames.has(name)) continue;
        neededLocalNames.add(name);
        const stmt = declByName.get(name);
        if (!stmt) continue;
        for (const ref of collectIdentifiers(stmt)) {
          if (declByName.has(ref) && !neededLocalNames.has(ref)) {
            queue.push(ref);
          }
        }
      }
    } else {
      for (const name of declByName.keys()) {
        neededLocalNames.add(name);
      }
    }

    // Step 2: Emit any relative imports referenced by the selected local declarations
    const neededImportsByTarget = new Map<string, Set<string>>();
    for (const stmt of sf.statements) {
      const names = getStatementNames(stmt);
      if (names.length === 0 || !names.some((n) => neededLocalNames.has(n))) continue;
      for (const ref of collectIdentifiers(stmt)) {
        const imp = importMap.get(ref);
        if (imp) {
          let set = neededImportsByTarget.get(imp.targetPath);
          if (!set) {
            set = new Set<string>();
            neededImportsByTarget.set(imp.targetPath, set);
          }
          set.add(imp.originalName);
        }
      }
    }
    for (const [targetPath, targetNames] of neededImportsByTarget) {
      collectFromFile(targetPath, targetNames);
    }

    // Step 3: Walk statements in original source order (re-exports and local declarations)
    for (const stmt of sf.statements) {
      if (ts.isImportDeclaration(stmt)) continue;

      if (
        ts.isExportDeclaration(stmt) &&
        stmt.moduleSpecifier &&
        ts.isStringLiteral(stmt.moduleSpecifier) &&
        stmt.moduleSpecifier.text.startsWith('.')
      ) {
        const targetPath = resolveDtsImport(dtsPath, stmt.moduleSpecifier.text, emitted);
        if (stmt.exportClause && ts.isNamedExports(stmt.exportClause)) {
          const subNames = new Set<string>();
          for (const spec of stmt.exportClause.elements) {
            const exportedName = spec.name.text;
            const originalName = spec.propertyName ? spec.propertyName.text : exportedName;
            if (requestedNames === null || requestedNames.has(exportedName)) {
              subNames.add(originalName);
            }
          }
          if (subNames.size > 0) {
            collectFromFile(targetPath, subNames);
          }
        } else {
          collectFromFile(targetPath, null);
        }
        continue;
      }

      const names = getStatementNames(stmt);
      if (names.length === 0) continue;
      if (!names.some((n) => neededLocalNames.has(n))) continue;

      const key = `${dtsPath}::${names.join(',')}`;
      if (emittedKeys.has(key)) continue;
      emittedKeys.add(key);

      sections.push(extractDeclarationWithJsDoc(sf, stmt));
    }
  }

  collectFromFile(entryDtsPath, null);

  const output = sections.join('\n\n') + '\n';

  // Post-bundle guardrails: no relative imports/re-exports or dangling declaration maps
  if (/^\s*(?:import|export)\b[^\n]*\bfrom\s+['"]\./m.test(output)) {
    throw new Error(`[bundle-dts] Bundled output for "${entryTsPath}" still contains a relative import/export`);
  }
  if (output.includes('sourceMappingURL=')) {
    throw new Error(`[bundle-dts] Bundled output for "${entryTsPath}" contains a sourceMappingURL comment`);
  }

  return output;
}

/**
 * Generates rolled-up `.d.ts` and `.d.cts` declaration files for all configured entries.
 */
export function generateBundledDeclarations(options: BundleDtsOptions): void {
  const emitted = emitDeclarationsInMemory(options.tsconfigPath);
  const absOutDir = resolve(options.outDir);
  mkdirSync(absOutDir, { recursive: true });

  for (const [entryName, entryTsPath] of Object.entries(options.entries)) {
    const content = bundleEntry(entryTsPath, emitted);
    writeFileSync(resolve(absOutDir, `${entryName}.d.ts`), content, 'utf8');
    writeFileSync(resolve(absOutDir, `${entryName}.d.cts`), content, 'utf8');
  }
}

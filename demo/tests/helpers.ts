import fs from 'node:fs';
import path from 'node:path';

const SRC_MODULES_DIR = path.resolve(import.meta.dirname, '../../src/modules');

/**
 * Returns the sorted list of module IDs derived directly from `.ts` files in `src/modules/`
 * (excluding `.d.ts` files and subdirectories such as `tests/`).
 *
 * Example:
 * getExpectedModuleIds() → ['autolink', 'blockquotes', 'bold', ...]
 *
 * @returns {string[]} Sorted array of module IDs matching `src/modules/*.ts`
 */
export function getExpectedModuleIds(): string[] {
  return fs
    .readdirSync(SRC_MODULES_DIR, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts'))
    .map((entry) => entry.name.slice(0, -3))
    .sort();
}

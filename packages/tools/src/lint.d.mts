import type { LintFinding, LintPack, LintSkipped } from "./lint.browser.mjs";
export * from "./lint.browser.mjs";

/** Lints files and folders; a folder is searched for .html, .htm, .jsx, .tsx, .js and .mjs. Reads its own data, so nothing is set first. */
export declare function lintFiles(paths: string[], options?: { packs?: LintPack[] }): { files: string[]; findings: LintFinding[]; skipped: LintSkipped };

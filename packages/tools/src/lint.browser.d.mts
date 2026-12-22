export type LintRule = "undefined-class" | "same-property" | "variant-attribute" | "step-by-job" | "on-solid" | "on-state" | "defaults";
export type LintPack = "roles" | "recipes";

export interface LintFinding {
  file: string;
  line: number;
  rule: LintRule;
  message: string;
  /** true for a [defaults] note, which never fails. */
  note: boolean;
}

/** What the lint couldn't read in JSX, counted. */
export interface LintSkipped {
  /** Class expressions it can't read. */
  unread: number;
  /** Classes a template fills in. */
  patterns: number;
  /** Components, whose attributes it can't see. */
  components: number;
  /** Variants on a component or an element with spread props. */
  unseen: number;
}

export interface LintOptions {
  /** Names the text in the findings; its extension says how to read it. Default: "page.html". */
  file?: string;
  /** How to read the text, whatever the file's name. */
  kind?: "html" | "jsx";
  /** Packs the app links in another file. */
  packs?: LintPack[];
}

/** A whole page, for pageLint. */
export interface LintPage {
  file: string;
  text: string;
}

/** Nowind's data: three manifests of nowind-ui/manifests, parsed, and the text of nowind.min.css and nowind.roles.min.css. */
export interface LintData {
  /** classes.manifest.json */
  classes: unknown;
  /** nowind.manifest.json */
  manifest: unknown;
  /** nowind.recipes.manifest.json */
  recipes: unknown;
  /** nowind.min.css */
  css: string;
  /** nowind.roles.min.css. Without it, a variant of a roles class (md:p-surface) is reported as undefined. */
  roles?: string;
}

/** The file extensions the lint reads, and how: { ".html": "html", ".tsx": "jsx", … }. */
export declare const KINDS: Record<string, "html" | "jsx">;
/** The packs a page or an app may link. */
export declare const PACKS: LintPack[];
/** Fetches the lint's data from the URL of a nowind-ui dist folder, such as https://cdn.jsdelivr.net/npm/nowind-ui@<version>/dist/. */
export declare function fetchLintData(base: string | URL): Promise<void>;
/** Hands the lint its data, or a function that returns it, called on the first lint. */
export declare function setLintData(data: LintData | (() => LintData)): void;
/** Lints one file's text: the class, paint and behaviour rules, as nowind-lint runs them. */
export declare function lint(text: string, options?: LintOptions): { findings: LintFinding[]; skipped: LintSkipped };
/** Lints whole pages, as nowind-lint --page does: the rules above, and the size, geometry and defaults audits. */
export declare function pageLint(pages: LintPage[]): { problems: string[]; notes: string[] };

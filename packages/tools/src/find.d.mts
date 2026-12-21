// Types for nowind-ui/find, by hand: update them with any change to what find returns.

/** Nowind's data: four manifests of nowind-ui/manifests, parsed, and the text of nowind.all.min.css. */
export interface FindData {
  /** classes.manifest.json */
  classes: unknown;
  /** nowind.manifest.json */
  manifest: unknown;
  /** nowind.recipes.manifest.json */
  recipes: unknown;
  /** tokens.registry.json */
  tokens: unknown;
  /** nowind.all.min.css, which says which variants each class takes. */
  css: string;
}

interface Styled {
  name: string;
  /** The variants the class takes, such as "hover:" and "md:". */
  variants: string[];
  /** The variant the query named, and whether Nowind ships the class under it. */
  variant?: string;
  ships?: boolean;
}

/** One thing a name is. A record also holds the other fields of its manifest. */
export type Found =
  | (Styled & { is: "recipe"; recipe: string; use: string })
  | (Styled & { is: "class"; category: string; pack: string; declares: string; page: string })
  | { is: "token"; name: string; kind: "input" | "public"; purpose: string; derivation: string; reads: string[]; value: string; dark?: string; avoid?: string; instead?: string }
  | { is: "removed"; name: string; removedIn: string; use: string }
  | { is: "omitted"; name: string; use: string[]; why: string };

export interface FindResult {
  query: string;
  /** What the name is; empty when it is no name. */
  exact: Found[];
  /** Other names: the exact name's family, or every name that holds the text. */
  matches: { recipes: string[]; classes: string[]; tokens: string[] };
}

/** Looks one name or piece of a name up. */
export declare function find(query: string, data: FindData): FindResult;

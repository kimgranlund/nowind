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

/** A token's value: text, a number (a weight), or a list (a font's faces, an easing's four numbers, a shadow's layers as JSON). */
export type TokenValue = string | number | (string | number)[];

interface Styled {
  name: string;
  /** The variants the class takes, such as "hover:" and "md:". */
  variants: string[];
  /** The variant the query named, and whether Nowind ships the class under it. */
  variant?: string;
  ships?: boolean;
}

/**
 * One thing a name is. A record also holds the other fields of its manifest, which are not promised: rely on these. A name
 * can be two things: a class Nowind has under a variant it leaves out (dark:bg-neutral-1) is that class and "omitted".
 */
export type Found =
  | (Styled & { is: "recipe"; pack: "recipes"; recipe: string; use: string })
  | (Styled & { is: "class"; category: string; role: boolean; pack: string; declares: string; note?: string; page: string })
  | { is: "token"; name: string; kind: "input" | "public"; purpose: string | null; derivation: string; reads: string[]; value: TokenValue; dark?: TokenValue; avoid?: string; instead?: string }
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

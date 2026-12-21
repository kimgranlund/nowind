/** Cuts a Nowind stylesheet to the classes the texts use, as nowind-purge does. keep holds class or token patterns ("tier-*", "--brand-*"); tokens also drops every custom property no kept rule reads. patterns counts the patterns kept: yours and those your templates make. */
export declare function purgeContent(css: string, texts: Iterable<string>, keep?: string[], tokens?: boolean): { css: string; patterns: number };
/** The purge with the class names already found. */
export declare function purge(css: string, candidates: Set<string>, keep?: string[], tokens?: { names: Set<string>; patterns: Iterable<string> } | null): string;
/** Drops every custom property no rule reads, nor named holds, nor keep matches. */
export declare function pruneTokens(css: string, named?: Set<string>, keep?: string[]): string;
/** Every class a stylesheet names. */
export declare function stylesheetClasses(css: string): Set<string>;
/** Every class name a text may hold, added to into. */
export declare function contentCandidates(text: string, into?: Set<string>): Set<string>;
/** The patterns of the class names a text's templates fill in (fg-*-12), added to into. */
export declare function contentPatterns(text: string, into?: Set<string>): Set<string>;
/** The custom properties a text names, whole and as patterns. */
export declare function contentTokens(text: string, names?: Set<string>, patterns?: Set<string>): { names: Set<string>; patterns: Set<string> };

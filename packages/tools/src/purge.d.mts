export * from "./purge.browser.mjs";

/** The files under a path the purge reads as content, added to out: a folder is searched, a file is taken as named. */
export declare function files(path: string, out?: string[]): string[];

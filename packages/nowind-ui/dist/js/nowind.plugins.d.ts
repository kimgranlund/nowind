export interface NowindPurgeOptions {
  /** Files, folders or globs, from root, that hold your classes. Default: index.html and src/**\/*.{html,js,jsx,ts,tsx,vue,svelte,astro,md,mdx}. */
  content?: string | string[];
  /** Class or token patterns to keep (a * matches any run), as the purge's --keep: "tier-*", "--brand-*". */
  keep?: string | string[];
  /** Also drop every theme token no kept rule reads, as the purge's --tokens. Only in a sheet holding the theme and the rules (the core, all.css, classless.css); Vite keeps every token another CSS asset in the build reads, PostCSS prunes each root alone. */
  tokens?: boolean;
  /** true runs it in development too, false never; by default it runs in production builds only. */
  force?: boolean;
  /** The folder content is read from. Default: Vite's root, or the working folder for PostCSS. */
  root?: string;
}

export interface NowindVitePlugin {
  name: "nowind-purge";
  configResolved(config: { root?: string; command?: string; mode?: string }): void;
  buildStart(): void;
  transform(code: string, id: string): { code: string; map: null } | null;
  generateBundle(options: unknown, bundle: Record<string, { type: string; fileName: string; source?: string | Uint8Array }>): void;
}

export interface NowindPostcssPlugin {
  postcssPlugin: "nowind-purge";
  Once(root: unknown, helpers: { result: unknown; postcss: unknown }): void;
}

/** The Vite plugin: plugins: [nowindVite()] in vite.config.js. */
export declare function nowindVite(options?: NowindPurgeOptions): NowindVitePlugin;

/** The PostCSS plugin: plugins: [nowindPostcss()] in postcss.config.js. */
export declare function nowindPostcss(options?: NowindPurgeOptions): NowindPostcssPlugin;
export declare namespace nowindPostcss {
  const postcss: true;
}

/** The default content globs. */
export declare const DEFAULT_CONTENT: string[];
/** Whether a stylesheet's text opens with Nowind's layer order. */
export declare function isNowind(css: string): boolean;
/** Whether a file is a stylesheet from the nowind-ui package. */
export declare function fromNowind(file: string): boolean;
/** The content files, in order: globs matched under root, folders searched as the purge command searches them, files as named. */
export declare function contentFiles(root: string, content?: string | string[]): string[];

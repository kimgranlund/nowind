export interface Catalog {
  catalogId: string;
  components: Record<string, object>;
  contracts: Record<string, object | string>;
  $defs: Record<string, object>;
  [key: string]: unknown;
}

export interface Library {
  catalog: Catalog;
  contracts: Record<string, object>;
}

export interface Action {
  surfaceId: string;
  componentId: string;
  name: string;
  context: Record<string, unknown>;
}

export type Path = { path: string };

export interface Component {
  id: string;
  component: string;
  action?: { name: string; context?: Record<string, unknown | Path> };
  [prop: string]: unknown;
}

export type Message =
  | { createSurface: { surfaceId: string; catalogId?: string } }
  | { updateComponents: { surfaceId: string; components: Component[] } }
  | { updateDataModel: { surfaceId: string; path: string; value: unknown } }
  | { deleteSurface: { surfaceId: string } };

export interface SurfaceOptions {
  onAction?: (action: Action) => void;
  onError?: (errors: string[]) => void;
  onData?: (data: Record<string, unknown>) => void;
  /** Inline SVG for the font icons, for pages where the icon font can't load: the icons export of
   * @nowind-ui/components/dist/icons/index.js, or (name, weight) => SVG markup. */
  icons?: IconLookup | null;
}

export type IconLookup = Record<string, string> | ((name: string, weight: string) => string | undefined);

export class Surface {
  constructor(el: HTMLElement, library: Library, options?: SurfaceOptions);
  readonly el: HTMLElement;
  id: string | null;
  data: Record<string, unknown>;
  apply(message: Message): void;
  resolve<T = unknown>(value: T | Path): unknown;
  draw(): void;
}

export function loadCatalog(url?: string | URL): Promise<Library>;
export function controls(el: HTMLElement): void;
export function inlineIcons(html: string, lookup: IconLookup): string;
/** False when a key of the path names an object's prototype (__proto__, constructor, prototype): getAt reads nothing there and setAt writes nothing. */
export function safePath(path: string): boolean;
export function getAt(data: unknown, path: string): unknown;
/** "/" alone is the root: getAt reads the whole model there, and setAt replaces it, only with a value rootValue accepts. */
export function setAt(data: Record<string, unknown>, path: string, value: unknown): void;
/** True for an object the data model's root can become: no key empty or a prototype's name. */
export function rootValue(value: unknown): boolean;
export function cellValue(text: string): number | string;
export function compareCells(a: string, b: string): number;

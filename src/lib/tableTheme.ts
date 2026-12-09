/**
 * The table felt colour, a per-browser preference. It is applied as `data-table` on <html>,
 * which globals.css maps to the felt colour variables. Storage access is wrapped in try/catch:
 * it can be unavailable (private mode, blocked site data).
 */

export const TABLE_THEMES = [
  { id: "green", label: "Green felt" },
  { id: "blue", label: "Blue felt" },
  { id: "red", label: "Red felt" },
  { id: "purple", label: "Purple felt" },
  { id: "charcoal", label: "Charcoal felt" },
  { id: "tan", label: "Tan felt" },
] as const;

export type TableTheme = (typeof TABLE_THEMES)[number]["id"];

export const DEFAULT_TABLE_THEME: TableTheme = "green";
export const TABLE_THEME_KEY = "kingsol:table";
const THEME_EVENT = "kingsol:table-change";

function isTheme(v: unknown): v is TableTheme {
  return TABLE_THEMES.some((t) => t.id === v);
}

export function readTableTheme(): TableTheme {
  try {
    const v = localStorage.getItem(TABLE_THEME_KEY);
    return isTheme(v) ? v : DEFAULT_TABLE_THEME;
  } catch {
    return DEFAULT_TABLE_THEME;
  }
}

function apply(theme: TableTheme) {
  document.documentElement.dataset.table = theme;
}

export function writeTableTheme(theme: TableTheme) {
  try {
    localStorage.setItem(TABLE_THEME_KEY, theme);
  } catch {
    // storage unavailable: the choice still applies for this page view
  }
  apply(theme);
  window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: theme }));
}

/** Subscribe to theme changes from this tab and other tabs; other tabs' changes are applied here too. */
export function onTableThemeChange(cb: () => void): () => void {
  const remote = (e: StorageEvent) => {
    if (e.key !== TABLE_THEME_KEY) return;
    apply(readTableTheme());
    cb();
  };
  window.addEventListener(THEME_EVENT, cb);
  window.addEventListener("storage", remote);
  return () => {
    window.removeEventListener(THEME_EVENT, cb);
    window.removeEventListener("storage", remote);
  };
}

/**
 * Inline script for <head>: sets the saved theme before first paint, so the felt never flashes
 * green on load. Kept dependency-free since it runs before any bundle.
 */
export const TABLE_THEME_BOOT_SCRIPT = `try{var t=localStorage.getItem(${JSON.stringify(TABLE_THEME_KEY)});if(${JSON.stringify(
  TABLE_THEMES.map((t) => t.id),
)}.indexOf(t)>=0)document.documentElement.dataset.table=t}catch(e){}`;

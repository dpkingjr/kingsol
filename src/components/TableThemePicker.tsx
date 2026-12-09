"use client";

import { useSyncExternalStore } from "react";
import {
  DEFAULT_TABLE_THEME,
  TABLE_THEMES,
  onTableThemeChange,
  readTableTheme,
  writeTableTheme,
  type TableTheme,
} from "@/lib/tableTheme";

/** Picks the table felt colour, saved in this browser. */
export function TableThemePicker() {
  const theme = useSyncExternalStore(onTableThemeChange, readTableTheme, () => DEFAULT_TABLE_THEME);
  return (
    <select
      aria-label="Table background"
      title="Table background"
      value={theme}
      onChange={(e) => writeTableTheme(e.target.value as TableTheme)}
    >
      {TABLE_THEMES.map((t) => (
        <option key={t.id} value={t.id}>
          {t.label}
        </option>
      ))}
    </select>
  );
}

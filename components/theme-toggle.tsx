"use client";

import { useEffect, useState } from "react";
import { Auto, LightMode, Moon } from "@tirbeo/design-tokens";
import {
  applyTheme,
  onSystemThemeChange,
  readTheme,
  type ThemeId,
} from "@/lib/theme";

const ORDER: ThemeId[] = ["system", "light", "dark"];
/* One fixed box for all three states — the symbols differ in aspect ratio, so
   sizing them through the text line made Auto look small and Light huge. */
const ICON = { system: Auto, light: LightMode, dark: Moon };
const LABEL = { system: "Auto", dark: "Dark", light: "Light" };

/** The fleet's theme control — same icons, order and hit area as accounts. */
export function ThemeToggle() {
  const [theme, setTheme] = useState<ThemeId>("system");

  useEffect(() => {
    const current = readTheme();
    setTheme(current);
    applyTheme(current);
    return onSystemThemeChange(() => {
      if (readTheme() === "system") applyTheme("system");
    });
  }, []);

  function cycle() {
    const next = ORDER[(ORDER.indexOf(theme) + 1) % ORDER.length];
    setTheme(next);
    applyTheme(next);
  }

  const Icon = ICON[theme];

  return (
    <button
      type="button"
      onClick={cycle}
      aria-label={`Theme: ${LABEL[theme]}. Click to change.`}
      title={`Theme: ${LABEL[theme]}`}
      className="icon-btn"
    >
      <Icon className="size-[19px]" />
    </button>
  );
}

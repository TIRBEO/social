"use client";

export type ThemeId = "system" | "dark" | "light";
export type ResolvedTheme = "dark" | "light";

export const THEME_KEY = "tirbeo:theme";

const THEME_IDS: ThemeId[] = ["system", "dark", "light"];

export function isThemeId(v: unknown): v is ThemeId {
  return typeof v === "string" && (THEME_IDS as string[]).includes(v);
}

export function readTheme(): ThemeId {
  if (typeof window === "undefined") return "system";
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    return isThemeId(saved) ? saved : "system";
  } catch {
    return "system";
  }
}

export function resolveTheme(id: ThemeId): ResolvedTheme {
  if (id !== "system") return id;
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function applyTheme(id: ThemeId) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const concrete = resolveTheme(id);
  root.setAttribute("data-theme", concrete);
  root.style.colorScheme = concrete;
  try {
    window.localStorage.setItem(THEME_KEY, id);
  } catch {
    /* private mode — palette still applies for this session */
  }
}

export function onSystemThemeChange(onChange: () => void) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }
  const mq = window.matchMedia("(prefers-color-scheme: light)");
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/** Inlined in <head> so the palette is correct on the very first paint.
 *  Verbatim THEME_BOOT from docs/design/apple-tokens.css — the key
 *  "tirbeo:theme" is shared across every Tirbeo app. */
export const THEME_BOOT = `(function(){try{var k="tirbeo:theme";var v=localStorage.getItem(k);var t=(v==="dark"||v==="light"||v==="system")?v:"system";var a=t==="dark"||(t==="system"&&window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches)?"dark":"light";document.documentElement.setAttribute("data-theme",a);document.documentElement.style.colorScheme=a;}catch(e){}})();`;

/* Language boot: set <html lang> before first paint so Nepali users never see
   an English flash. Mirrors the theme-boot discipline above. */
export const LANG_BOOT = `(function(){try{var v=localStorage.getItem("tirbeo.social.lang");document.documentElement.lang=v==="ne"?"ne":"en";}catch(e){}})();`;

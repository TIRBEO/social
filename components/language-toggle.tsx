"use client";

import { useT, type Lang } from "@/lib/i18n";

/* Compact EN/ने switch — sits beside the theme control in the rail footer and
   in settings. Two options don't need a menu: one button, two states. */
export function LanguageToggle() {
  const { lang, setLang } = useT();
  const next: Lang = lang === "en" ? "ne" : "en";
  return (
    <button
      type="button"
      className="icon-btn lang-toggle"
      aria-label={next === "ne" ? "Switch to Nepali" : "Switch to English"}
      onClick={() => setLang(next)}
    >
      {lang === "en" ? "EN" : "ने"}
    </button>
  );
}

"use client";

/* ═══ i18n — English + Nepali ═══
   Dictionary lookup only; post bodies and admin internals stay untranslated
   (per plan). The choice lives in localStorage like the theme, so it survives
   reloads and applies on next paint. */

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

const en: Record<string, string> = {
  "nav.home": "Home",
  "nav.explore": "Explore",
  "nav.trending": "Trending",
  "nav.reels": "Reels",
  "nav.following": "Following",
  "nav.communities": "Communities",
  "nav.chats": "Chats",
  "nav.anonAsk": "Anonymous Ask",
  "nav.notifications": "Notifications",
  "composer.post": "Post",
  "composer.placeholder": "What's happening?",
  "composer.audience": "Audience",
  "composer.audienceHint": "Who can see this post",
  "composer.public": "Public",
  "composer.followersOnly": "Followers only",
  "rail.suggested": "Who to follow",
  "rail.whoToFollow": "Who to follow",
  "follow.follow": "Follow",
  "follow.unfollow": "Unfollow",
  "common.back": "Back",
  "common.close": "Close",
  "post.options": "More options",
  "post.edit": "Edit",
  "post.delete": "Delete",
  "post.like": "Like",
  "post.unlike": "Unlike",
  "post.reply": "Reply",
  "post.repost": "Repost",
  "post.undoRepost": "Undo repost",
  "post.quoteRepost": "Quote repost",
  "post.bookmark": "Bookmark",
  "post.saved": "Saved",
  "post.share": "Share",
  "post.linkCopied": "Link copied",
  "quote.placeholder": "Add a comment…",
  "mod.report": "Report",
  "mod.muteAuthor": "Mute author",
  "mod.unmuteAuthor": "Unmute author",
  "mod.blockAuthor": "Block author",
  "mod.unblockAuthor": "Unblock author",
  "report.filed": "Report filed",
  "report.titlePost": "Report post",
  "report.titleComment": "Report reply",
  "report.titleAccount": "Report account",
  "report.thanks": "Thanks — our moderators will review this.",
  "report.close": "Close",
  "report.reasonLabel": "Reason",
  "report.reasonAria": "Report reason",
  "report.detailsLabel": "Details (optional)",
  "report.detailsPlaceholder": "Tell us anything that helps.",
  "report.detailsAria": "Report details",
  "report.fileError": "Could not file that report. Please try again.",
  "report.cancel": "Cancel",
  "report.submit": "Submit report",
  "report.filing": "Filing…",
  "report.reason.spam": "Spam",
  "report.reason.harassment": "Harassment",
  "report.reason.hate_speech": "Hate speech",
  "report.reason.impersonation": "Impersonation",
  "report.reason.scam_fraud": "Scam or fraud",
  "report.reason.threats": "Threats",
  "report.reason.inappropriate": "Inappropriate content",
  "report.reason.other": "Other",
  "onb.welcomeAria": "Welcome to Tirbeo",
  "onb.title": "Welcome, {name}",
  "onb.skipSetupAria": "Skip setup",
  "onb.bioLabel": "Bio",
  "onb.bioPlaceholder": "Tell people a little about yourself",
  "onb.cityLabel": "City",
  "onb.cityPlaceholder": "Kathmandu",
  "onb.interestsLabel": "Interests",
  "onb.skip": "Skip for now",
  "onb.save": "Save profile",
  "onb.intoLine": "Into {list}",
  "onb.interest.photography": "Photography",
  "onb.interest.tech": "Tech",
  "onb.interest.music": "Music",
  "onb.interest.food": "Food",
  "onb.interest.travel": "Travel",
  "onb.interest.sports": "Sports",
  "onb.interest.art": "Art",
  "onb.interest.books": "Books",
  "reply.placeholder": "Post your reply",
  "reply.send": "Reply",
  "reply.sending": "Sending…",
  "reply.reply": "Reply",
  "reply.editAria": "Edit reply",
  "reply.deleteAria": "Delete reply",
  "reply.deletedRow": "This reply was deleted.",
  "reply.edited": "edited",
  "reply.deletedShort": "Deleted reply",
  "reply.unlikeAria": "Unlike reply",
  "reply.likeAria": "Like reply",
  "reply.inlinePlaceholder": "Write a reply",
  "reply.saving": "Saving…",
  "reply.save": "Save",
};
const ne: Record<string, string> = {
  "nav.home": "होम",
  "nav.explore": "खोज्नुहोस्",
  "nav.trending": "ट्रेंडिंग",
  "nav.reels": "रिल्स",
  "nav.following": "फलो गरिएका",
  "nav.communities": "समुदायहरू",
  "nav.chats": "चैटहरू",
  "nav.anonAsk": "गुम्नु नामको सोध्नुहोस्",
  "nav.notifications": "सूचनाहरू",
  "composer.post": "पोस्ट गर्नुहोस्",
  "composer.placeholder": "के छ ?",
  "composer.audience": "दृष्टिकोण",
  "composer.audienceHint": "कसले यो पोस्ट हेर्न सक्छ",
  "composer.public": "सार्वजनिक",
  "composer.followersOnly": "फलो गर्ने मात्र",
  "rail.suggested": "कसाई फलो गर्ने",
  "rail.whoToFollow": "कसाई फलो गर्ने",
  "follow.follow": "फलो गर्नुहोस्",
  "follow.unfollow": "फलो गर्न छोड्नुहोस्",
  "common.back": "वापस जानुहोस्",
};

export type Lang = "en" | "ne";

const DICTS: Record<Lang, Record<string, string>> = { en, ne };
const LANG_KEY = "tirbeo.social.lang";

export function readStoredLang(): Lang {
  try {
    return localStorage.getItem(LANG_KEY) === "ne" ? "ne" : "en";
  } catch {
    return "en";
  }
}

type TFunc = (key: string) => string;

const I18nContext = createContext<{ lang: Lang; t: TFunc; setLang: (l: Lang) => void }>({
  lang: "en",
  t: (k) => String(k),
  setLang: () => undefined,
});

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  useEffect(() => {
    setLangState(readStoredLang());
  }, []);
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(LANG_KEY, l);
    } catch {
      /* private mode — choice lasts for this paint only */
    }
    document.documentElement.lang = l;
  }, []);
  const t = useCallback<TFunc>((k) => DICTS[lang][k] ?? DICTS.en[k] ?? String(k), [lang]);
  const value = useMemo(() => ({ lang, t, setLang }), [lang, t, setLang]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useT() {
  return useContext(I18nContext);
}

"use client";

import { useEffect, useState } from "react";
import { X } from "@phosphor-icons/react";
import { getDataSource } from "@/lib/data";
import { useSession } from "@/components/session-provider";
import { Avatar } from "@/components/avatar";
import { useT } from "@/lib/i18n";

/* First-run sheet — one screen after registration: bio, city, and a couple
   of interest chips that seed the bio line. Writes go through updateProfile
   (the store), not a localStorage dead-end. Skippable, shown once per account
   via a profile-edit sentinel in the local store. */

const INTEREST_IDS = ["photography", "tech", "music", "food", "travel", "sports", "art", "books"] as const;

export function OnboardingSheet() {
  const { t } = useT();
  const { user } = useSession();
  const [open, setOpen] = useState(false);
  const [bio, setBio] = useState("");
  const [city, setCity] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    void (async () => {
      const src = getDataSource();
      await src.init();
      const me = await src.getSessionUser().catch(() => null);
      /* Only fresh registrations prompt: registerUserSync stamps onboardedAt
         null; older and seeded accounts leave the field undefined. */
      if (alive && me && me.onboardedAt === null) setOpen(true);
    })();
    return () => {
      alive = false;
    };
  }, [user]);

  if (!open || !user) return null;

  async function finish() {
    setBusy(true);
    try {
      const src = getDataSource();
      const lines = [
        bio.trim(),
        picked.length
          ? t("onb.intoLine").replace("{list}", picked.map((i) => t(`onb.interest.${i}`)).join(", "))
          : "",
      ].filter(Boolean);
      await src.updateProfile({
        bio: lines.join(" · ").slice(0, 160),
        ...(city.trim() ? { location: city.trim().slice(0, 48) } : {}),
      });
      await src.updateProfile({ onboardedAt: new Date().toISOString() });
      setOpen(false);
    } finally {
      setBusy(false);
    }
  }

  function skip() {
    void getDataSource().updateProfile({ onboardedAt: "skipped" }).catch(() => undefined);
    setOpen(false);
  }

  return (
    <div className="sheet-scrim" role="dialog" aria-modal="true" aria-label={t("onb.welcomeAria")} onClick={skip}>
      <div className="s-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="s-sheet-head">
          <span className="flex items-center gap-2">
            <Avatar src={user.avatarUrl} alt="" size={28} />
            {t("onb.title").replace("{name}", user.displayName.split(" ")[0])}
          </span>
          <button type="button" className="icon-btn size-9" aria-label={t("onb.skipSetupAria")} onClick={skip}>
            <X size={18} />
          </button>
        </div>

        <div className="s-form">
          <label className="s-field">
            <span className="s-field-label">{t("onb.bioLabel")}</span>
            <input
              className="s-input"
              value={bio}
              maxLength={120}
              placeholder={t("onb.bioPlaceholder")}
              onChange={(e) => setBio(e.target.value)}
              aria-label={t("onb.bioLabel")}
              data-qa="onb-bio"
            />
          </label>
          <label className="s-field">
            <span className="s-field-label">{t("onb.cityLabel")}</span>
            <input
              className="s-input"
              value={city}
              maxLength={40}
              placeholder={t("onb.cityPlaceholder")}
              onChange={(e) => setCity(e.target.value)}
              aria-label={t("onb.cityLabel")}
              data-qa="onb-city"
            />
          </label>
          <div>
            <span className="s-field-label mb-1.5 block">{t("onb.interestsLabel")}</span>
            <div className="s-chip-row">
              {INTEREST_IDS.map((i) => (
                <button
                  key={i}
                  type="button"
                  data-qa={`onb-interest-${i}`}
                  className={`th-tag${picked.includes(i) ? " is-on" : ""}`}
                  aria-pressed={picked.includes(i)}
                  onClick={() =>
                    setPicked((prev) => (prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]))
                  }
                >
                  {t(`onb.interest.${i}`)}
                </button>
              ))}
            </div>
          </div>
          <div className="s-sheet-row">
            <button type="button" className="s-btn is-secondary" onClick={skip}>
              {t("onb.skip")}
            </button>
            <button
              type="button"
              className="s-btn"
              disabled={busy}
              onClick={() => void finish()}
              data-qa="onb-save"
            >
              {t("onb.save")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

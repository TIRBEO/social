"use client";

import { useEffect, useState } from "react";
import { X } from "@phosphor-icons/react";
import type { ReportReason, ReportTargetType } from "@/lib/data/types";
import { useT } from "@/lib/i18n";

/* Report sheet — one dialog for posts, comments and accounts. The reason
   list is the PRD's; submitting files a Report row the admin console reads. */

const REASON_IDS: ReportReason[] = [
  "spam",
  "harassment",
  "hate_speech",
  "impersonation",
  "scam_fraud",
  "threats",
  "inappropriate",
  "other",
];

export function ReportSheet({
  targetType,
  targetId,
  onClose,
}: {
  targetType: ReportTargetType;
  targetId: string;
  onClose: () => void;
}) {
  const { t } = useT();
  const [reason, setReason] = useState<ReportReason>("spam");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const { getDataSource } = await import("@/lib/data");
      await getDataSource().report({ targetType, targetId, reason, details: details.trim() || undefined });
      setDone(true);
    } catch {
      setError(t("report.fileError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="sheet-scrim" role="dialog" aria-modal="true" aria-label={t("mod.report")} onClick={onClose}>
      <div className="s-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="s-sheet-head">
          <h2>{done ? t("report.filed") : t(`report.title${targetType[0].toUpperCase()}${targetType.slice(1)}`)}</h2>
          <button type="button" className="icon-btn size-9" aria-label={t("common.close")} onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {done ? (
          <div className="s-empty py-8">
            <p>{t("report.thanks")}</p>
            <button type="button" className="s-btn is-secondary mt-2" onClick={onClose}>
              {t("report.close")}
            </button>
          </div>
        ) : (
          <div className="s-form">
            <label className="s-field">
              <span className="s-field-label">{t("report.reasonLabel")}</span>
              <select
                className="s-select"
                value={reason}
                onChange={(e) => setReason(e.target.value as ReportReason)}
                aria-label={t("report.reasonAria")}
              >
                {REASON_IDS.map((r) => (
                  <option key={r} value={r}>
                    {t(`report.reason.${r}`)}
                  </option>
                ))}
              </select>
            </label>
            <label className="s-field">
              <span className="s-field-label">{t("report.detailsLabel")}</span>
              <textarea
                className="s-textarea min-h-[88px]"
                value={details}
                maxLength={500}
                onChange={(e) => setDetails(e.target.value)}
                placeholder={t("report.detailsPlaceholder")}
                aria-label={t("report.detailsAria")}
              />
            </label>
            {error && <p className="s-notice is-error">{error}</p>}
            <div className="s-sheet-row">
              <button type="button" className="s-btn is-secondary" onClick={onClose} disabled={busy}>
                {t("report.cancel")}
              </button>
              <button type="button" className="s-btn" onClick={() => void submit()} disabled={busy}>
                {busy ? t("report.filing") : t("report.submit")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

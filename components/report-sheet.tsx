"use client";

import { useEffect, useState } from "react";
import type { ReportReason, ReportTargetType } from "@/lib/data/types";
import { useT } from "@/lib/i18n";

/* ═══ Report sheet — one dialog for posts, comments and accounts. The reason
   list is the PRD's; submitting files a Report row the admin console reads. ═══ */

const REASON_IDS: ReportReason[] = ["spam", "harassment", "hate_speech", "impersonation", "scam_fraud", "threats", "inappropriate", "other"];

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
      <div className="th-sheet th-sheet--form" onClick={(e) => e.stopPropagation()}>
        <div className="th-sheet-head">
          <h2 className="font-semibold text-fg">{done ? t("report.filed") : t(`report.title${targetType[0].toUpperCase()}${targetType.slice(1)}`)}</h2>
          <button type="button" className="icon-btn" aria-label={t("common.close")} onClick={onClose}>✕</button>
        </div>
        {done ? (
          <p className="th-empty py-8 text-center">
            {t("report.thanks")}{" "}
            <button type="button" className="th-retry" onClick={onClose}>{t("report.close")}</button>
          </p>
        ) : (
          <>
            <label className="grid gap-1 px-4 pt-2 text-subhead">
              <span className="font-semibold text-fg">{t("report.reasonLabel")}</span>
              <select className="ob-input" value={reason} onChange={(e) => setReason(e.target.value as ReportReason)} aria-label={t("report.reasonAria")}>
                {REASON_IDS.map((r) => (
                  <option key={r} value={r}>{t(`report.reason.${r}`)}</option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 px-4 pt-3 text-subhead">
              <span className="font-semibold text-fg">{t("report.detailsLabel")}</span>
              <textarea
                className="ob-input min-h-[72px] resize-y"
                value={details}
                maxLength={500}
                onChange={(e) => setDetails(e.target.value)}
                placeholder={t("report.detailsPlaceholder")}
                aria-label={t("report.detailsAria")}
              />
            </label>
            {error && <p className="px-4 pt-2 text-subhead text-danger-text">{error}</p>}
            <div className="flex justify-end gap-2 px-4 py-4">
              <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>{t("report.cancel")}</button>
              <button type="button" className="btn btn-primary" onClick={() => void submit()} disabled={busy}>
                {busy ? t("report.filing") : t("report.submit")}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

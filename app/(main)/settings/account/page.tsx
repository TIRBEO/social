"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle,
  DownloadSimple,
  EnvelopeSimple,
  LockKey,
  Warning,
} from "@phosphor-icons/react";
import { getDataSource } from "@/lib/data";
import { useSession } from "@/components/session-provider";
import { AUTH_MESSAGES } from "@/lib/mail/outbox";
import { downloadText } from "@/lib/download";
import { PageHeader } from "@/components/page-header";
import { SettingsTabs } from "@/components/settings-tabs";
import { useLoad } from "@/components/use-load";

function messageFor(code?: string): string {
  if (!code) return "Something went wrong. Please try again.";
  if (code === "bad_password") return "Current password is incorrect.";
  return AUTH_MESSAGES[code] ?? "Something went wrong. Please try again.";
}

export default function AccountSettingsPage() {
  const router = useRouter();
  const { verified, signOut } = useSession();

  const info = useLoad(async () => {
    try {
      const raw = await getDataSource().exportData();
      const parsed = JSON.parse(raw) as { user?: { email?: string } };
      return { email: parsed.user?.email ?? "" };
    } catch {
      return { email: "" };
    }
  }, []);

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  /* ── verification ── */
  const [verifying, setVerifying] = useState(false);

  async function sendVerification() {
    if (verifying) return;
    setVerifying(true);
    setNotice(null);
    setError(null);
    try {
      await getDataSource().requestEmailVerification();
      setNotice("Verification email sent. Open Mail and press “Verify email” to confirm.");
    } catch (e) {
      setError(messageFor(e instanceof Error ? e.message : undefined));
    } finally {
      setVerifying(false);
    }
  }

  /* ── change email ── */
  const [newEmail, setNewEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);

  async function submitEmail(event: FormEvent) {
    event.preventDefault();
    if (emailBusy) return;
    setEmailError(null);
    setNotice(null);
    setError(null);
    if (!newEmail.trim()) {
      setEmailError("Enter the new email address.");
      return;
    }
    if (!emailPassword) {
      setEmailError("Enter your current password to confirm this change.");
      return;
    }
    setEmailBusy(true);
    try {
      const result = await getDataSource().changeEmail(newEmail, emailPassword);
      if (!result.ok) {
        setEmailError(messageFor(result.error));
        return;
      }
      setNewEmail("");
      setEmailPassword("");
      setNotice("Email updated. Check Mail to verify the new address.");
      await info.reload();
    } catch (e) {
      setEmailError(messageFor(e instanceof Error ? e.message : undefined));
    } finally {
      setEmailBusy(false);
    }
  }

  /* ── change password ── */
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  async function submitPassword(event: FormEvent) {
    event.preventDefault();
    if (passwordBusy) return;
    setPasswordError(null);
    setNotice(null);
    setError(null);
    if (!currentPassword) {
      setPasswordError("Enter your current password.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("The new passwords do not match.");
      return;
    }
    setPasswordBusy(true);
    try {
      const result = await getDataSource().changePassword(currentPassword, newPassword);
      if (!result.ok) {
        setPasswordError(messageFor(result.error));
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setNotice("Password changed. Use it the next time you sign in.");
    } catch (e) {
      setPasswordError(messageFor(e instanceof Error ? e.message : undefined));
    } finally {
      setPasswordBusy(false);
    }
  }

  /* ── export ── */
  const [exporting, setExporting] = useState(false);

  async function handleExport() {
    if (exporting) return;
    setExporting(true);
    setNotice(null);
    setError(null);
    try {
      const json = await getDataSource().exportData();
      downloadText("tirbeo-social-export.json", json, "application/json");
      setNotice("Your data export was downloaded.");
    } catch {
      setError("Could not export your data. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  /* ── deactivate ── */
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);
  const [deactivateBusy, setDeactivateBusy] = useState(false);
  const [deactivateError, setDeactivateError] = useState<string | null>(null);

  async function handleDeactivate() {
    if (deactivateBusy) return;
    setDeactivateBusy(true);
    setDeactivateError(null);
    try {
      await getDataSource().deactivateAccount();
      signOut();
      router.replace("/feed");
    } catch (e) {
      setDeactivateError(messageFor(e instanceof Error ? e.message : undefined));
      setDeactivateBusy(false);
    }
  }

  /* ── delete ── */
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleDelete(event: FormEvent) {
    event.preventDefault();
    if (deleteBusy) return;
    setDeleteError(null);
    if (!deletePassword) {
      setDeleteError("Enter your password to confirm.");
      return;
    }
    if (!deleteConfirm) {
      setDeleteError("Tick the confirmation box to continue.");
      return;
    }
    setDeleteBusy(true);
    try {
      await getDataSource().deleteAccount(deletePassword);
      signOut();
      router.replace("/feed");
    } catch (e) {
      setDeleteError(messageFor(e instanceof Error ? e.message : undefined));
      setDeleteBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Account" subtitle="Email, password and account lifecycle" back="/settings" />
      <SettingsTabs />

      <div className="s-settings-page">
        {notice ? (
          <div className="s-notice is-success mb-4" role="status">
            {notice}
          </div>
        ) : null}
        {error ? (
          <div className="s-notice is-error mb-4" role="alert">
            {error}
          </div>
        ) : null}

        <h2 className="s-settings-heading">Email</h2>
        <section className="s-card mb-5 p-5">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-border bg-field text-text-3">
              <EnvelopeSimple size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-small font-semibold text-fg">
                {info.data?.email ? info.data.email : "Email address"}
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-footnote text-text-4">
                {verified ? (
                  <>
                    <CheckCircle size={14} className="text-success-text" /> Verified
                  </>
                ) : (
                  <>
                    <Warning size={14} className="text-danger" /> Not verified — confirm your email to unlock posting
                  </>
                )}
              </p>
              {!verified ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="s-btn min-h-9 px-3.5"
                    disabled={verifying}
                    onClick={() => void sendVerification()}
                  >
                    {verifying ? "Sending…" : "Send verification email"}
                  </button>
                  <Link href="/mail" className="s-btn is-secondary min-h-9 px-3.5 no-underline">
                    Open Mail
                  </Link>
                </div>
              ) : null}
            </div>
          </div>

          <form className="s-form mt-5 border-t border-divider pt-4" onSubmit={submitEmail}>
            <p className="text-small font-semibold text-fg">Change email</p>
            <label className="s-field">
              <span className="s-field-label">New email address</span>
              <input
                className="s-input"
                type="email"
                value={newEmail}
                onChange={(event) => setNewEmail(event.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
              />
            </label>
            <label className="s-field">
              <span className="s-field-label">Current password</span>
              <input
                className="s-input"
                type="password"
                value={emailPassword}
                onChange={(event) => setEmailPassword(event.target.value)}
                autoComplete="current-password"
              />
            </label>
            {emailError ? (
              <div className="s-notice is-error" role="alert">
                {emailError}
              </div>
            ) : null}
            <div className="flex justify-end">
              <button type="submit" className="s-btn" disabled={emailBusy}>
                {emailBusy ? "Saving…" : "Update email"}
              </button>
            </div>
          </form>
        </section>

        <h2 className="s-settings-heading">Password</h2>
        <section className="s-card mb-5 p-5">
          <div className="mb-4 flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-border bg-field text-text-3">
              <LockKey size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-small font-semibold text-fg">Change password</p>
              <p className="mt-0.5 text-footnote text-text-4">
                At least 8 characters with at least one letter and one number.
              </p>
            </div>
          </div>
          <form className="s-form" onSubmit={submitPassword}>
            <label className="s-field">
              <span className="s-field-label">Current password</span>
              <input
                className="s-input"
                type="password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                autoComplete="current-password"
              />
            </label>
            <label className="s-field">
              <span className="s-field-label">New password</span>
              <input
                className="s-input"
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                autoComplete="new-password"
              />
            </label>
            <label className="s-field">
              <span className="s-field-label">Confirm new password</span>
              <input
                className="s-input"
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                autoComplete="new-password"
              />
            </label>
            {passwordError ? (
              <div className="s-notice is-error" role="alert">
                {passwordError}
              </div>
            ) : null}
            <div className="flex justify-end">
              <button
                type="submit"
                className="s-btn"
                disabled={passwordBusy || !currentPassword || !newPassword || !confirmPassword}
              >
                {passwordBusy ? "Saving…" : "Change password"}
              </button>
            </div>
          </form>
        </section>

        <h2 className="s-settings-heading">Your data</h2>
        <section className="s-card mb-5 flex items-center gap-3 p-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-border bg-field text-text-3">
            <DownloadSimple size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-small font-semibold text-fg">Export your data</p>
            <p className="mt-0.5 text-footnote text-text-4">
              Download a JSON copy of your profile, posts and activity.
            </p>
          </div>
          <button
            type="button"
            className="s-btn is-secondary min-h-9 px-3.5"
            disabled={exporting}
            onClick={() => void handleExport()}
          >
            {exporting ? "Preparing…" : "Download"}
          </button>
        </section>

        <h2 className="s-settings-heading">Account status</h2>
        <section className="s-card mb-5 p-5">
          <p className="text-small font-semibold text-fg">Deactivate account</p>
          <p className="mt-1 text-small leading-relaxed text-text-3">
            Your profile and posts are hidden until you sign in again. You can reactivate at any
            time by signing back in with your password.
          </p>
          {deactivateError ? (
            <div className="s-notice is-error mt-3" role="alert">
              {deactivateError}
            </div>
          ) : null}
          {confirmDeactivate ? (
            <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-field p-3">
              <p className="min-w-0 flex-1 text-footnote text-text-2">
                Deactivate this account and sign out of this device?
              </p>
              <button
                type="button"
                className="s-btn is-secondary min-h-9 px-3.5"
                disabled={deactivateBusy}
                onClick={() => setConfirmDeactivate(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="s-btn is-danger min-h-9 px-3.5"
                disabled={deactivateBusy}
                onClick={() => void handleDeactivate()}
              >
                {deactivateBusy ? "Deactivating…" : "Deactivate"}
              </button>
            </div>
          ) : (
            <div className="mt-4">
              <button
                type="button"
                className="s-btn is-secondary min-h-9 px-3.5"
                onClick={() => setConfirmDeactivate(true)}
              >
                Deactivate account
              </button>
            </div>
          )}
        </section>

        <section className="s-card p-5" style={{ borderColor: "color-mix(in srgb, var(--danger) 35%, transparent)" }}>
          <p className="text-small font-semibold text-danger-text">Delete account</p>
          <p className="mt-1 text-small leading-relaxed text-text-3">
            Permanently remove your profile, posts, replies and media from this browser. This cannot
            be undone.
          </p>
          {deleteError ? (
            <div className="s-notice is-error mt-3" role="alert">
              {deleteError}
            </div>
          ) : null}
          {deleteOpen ? (
            <form className="s-form mt-4" onSubmit={handleDelete}>
              <label className="s-field">
                <span className="s-field-label">Confirm with your password</span>
                <input
                  className="s-input"
                  type="password"
                  value={deletePassword}
                  onChange={(event) => setDeletePassword(event.target.value)}
                  autoComplete="current-password"
                />
              </label>
              <label className="flex items-start gap-2.5 text-footnote leading-relaxed text-text-2">
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 shrink-0 accent-[var(--danger)]"
                  checked={deleteConfirm}
                  onChange={(event) => setDeleteConfirm(event.target.checked)}
                />
                <span>I understand that deleting my account permanently removes its content.</span>
              </label>
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  className="s-btn is-secondary"
                  disabled={deleteBusy}
                  onClick={() => {
                    setDeleteOpen(false);
                    setDeletePassword("");
                    setDeleteConfirm(false);
                    setDeleteError(null);
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="s-btn is-danger"
                  disabled={deleteBusy || !deletePassword || !deleteConfirm}
                >
                  {deleteBusy ? "Deleting…" : "Delete my account"}
                </button>
              </div>
            </form>
          ) : (
            <div className="mt-4">
              <button
                type="button"
                className="s-btn is-danger min-h-9 px-3.5"
                onClick={() => setDeleteOpen(true)}
              >
                Delete account
              </button>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

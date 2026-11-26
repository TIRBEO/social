import { getDataSource } from "@/lib/data";
import type { MailItem } from "@/lib/data/types";

/* The mail simulator: LocalDataSource writes verify/reset links into
   db.outbox instead of sending email; this module reads them back so the
   UI can offer "open the link" affordances like a real inbox would. */

export async function listMail(): Promise<MailItem[]> {
  return getDataSource().outbox();
}

export async function markRead(id: string): Promise<void> {
  await getDataSource().markMailRead(id);
}

export async function applyVerifyLink(link: string): Promise<{ ok: boolean; error?: string }> {
  return getDataSource().verifyEmail(link);
}

export const AUTH_MESSAGES: Record<string, string> = {
  invalid_email: "Enter a valid email address.",
  invalid_username: "3–20 characters: lowercase letters, numbers, underscores.",
  weak_password: "Passwords need at least 8 characters with a letter and a number.",
  username_taken: "That username is taken.",
  email_taken: "An account already uses that email.",
  bad_credentials: "Wrong email/username or password.",
  locked_out: "Too many attempts — try again in a minute.",
  account_deactivated: "This account is deactivated. Sign in to reactivate it.",
  account_suspended: "This account is suspended.",
  not_signed_in: "You need to sign in first.",
  email_not_verified: "Confirm your email from the mail simulator to unlock this.",
  storage_full: "Browser storage is full — delete some posts or images.",
  invalid_token: "That link is no longer valid.",
};

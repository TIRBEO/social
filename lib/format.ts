/* The product is Nepal-first: every absolute date reads in Nepal time, no
   matter the device's own clock. */
const KTM_TZ = "Asia/Kathmandu";

export function absoluteDate(iso: string, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }): string {
  return new Date(iso).toLocaleDateString("en-NP", { ...opts, timeZone: KTM_TZ });
}

export function absoluteDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-NP", { timeZone: KTM_TZ });
}

export function relativeTime(iso: string): string {
  const then = Date.parse(iso);
  const seconds = Math.max(0, Math.round((Date.now() - then) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d`;
  return absoluteDate(iso);
}

/* A profile's website field can hold several links separated by commas or
   whitespace; the UI shows the first one and a "+N more" count for the rest. */
export function splitProfileLinks(website?: string): string[] {
  if (!website) return [];
  return website
    .split(/[\s,]+/)
    .map((link) => link.trim())
    .filter(Boolean);
}

export function linkHref(link: string): string {
  return /^https?:\/\//i.test(link) ? link : `https://${link}`;
}

export function linkLabel(link: string): string {
  return link.replace(/^https?:\/\//i, "").replace(/\/$/, "");
}

export function compactCount(n: number): string {
  if (n < 1000) return String(n);
  if (n < 1_000_000) return `${(n / 1000).toFixed(n < 10_000 ? 1 : 0)}k`;
  return `${(n / 1_000_000).toFixed(1)}m`;
}

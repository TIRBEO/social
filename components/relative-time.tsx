import { absoluteDateTime, relativeTime } from "@/lib/format";

export function RelativeTime({ iso }: { iso: string }) {
  return <time dateTime={iso} title={absoluteDateTime(iso)}>{relativeTime(iso)}</time>;
}

import { absoluteDateTime, relativeTime } from "@/lib/format";

export function RelativeTime({
  iso,
  timestamp,
  className,
}: {
  iso?: string;
  timestamp?: number;
  className?: string;
}) {
  const value = iso ?? new Date(timestamp ?? Date.now()).toISOString();
  return <time className={className} dateTime={value} title={absoluteDateTime(value)}>{relativeTime(value)}</time>;
}

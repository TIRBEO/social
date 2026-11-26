"use client";

import { useEffect, useState } from "react";
import { getDataSource } from "@/lib/data";
import { releaseMediaUrl } from "@/lib/data/local/media";

export const DEFAULT_AVATAR = "/default-avatar.svg";

/** Use the default person icon for missing or generated (dicebear) avatars. */
export function resolveAvatar(src?: string | null): string {
  if (!src || src.includes("dicebear.com")) return DEFAULT_AVATAR;
  return src;
}

export function Avatar({
  src,
  alt,
  size = 40,
  mediaId,
}: {
  src: string;
  alt: string;
  size?: number;
  /** Blob in the local media store; wins over src once resolved. */
  mediaId?: string;
}) {
  const [resolved, setResolved] = useState(resolveAvatar(src));

  useEffect(() => {
    if (!mediaId) { setResolved(resolveAvatar(src)); return; }
    let cancelled = false;
    getDataSource()
      .getMediaUrl(mediaId)
      .then((url) => {
        if (cancelled) releaseMediaUrl(mediaId);
        else setResolved(resolveAvatar(url || src));
      })
      .catch(() => !cancelled && setResolved(resolveAvatar(src)));
    return () => {
      cancelled = true;
    };
  }, [mediaId, src]);

  return (
    <img
      src={resolved || DEFAULT_AVATAR}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      className="shrink-0 rounded-full bg-surface-2 object-cover"
      style={{ width: size, height: size }}
      onError={() => setResolved(DEFAULT_AVATAR)}
    />
  );
}

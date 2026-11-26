import { mediaGet, mediaPut } from "./idb";
import { uid } from "./util";
import type { Id } from "../types";

/* Upload path: validate → canvas downscale (≤2048px long edge) → re-encode
   JPEG q0.8 → Blob into the media store. Blobs beat base64 by ~33% and give
   us createObjectURL without a data-URL parse cost. */

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_INPUT_BYTES = 10 * 1024 * 1024;
const MAX_EDGE = 2048;
const QUALITY = 0.8;

export const MEDIA_ACCEPT = "image/jpeg,image/png,image/webp";

export class MediaError extends Error {}

async function loadBitmap(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if ("createImageBitmap" in window) {
    try {
      return await createImageBitmap(file);
    } catch {
      /* Safari <15 falls through to <img> */
    }
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new MediaError("The image could not be decoded."));
    };
    img.src = url;
  });
}

export async function processAndStore(file: File): Promise<Id> {
  if (!ALLOWED.has(file.type)) throw new MediaError("Only JPEG, PNG or WebP images are supported.");
  if (file.size > MAX_INPUT_BYTES) throw new MediaError("Images must be under 10 MB.");
  const bmp = await loadBitmap(file);
  const sw = "width" in bmp ? bmp.width : (bmp as HTMLImageElement).naturalWidth;
  const sh = "height" in bmp ? bmp.height : (bmp as HTMLImageElement).naturalHeight;
  const scale = Math.min(1, MAX_EDGE / Math.max(sw, sh));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(sw * scale);
  canvas.height = Math.round(sh * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new MediaError("Canvas is unavailable in this browser.");
  ctx.drawImage(bmp as CanvasImageSource, 0, 0, canvas.width, canvas.height);
  if ("close" in bmp) (bmp as ImageBitmap).close();
  const out = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALITY));
  if (!out) throw new MediaError("The image could not be compressed.");
  const id = uid("m");
  await mediaPut(id, out);
  return id;
}

/* ObjectURL cache with LRU eviction so revoked URLs never appear on screen;
   callers must release() when an element unmounts. */
const CACHE_MAX = 30;
const urls = new Map<Id, { url: string; refs: number }>();

export async function getMediaUrl(id: Id): Promise<string> {
  const hit = urls.get(id);
  if (hit) {
    urls.delete(id); // refresh recency
    urls.set(id, hit);
    hit.refs += 1;
    return hit.url;
  }
  const blob = await mediaGet(id);
  if (!blob) throw new MediaError("This image is no longer available.");
  const entry = { url: URL.createObjectURL(blob), refs: 1 };
  urls.set(id, entry);
  evict();
  return entry.url;
}

export function releaseMediaUrl(id: Id): void {
  const e = urls.get(id);
  if (!e) return;
  e.refs -= 1;
  if (e.refs <= 0) {
    URL.revokeObjectURL(e.url);
    urls.delete(id);
  }
}

function evict(): void {
  while (urls.size > CACHE_MAX) {
    const oldest = urls.keys().next().value as Id | undefined;
    if (oldest === undefined) break;
    const e = urls.get(oldest)!;
    if (e.refs > 0) break; // everything left is still mounted
    URL.revokeObjectURL(e.url);
    urls.delete(oldest);
  }
}

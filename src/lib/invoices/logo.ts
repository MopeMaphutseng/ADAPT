import { readFile } from "node:fs/promises";
import path from "node:path";
import { isInternalPath } from "@/lib/safe-url";
import { siteUrl } from "@/lib/env";

const MIME: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
};

/**
 * Resolves an invoice logo into a value @react-pdf can render.
 *
 * Local files under `public/` are inlined as data URIs so PDF generation never
 * depends on a network round-trip, while remote (for example R2) URLs are
 * passed through unchanged. Anything that is not an http(s) URL or a safe
 * local path is dropped.
 */
export async function resolveInvoiceLogo(
  url: string | null | undefined,
): Promise<string | null> {
  const value = url?.trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) {
    try {
      return new URL(value).hostname ? value : null;
    } catch {
      return null;
    }
  }
  if (!isInternalPath(value)) return null;

  const publicDir = path.join(process.cwd(), "public");
  const pathname = value.split(/[?#]/)[0];
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    decoded = pathname;
  }

  const absolute = path.normalize(path.join(publicDir, decoded));
  if (absolute !== publicDir && !absolute.startsWith(publicDir + path.sep)) {
    return null;
  }

  try {
    const file = await readFile(absolute);
    const mime = MIME[path.extname(absolute).toLowerCase()] ?? "image/png";
    return `data:${mime};base64,${file.toString("base64")}`;
  } catch {
    return `${siteUrl()}${value}`;
  }
}

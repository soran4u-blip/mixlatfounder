import "server-only";
import sharp from "sharp";
import { saveFile } from "./uploads";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED = new Set(["jpeg", "png", "webp", "avif", "gif"]);

export type ImageProblem = "image_type" | "image_size" | "image_dims";

/**
 * Re-encode an uploaded image to WebP: strips metadata (EXIF/GPS), caps dimensions and keeps pages
 * light on 3G/4G (plan §7.1). SVG is refused (it can carry scripts). Returns the stored key under public/.
 */
export async function storeImage(buf: Buffer, folder: "logos" | "media", maxSide: number): Promise<{ key: string; width: number; height: number; bytes: number } | ImageProblem> {
  if (buf.length > MAX_IMAGE_BYTES) return "image_size";
  let meta: Awaited<ReturnType<ReturnType<typeof sharp>["metadata"]>>;
  try {
    meta = await sharp(buf, { limitInputPixels: 40_000_000 }).metadata();
  } catch {
    return "image_type";
  }
  if (!meta.format || !ALLOWED.has(meta.format)) return "image_type";
  if (!meta.width || !meta.height || meta.width < 32 || meta.height < 32) return "image_dims";
  const out = await sharp(buf, { limitInputPixels: 40_000_000, animated: false })
    .rotate()
    .resize({ width: maxSide, height: maxSide, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });
  const key = await saveFile(`public/${folder}`, out.data, "webp");
  return { key, width: out.info.width, height: out.info.height, bytes: out.info.size };
}


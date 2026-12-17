import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileTypeFromBuffer } from "file-type";
import sharp from "sharp";
import { ulid } from "ulid";
import { httpError } from "./errors";

const ALLOWED_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_DIMENSION = 1600;
const MAX_BYTES = 5 * 1024 * 1024;

export interface SavedMedia {
  publicId: string;
  s3Key: string;
  url: string;
  mime: string;
  width: number;
  height: number;
  bytes: number;
  purpose: "event_poster" | "lf_item";
  ownerUserId: number;
  createdAt: string;
}

export function getLocalMediaDir(): string {
  return path.resolve(process.cwd(), ".uploads");
}

/**
 * Validates raw file bytes via magic-number sniffing (never trusts extension),
 * resizes to <=1600px, re-encodes as WebP, and strips all EXIF & GPS metadata.
 */
export async function saveImage(
  buffer: Buffer,
  purpose: "event_poster" | "lf_item",
  ownerUserId: number,
  publicBaseUrl = process.env.MEDIA_PUBLIC_BASE_URL || "/v2/media/files"
): Promise<SavedMedia> {
  if (!buffer || buffer.length === 0) {
    throw httpError(400, "EMPTY_FILE", "Uploaded file is empty.");
  }
  if (buffer.length > MAX_BYTES) {
    throw httpError(413, "FILE_TOO_LARGE", "Images must be 5 MB or smaller.");
  }

  const detected = await fileTypeFromBuffer(buffer);
  if (!detected || !ALLOWED_MIMES.has(detected.mime)) {
    throw httpError(400, "UNSUPPORTED_MEDIA_TYPE", "Only valid JPEG, PNG, or WebP images are accepted.");
  }

  // Re-encode with sharp (rotate applies EXIF orientation then strips all EXIF/GPS/IPTC metadata by default)
  const pipeline = sharp(buffer)
    .rotate()
    .resize({ width: MAX_DIMENSION, height: MAX_DIMENSION, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 });

  const { data: webpBuffer, info } = await pipeline.toBuffer({ resolveWithObject: true });

  const publicId = ulid();
  const fileName = `${crypto.randomUUID()}.webp`;
  const s3Key = `media/${purpose}/${fileName}`;

  const dir = getLocalMediaDir();
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, fileName), webpBuffer);

  const base = publicBaseUrl.replace(/\/$/, "");
  return {
    publicId,
    s3Key,
    url: `${base}/${fileName}`,
    mime: "image/webp",
    width: info.width,
    height: info.height,
    bytes: webpBuffer.length,
    purpose,
    ownerUserId,
    createdAt: new Date().toISOString(),
  };
}

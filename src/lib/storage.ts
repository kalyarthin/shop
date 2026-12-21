import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { AppError } from "./errors";

export const MAX_SLIP_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

export function detectImageMimeFromMagicBytes(buf: Uint8Array): string | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "image/png";
  }
  // WebP: RIFF....WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

function getUploadDir(): string {
  const configured = process.env.SLIP_UPLOAD_DIR ?? ".uploads/slips";
  return path.resolve(process.cwd(), configured);
}

export async function savePaymentSlip(file: File): Promise<{ objectKey: string; mimeType: string }> {
  if (file.size === 0 || file.size > MAX_SLIP_BYTES) {
    throw new AppError("VALIDATION_ERROR", "Upload a JPG, PNG, or WebP image under 5 MB", 400);
  }

  const buffer = new Uint8Array(await file.arrayBuffer());
  const detectedMime = detectImageMimeFromMagicBytes(buffer);
  const ext = detectedMime ? ALLOWED_EXT_BY_MIME[detectedMime] : undefined;

  if (!detectedMime || !ext) {
    throw new AppError("VALIDATION_ERROR", "Upload a JPG, PNG, or WebP image under 5 MB", 400);
  }

  const objectKey = `${randomUUID()}${ext}`;
  const dir = getUploadDir();
  await fs.mkdir(dir, { recursive: true });
  const targetPath = path.join(dir, path.basename(objectKey));
  await fs.writeFile(targetPath, buffer);

  return { objectKey, mimeType: detectedMime };
}

export async function saveProductImage(file: File): Promise<{ imageUrl: string; mimeType: string }> {
  if (file.size === 0 || file.size > MAX_SLIP_BYTES) {
    throw new AppError("VALIDATION_ERROR", "Upload a JPG, PNG, or WebP image under 5 MB", 400);
  }

  const buffer = new Uint8Array(await file.arrayBuffer());
  const detectedMime = detectImageMimeFromMagicBytes(buffer);
  const ext = detectedMime ? ALLOWED_EXT_BY_MIME[detectedMime] : undefined;

  if (!detectedMime || !ext) {
    throw new AppError("VALIDATION_ERROR", "Upload a JPG, PNG, or WebP image under 5 MB", 400);
  }

  const filename = `${randomUUID()}${ext}`;
  const dir = path.resolve(process.cwd(), "public/uploads/products");
  await fs.mkdir(dir, { recursive: true });
  const targetPath = path.join(dir, path.basename(filename));
  await fs.writeFile(targetPath, buffer);

  return { imageUrl: `/uploads/products/${filename}`, mimeType: detectedMime };
}

export async function saveProfileAvatar(file: File): Promise<{ avatarUrl: string; mimeType: string }> {
  if (file.size === 0 || file.size > MAX_SLIP_BYTES) {
    throw new AppError("VALIDATION_ERROR", "Upload a JPG, PNG, or WebP photo under 5 MB", 400);
  }

  const buffer = new Uint8Array(await file.arrayBuffer());
  const detectedMime = detectImageMimeFromMagicBytes(buffer);
  const ext = detectedMime ? ALLOWED_EXT_BY_MIME[detectedMime] : undefined;

  if (!detectedMime || !ext) {
    throw new AppError("VALIDATION_ERROR", "Upload a JPG, PNG, or WebP photo under 5 MB", 400);
  }

  const filename = `${randomUUID()}${ext}`;
  const dir = path.resolve(process.cwd(), "public/uploads/avatars");
  await fs.mkdir(dir, { recursive: true });
  const targetPath = path.join(dir, path.basename(filename));
  await fs.writeFile(targetPath, buffer);

  return { avatarUrl: `/uploads/avatars/${filename}`, mimeType: detectedMime };
}

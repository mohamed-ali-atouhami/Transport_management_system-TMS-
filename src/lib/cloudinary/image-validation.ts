/**
 * Image validation helpers (client-safe; no Node-only imports).
 */

import { isCloudinaryImageUrlForAccount } from "@/lib/cloudinary/upload-policy";

const CLIENT_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
] as const;

/**
 * Validate file before upload
 */
export function validateImageFile(file: File): { valid: boolean; error?: string } {
  const allowedTypes: readonly string[] = CLIENT_MIME_TYPES;
  if (!allowedTypes.includes(file.type)) {
    return {
      valid: false,
      error: "Invalid file type. Only JPEG, PNG, JPG, and WebP images are allowed.",
    };
  }

  // Check file size (10MB max)
  const maxSize = 10 * 1024 * 1024; // 10MB in bytes
  if (file.size > maxSize) {
    return {
      valid: false,
      error: "File size exceeds 10MB limit.",
    };
  }

  return { valid: true };
}

export { isCloudinaryImageUrlForAccount };

/** Client-side check when NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME is set. */
export function isStoredCloudinaryImageUrl(url: string): boolean {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim();
  if (!cloudName || !url.trim()) return false;
  return isCloudinaryImageUrlForAccount(url, cloudName);
}
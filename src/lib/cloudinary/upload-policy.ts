import type { UserRole } from "@/lib/auth/rbac";

/** Formats included in the signed upload parameters (must match client validation). */
export const CLOUDINARY_ALLOWED_IMAGE_FORMATS = ["jpg", "jpeg", "png", "webp"] as const;

export const CLOUDINARY_ALLOWED_FORMATS_PARAM = CLOUDINARY_ALLOWED_IMAGE_FORMATS.join(",");

const ADMIN_UPLOAD_PREFIXES = [
  "transport-management/users",
  "transport-management/vehicles",
  "transport-management/expenses",
] as const;

const FOLDER_PATTERN = /^transport-management(\/[a-z0-9_-]+)*$/i;

export function isValidUploadFolderPath(folder: string): boolean {
  return FOLDER_PATTERN.test(folder);
}

/** Only admins may upload; folder must match allowlist (user/vehicle/expense forms). */
export function canRequestUploadSignature(role: UserRole, folder: string): boolean {
  if (role !== "admin") return false;
  if (!isValidUploadFolderPath(folder)) return false;
  return ADMIN_UPLOAD_PREFIXES.some(
    (prefix) => folder === prefix || folder.startsWith(`${prefix}/`),
  );
}

export function isCloudinaryImageUrlForAccount(url: string, cloudName: string): boolean {
  if (!cloudName.trim()) return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    if (parsed.hostname !== "res.cloudinary.com") return false;
    return parsed.pathname.includes(`/image/upload/`) && parsed.pathname.includes(`/${cloudName}/`);
  } catch {
    return false;
  }
}
import { v2 as cloudinary } from "cloudinary";
import { CLOUDINARY_ALLOWED_FORMATS_PARAM } from "@/lib/cloudinary-upload";

// ⚠️ IMPORTANT: This file should ONLY be imported in server-side code (API routes, server actions, server components)

/**
 * Parse CLOUDINARY_URL and configure Cloudinary SDK
 * Format: cloudinary://api_key:api_secret@cloud_name
 */
function configureCloudinary() {
  const cloudinaryUrl = process.env.CLOUDINARY_URL;
  
  if (!cloudinaryUrl) {
    throw new Error('CLOUDINARY_URL environment variable is not set');
  }
  
  // Parse CLOUDINARY_URL: cloudinary://api_key:api_secret@cloud_name
  const match = cloudinaryUrl.match(/cloudinary:\/\/([^:]+):([^@]+)@(.+)/);
  
  if (!match || match.length !== 4) {
    throw new Error('Invalid CLOUDINARY_URL format. Expected: cloudinary://api_key:api_secret@cloud_name');
  }
  
  const [, apiKey, apiSecret, cloudName] = match;
  
  // Configure Cloudinary with explicit values
  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
  });
  
  return { cloudName, apiKey, apiSecret };
}

let cachedConfig: ReturnType<typeof configureCloudinary> | null = null;

function getCloudinaryConfig() {
  if (!cachedConfig) {
    cachedConfig = configureCloudinary();
  }
  return cachedConfig;
}

export function getCloudinary() {
  getCloudinaryConfig();
  return cloudinary;
}

/**
 * Generate signed upload signature for client-side uploads
 * This ensures only authenticated users can upload files
 * ⚠️ SERVER-SIDE ONLY - Use in API routes or server actions
 */
export function getUploadPreset(): string {
  return process.env.CLOUDINARY_UPLOAD_PRESET || "transport_management_uploads";
}

export function generateUploadSignature(params: {
  folder: string;
  timestamp: number;
  publicId?: string;
}) {
  const uploadPreset = getUploadPreset();

  getCloudinaryConfig();
  const { apiKey, apiSecret, cloudName } = cachedConfig!;

  const signature = cloudinary.utils.api_sign_request(
    {
      folder: params.folder,
      timestamp: params.timestamp,
      ...(params.publicId ? { public_id: params.publicId } : {}),
      upload_preset: uploadPreset,
      allowed_formats: CLOUDINARY_ALLOWED_FORMATS_PARAM,
    },
    apiSecret,
  );

  return {
    signature,
    apiKey,
    uploadPreset,
    cloudName,
    allowedFormats: CLOUDINARY_ALLOWED_FORMATS_PARAM,
  };
}


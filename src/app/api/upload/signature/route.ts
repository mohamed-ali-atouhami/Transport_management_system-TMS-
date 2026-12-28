import { NextRequest, NextResponse } from "next/server";
import { generateUploadSignature } from "@/lib/cloudinary/signature";
import { canRequestUploadSignature, isValidUploadFolderPath } from "@/lib/cloudinary/upload-policy";
import { getActorForAction } from "@/lib/auth/rbac";
import { clientErrorMessage } from "@/lib/safe-action";

/**
 * GET /api/upload/signature
 * Generate a signed upload signature for authenticated users
 * This allows secure client-side uploads to Cloudinary
 */
export async function GET(request: NextRequest) {
  try {
    const authResult = await getActorForAction();
    if (!authResult.ok) {
      const status = authResult.error === "Unauthorized" ? 401 : 403;
      return NextResponse.json({ error: authResult.error }, { status });
    }

    const { searchParams } = new URL(request.url);
    const requestedFolder = searchParams.get("folder")?.trim() || "transport-management";

    if (!isValidUploadFolderPath(requestedFolder)) {
      return NextResponse.json({ error: "Invalid upload folder" }, { status: 400 });
    }

    if (!canRequestUploadSignature(authResult.actor.role, requestedFolder)) {
      return NextResponse.json({ error: "Upload not allowed" }, { status: 403 });
    }

    const timestamp = Math.round(Date.now() / 1000);
    const { signature, apiKey, uploadPreset, cloudName, allowedFormats } =
      generateUploadSignature({
        folder: requestedFolder,
        timestamp,
      });

    return NextResponse.json({
      signature,
      api_key: apiKey,
      timestamp,
      folder: requestedFolder,
      upload_preset: uploadPreset,
      cloud_name: cloudName,
      allowed_formats: allowedFormats,
    });
  } catch (error: unknown) {
    return NextResponse.json(
      {
        error: clientErrorMessage(
          error,
          "Failed to generate upload signature",
          "uploadSignature",
        ),
      },
      { status: 500 },
    );
  }
}
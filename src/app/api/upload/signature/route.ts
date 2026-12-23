import { NextRequest, NextResponse } from "next/server";
import { getActorForAction } from "@/lib/rbac";
import { generateUploadSignature } from "@/lib/cloudinary";
import { clientErrorMessage } from "@/lib/safe-action";

/**
 * GET /api/upload/signature
 * Generate a signed upload signature for authenticated users
 * This allows secure client-side uploads to Cloudinary
 */
export async function GET(request: NextRequest) {
  try {
    // Verify user is authenticated
    const authResult = await getActorForAction();
    if (!authResult.ok) {
      const status = authResult.error === "Unauthorized" ? 401 : 403;
      return NextResponse.json({ error: authResult.error }, { status });
    }

    // Get query parameters
    const { searchParams } = new URL(request.url);
    const requestedFolder = searchParams.get("folder") || "transport-management";
    // The folder comes from the browser. Restrict it so a signed upload cannot
    // target another path or overwrite an existing file by public id.
    if (!/^transport-management(\/[a-z0-9_-]+)*$/i.test(requestedFolder)) {
      return NextResponse.json({ error: "Invalid upload folder" }, { status: 400 });
    }

    // Generate timestamp (required for signed uploads)
    const timestamp = Math.round(new Date().getTime() / 1000);

    // Generate signature and get API key
    const { signature, apiKey } = generateUploadSignature({
      folder: requestedFolder,
      timestamp,
    });

    // Return signature, api_key, and timestamp to client
    // Note: api_key is safe to expose (it's not a secret)
    return NextResponse.json({
      signature,
      api_key: apiKey,
      timestamp,
      folder: requestedFolder,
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


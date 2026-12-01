import { NextRequest, NextResponse } from "next/server";
import { changePassword } from "@/app/actions/change-password";

export async function POST(request: NextRequest) {
  const { currentPassword, newPassword } = await request.json().catch(() => ({
    currentPassword: "",
    newPassword: "",
  }));

  const result = await changePassword(
    typeof currentPassword === "string" ? currentPassword : "",
    typeof newPassword === "string" ? newPassword : ""
  );

  return NextResponse.json(
    { success: result.success, message: result.message },
    { status: result.success ? 200 : result.message === "Unauthorized" ? 401 : 400 }
  );
}

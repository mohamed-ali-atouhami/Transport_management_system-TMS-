import { redirect } from "next/navigation";
import {
  AuthError,
  getRoleDashboardPath,
  requirePasswordChangeActor,
} from "@/lib/auth/rbac";

export default async function ChangePasswordLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  try {
    const actor = await requirePasswordChangeActor();
    if (!actor.mustChangePassword) {
      redirect(getRoleDashboardPath(actor.role));
    }
  } catch (error) {
    if (error instanceof AuthError && error.code === "UNAUTHENTICATED") {
      redirect("/");
    }
    throw error;
  }

  return children;
}
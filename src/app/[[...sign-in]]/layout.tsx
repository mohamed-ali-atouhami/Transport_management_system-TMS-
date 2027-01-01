import { isAllowedSignInCatchAllSegments } from "@/lib/auth/clerk-sign-in-catch-all";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

type SignInCatchAllLayoutProps = {
  children: ReactNode;
  params: Promise<{ "sign-in"?: string[] }>;
};

export default async function SignInCatchAllLayout({ children, params }: SignInCatchAllLayoutProps) {
  const resolved = await params;
  const segments = resolved["sign-in"];
  if (!isAllowedSignInCatchAllSegments(segments)) {
    notFound();
  }

  return children;
}
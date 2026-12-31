import { notFound } from "next/navigation";
import type { ReactNode } from "react";

type SignInCatchAllLayoutProps = {
  children: ReactNode;
  params: Promise<{ "sign-in"?: string[] }>;
};

export default async function SignInCatchAllLayout({ children, params }: SignInCatchAllLayoutProps) {
  const resolved = await params;
  const segments = resolved["sign-in"];
  if (segments && segments.length > 0 && segments[0] !== "sign-in") {
    notFound();
  }

  return children;
}
"use client";

import { TmsSignInFlow } from "@/components/auth/TmsSignInFlow";
import { useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function SignInPage() {
  const { isLoaded, isSignedIn, user } = useUser();
  const router = useRouter();

  useEffect(() => {
    if (!isLoaded || !isSignedIn) {
      return;
    }

    const requiresPasswordChange = user?.publicMetadata?.requiresPasswordChange === true;
    if (requiresPasswordChange) {
      router.push("/change-password");
      return;
    }

    const role = user?.publicMetadata?.role;

    if (typeof role === "string" && role.length > 0) {
      router.push(`/${role.toLowerCase()}`);
      return;
    }
    router.push("/onboarding");
  }, [isLoaded, isSignedIn, user, router]);

  return (
    <div className="grid h-screen w-full flex-grow items-center bg-medaliSkyLight px-4 sm:justify-center">
      <TmsSignInFlow />
    </div>
  );
}
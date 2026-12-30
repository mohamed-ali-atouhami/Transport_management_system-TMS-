"use client";

import { SignedIn, SignedOut, SignInButton, UserButton, useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function OnboardingPage() {
  const router = useRouter();
  const { isLoaded, isSignedIn, user } = useUser();

  useEffect(() => {
    if (!isLoaded || !isSignedIn || !user) return;

    const role = user.publicMetadata?.role;
    if (typeof role === "string" && role.length > 0) {
      router.replace(`/${role.toLowerCase()}`);
    }
  }, [isLoaded, isSignedIn, user, router]);

  useEffect(() => {
    if (!isSignedIn || !user) return;
    const interval = setInterval(() => {
      user.reload();
    }, 5000);
    return () => clearInterval(interval);
  }, [isSignedIn, user]);

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted/40 px-4 py-8 text-center">
      <SignedOut>
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Please sign in</CardTitle>
            <CardDescription>
              Sign in before we can complete your account setup.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SignInButton mode="modal">
              <Button className="w-full">Sign in</Button>
            </SignInButton>
          </CardContent>
        </Card>
      </SignedOut>

      <SignedIn>
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>We&apos;re almost ready</CardTitle>
            <CardDescription>
              Your account is missing a role. Contact an administrator — you&apos;ll be
              redirected to your dashboard as soon as a role is assigned.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center">
            <UserButton />
          </CardContent>
        </Card>
      </SignedIn>
    </div>
  );
}
"use client";

import { useClerk } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function AccountDisabledPage() {
  const { signOut } = useClerk();

  return (
    <div className="flex min-h-svh items-center justify-center bg-muted/40 px-4 py-8">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Account unavailable</CardTitle>
          <CardDescription>
            This sign-in cannot use the dashboard. Common reasons: the account was
            deactivated, there is no matching database profile yet, or your session role
            does not match your account. Contact an administrator or sign out and try again
            after access is fixed.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button type="button" className="w-full" onClick={() => signOut({ redirectUrl: "/" })}>
            Sign out
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
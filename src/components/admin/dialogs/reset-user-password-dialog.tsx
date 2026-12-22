"use client";

import { useState, useTransition } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { adminResetUserPassword } from "@/lib/actions/user-management";
import { OneTimePasswordReveal } from "@/components/admin/dialogs/one-time-password-reveal";

type Props = {
  user: { id: string; name: string } | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function ResetUserPasswordDialog({ user, open, onOpenChange }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [oneTimePassword, setOneTimePassword] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const handleReset = () => {
    if (!user) return;
    setError(null);
    startTransition(async () => {
      const result = await adminResetUserPassword(user.id);
      if (!result.success) {
        setError(result.message);
        return;
      }
      onOpenChange(false);
      setOneTimePassword(result.oneTimePassword ?? null);
    });
  };

  return (
    <>
      <AlertDialog open={open} onOpenChange={onOpenChange}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset password</AlertDialogTitle>
            <AlertDialogDescription>
              Generate a new one-time password for{" "}
              <span className="font-medium text-foreground">{user?.name ?? "this user"}</span>. They
              must change it on next sign-in. You will see the password once.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <Button type="button" disabled={pending || !user} onClick={handleReset}>
              {pending ? "Resetting…" : "Reset password"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <OneTimePasswordReveal
        password={oneTimePassword}
        title="New one-time password"
        description="Give this password to the user securely. They must change it when they sign in."
        onDismiss={() => setOneTimePassword(null)}
      />
    </>
  );
}
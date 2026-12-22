"use client";

import { useEffect, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

type Props = {
  password: string | null;
  title: string;
  description: string;
  onDismiss: () => void;
};

export function OneTimePasswordReveal({ password, title, description, onDismiss }: Props) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(Boolean(password));
  }, [password]);

  if (!password) {
    return null;
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          onDismiss();
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="rounded-md border bg-muted p-4 text-center font-mono text-lg tracking-wide">
          {password}
        </div>
        <p className="text-sm text-muted-foreground">
          Copy this password now. It is not stored in the app and will not appear again after you close
          this dialog.
        </p>
        <AlertDialogFooter className="flex-col gap-2 sm:flex-row">
          <Button
            type="button"
            variant="outline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(password);
              } catch {
                /* clipboard optional */
              }
            }}
          >
            Copy password
          </Button>
          <AlertDialogAction onClick={() => onDismiss()}>I saved it</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
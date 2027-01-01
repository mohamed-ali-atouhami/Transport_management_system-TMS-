"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Edit } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  ClientSelfServiceProfileForm,
  type ClientSelfServiceProfileInitial,
} from "@/components/client/ClientSelfServiceProfileForm";

type Props = {
  initial: ClientSelfServiceProfileInitial;
};

export default function EditMyClientProfileButton({ initial }: Props) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Edit className="mr-2 h-4 w-4" />
        Edit contact
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Update contact details</DialogTitle>
            <DialogDescription>
              You can change your address, phone, and email. Company billing fields are admin-only.
            </DialogDescription>
          </DialogHeader>
          <ClientSelfServiceProfileForm
            initial={initial}
            showCancel
            onCancel={() => setOpen(false)}
            onSuccess={() => {
              setOpen(false);
              router.refresh();
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
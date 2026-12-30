"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import ClientProfileForm from "@/components/admin/forms/ClientProfileForm";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { TableRowActions } from "@/components/admin/tables/TableRowActions";
import { User } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ClientProfileSchema } from "@/lib/FormValidationSchema";
import type { ClientListItem } from "@/types/entities";

interface ClientActionsProps {
  client: ClientListItem;
}

export function ClientActions({ client }: ClientActionsProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const router = useRouter();

  // Convert client to the format expected by ClientProfileForm
  const clientData: ClientProfileSchema = {
    id: client.id,
    userId: client.userId,
    companyName: client.companyName,
    address: client.address,
    vatNumber: client.vatNumber,
  };

  return (
    <>
      <TableRowActions
        label=""
        open={dropdownOpen}
        onOpenChange={setDropdownOpen}
      >
          <DropdownMenuItem
            onClick={() => {
              setEditDialogOpen(true);
            }}
          >
            <User className="mr-2 h-4 w-4" />
            Edit Profile
          </DropdownMenuItem>
      </TableRowActions>
      
      {/* Edit Profile Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Client Profile</DialogTitle>
          </DialogHeader>
          <ClientProfileForm
            data={clientData}
            setOpen={setEditDialogOpen}
            onSuccess={() => {
              setDropdownOpen(false);
              router.refresh();
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}


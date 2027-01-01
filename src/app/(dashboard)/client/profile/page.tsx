import { requireClientProfileId, requirePageActor } from "@/lib/auth/rbac";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft } from "lucide-react";
import { ClientSelfServiceProfileForm } from "@/components/client/ClientSelfServiceProfileForm";

export default async function ClientProfilePage() {
  const actor = await requirePageActor(["client"]);
  const clientProfileId = requireClientProfileId(actor);

  const profile = await prisma.clientProfile.findUnique({
    where: { id: clientProfileId },
    include: {
      user: {
        select: {
          email: true,
          phone: true,
        },
      },
    },
  });

  if (!profile) {
    notFound();
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/client">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to dashboard
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>My profile</CardTitle>
          <CardDescription>
            Update your business address and contact details. Other account fields are read-only here.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ClientSelfServiceProfileForm
            initial={{
              address: profile.address,
              phone: profile.user.phone,
              email: profile.user.email,
              companyName: profile.companyName,
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
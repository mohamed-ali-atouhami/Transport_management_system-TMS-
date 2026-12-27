import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

const dashboardUserSelect = {
  id: true,
  name: true,
  email: true,
  image: true,
} as const;

/** Load driver profile row for dashboards; missing row → account-disabled. */
export async function loadDriverProfileForDashboard(driverProfileId: string) {
  const profile = await prisma.driverProfile.findUnique({
    where: { id: driverProfileId },
    include: {
      user: {
        select: dashboardUserSelect,
      },
    },
  });

  if (!profile) {
    redirect("/account-disabled");
  }

  return profile;
}

/** Load client profile row for dashboards; missing row → account-disabled. */
export async function loadClientProfileForDashboard(clientProfileId: string) {
  const profile = await prisma.clientProfile.findUnique({
    where: { id: clientProfileId },
    include: {
      user: {
        select: dashboardUserSelect,
      },
    },
  });

  if (!profile) {
    redirect("/account-disabled");
  }

  return profile;
}
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { requireDashboardActor } from "@/lib/auth/rbac";

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { role } = await requireDashboardActor();

  return <DashboardShell role={role}>{children}</DashboardShell>;
}
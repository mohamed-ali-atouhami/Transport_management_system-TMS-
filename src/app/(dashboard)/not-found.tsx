import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getActor, getRoleDashboardPath } from "@/lib/auth/rbac";

export default async function DashboardNotFound() {
  const actor = await getActor().catch(() => null);
  const homeHref = actor ? getRoleDashboardPath(actor.role) : "/";

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-sm font-medium text-muted-foreground">404</p>
      <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="max-w-sm text-muted-foreground">
        You do not have access to this resource, or it does not exist.
      </p>
      <Button asChild>
        <Link href={homeHref}>Back to dashboard</Link>
      </Button>
    </div>
  );
}
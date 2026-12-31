import type { ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type RoleProfileSectionCardProps = {
  title: string;
  children: ReactNode;
  className?: string;
};

/** Nested card for driver/client fields inside user invite, assign, and edit forms. */
export function RoleProfileSectionCard({
  title,
  children,
  className,
}: RoleProfileSectionCardProps) {
  return (
    <Card className={cn("border-dashed border-gray-300/50 shadow-none", className)}>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-medium">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">{children}</CardContent>
    </Card>
  );
}
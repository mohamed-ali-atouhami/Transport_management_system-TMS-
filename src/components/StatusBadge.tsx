import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  formatStatusLabel,
  statusShadcnVariant,
  statusTailwindClass,
  type StatusDomain,
} from "@/lib/display/status";

type StatusBadgeProps = {
  domain: StatusDomain;
  value: string;
  /** `tailwind` = colored utility classes on detail pages; `shadcn` = table list variants */
  display?: "tailwind" | "shadcn";
  className?: string;
  children?: ReactNode;
};

export function StatusBadge({
  domain,
  value,
  display = "tailwind",
  className,
  children,
}: StatusBadgeProps) {
  const label = formatStatusLabel(value);

  if (display === "shadcn") {
    return (
      <Badge variant={statusShadcnVariant(domain, value)} className={className}>
        {children}
        {label}
      </Badge>
    );
  }

  return (
    <Badge className={cn(statusTailwindClass(domain, value), className)}>
      {children}
      {label}
    </Badge>
  );
}
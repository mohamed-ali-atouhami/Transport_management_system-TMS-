import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

const toneClasses = {
  blue: "border-sky-500/40 hover:bg-sky-500/10 [&_svg]:text-sky-600 dark:[&_svg]:text-sky-400",
  amber:
    "border-amber-500/40 hover:bg-amber-500/10 [&_svg]:text-amber-600 dark:[&_svg]:text-amber-400",
  green:
    "border-emerald-500/40 hover:bg-emerald-500/10 [&_svg]:text-emerald-600 dark:[&_svg]:text-emerald-400",
  purple:
    "border-violet-500/40 hover:bg-violet-500/10 [&_svg]:text-violet-600 dark:[&_svg]:text-violet-400",
} as const;

export type DetailShortcutTone = keyof typeof toneClasses;

type DetailShortcutLinkProps = {
  href: string;
  tone: DetailShortcutTone;
  children: ReactNode;
  className?: string;
};

export function DetailShortcutLink({
  href,
  tone,
  children,
  className,
}: DetailShortcutLinkProps) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center rounded-md border bg-transparent p-3 text-xs font-medium text-foreground transition-colors",
        toneClasses[tone],
        className
      )}
    >
      {children}
    </Link>
  );
}
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type StatsCardAccent = "blue" | "orange" | "green" | "purple";

const accentToneClasses: Record<
  StatsCardAccent,
  { card: string; icon: string }
> = {
  blue: {
    card: "border-blue-200 bg-gradient-to-br from-blue-50 to-card",
    icon: "bg-gradient-to-br from-blue-500 to-blue-600",
  },
  orange: {
    card: "border-orange-200 bg-gradient-to-br from-orange-50 to-card",
    icon: "bg-gradient-to-br from-orange-500 to-orange-600",
  },
  green: {
    card: "border-green-200 bg-gradient-to-br from-green-50 to-card",
    icon: "bg-gradient-to-br from-green-500 to-green-600",
  },
  purple: {
    card: "border-purple-200 bg-gradient-to-br from-purple-50 to-card",
    icon: "bg-gradient-to-br from-purple-500 to-purple-600",
  },
};

interface StatsCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  description?: string;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  className?: string;
  accent?: StatsCardAccent;
}

export function StatsCard({
  title,
  value,
  icon: Icon,
  description,
  trend,
  className,
  accent,
}: StatsCardProps) {
  const accentClasses = accent ? accentToneClasses[accent] : null;

  return (
    <Card
      className={cn(
        accentClasses ? "border-2 transition-all hover:shadow-lg" : "",
        accentClasses?.card,
        className
      )}
    >
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        {accentClasses ? (
          <div className={cn("rounded-lg p-2", accentClasses.icon)}>
            <Icon className="h-4 w-4 text-white" aria-hidden />
          </div>
        ) : (
          <Icon className="h-4 w-4 text-muted-foreground" aria-hidden />
        )}
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold text-foreground">{value}</div>
        {description &&
          (accent ? (
            <CardDescription className="mt-1 text-xs">{description}</CardDescription>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">{description}</p>
          ))}
        {trend && (
          <p
            className={cn(
              "mt-1 text-xs",
              trend.isPositive ? "text-emerald-600" : "text-destructive"
            )}
          >
            {trend.isPositive ? "+" : ""}
            {trend.value}% from last month
          </p>
        )}
      </CardContent>
    </Card>
  );
}
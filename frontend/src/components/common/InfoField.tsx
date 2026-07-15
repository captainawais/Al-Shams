import * as React from "react";
import { cn } from "@/lib/utils/cn";

/**
 * Label/value pair used in detail panels and profile cards. Renders an em-dash
 * for empty values so detail layouts never collapse or look broken.
 */
export function InfoField({
  label,
  value,
  className,
}: {
  label: string;
  value: React.ReactNode;
  className?: string;
}) {
  const isEmpty = value === null || value === undefined || value === "";
  return (
    <div className={cn("space-y-1", className)}>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <div className="text-sm text-foreground">{isEmpty ? <span className="text-muted-foreground">—</span> : value}</div>
    </div>
  );
}

import * as React from "react";
import { cn } from "@/lib/utils/cn";

interface PageHeaderProps {
  title: React.ReactNode;
  description?: string;
  /** Action buttons rendered on the right (e.g. "New product"). */
  actions?: React.ReactNode;
  /** Optional breadcrumb / eyebrow content above the title. */
  eyebrow?: React.ReactNode;
  className?: string;
}

/**
 * Consistent page title block used at the top of every module screen so
 * headings, descriptions, and primary actions stay visually aligned app-wide.
 */
export function PageHeader({ title, description, actions, eyebrow, className }: PageHeaderProps) {
  return (
    <div className={cn("flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="space-y-1">
        {eyebrow}
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

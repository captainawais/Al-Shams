import * as React from "react";
import { cn } from "@/lib/utils/cn";

export interface TimelineItem {
  id: string | number;
  icon: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  meta?: React.ReactNode;
  /** Tailwind classes for the icon chip (colour by event kind). */
  accentClassName?: string;
}

/**
 * Vertical activity timeline used for party history and audit trails. Purely
 * presentational — callers map their domain events to {@link TimelineItem}.
 */
export function Timeline({ items }: { items: TimelineItem[] }) {
  return (
    <ol className="relative space-y-6">
      {items.map((item, index) => (
        <li key={item.id} className="relative flex gap-4">
          {/* Connector line — omitted on the last item. */}
          {index < items.length - 1 && (
            <span className="absolute left-[15px] top-9 h-[calc(100%+0.5rem)] w-px bg-border" aria-hidden="true" />
          )}
          <div
            className={cn(
              "relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-4 ring-background [&_svg]:size-4",
              item.accentClassName ?? "bg-muted text-muted-foreground"
            )}
          >
            {item.icon}
          </div>
          <div className="min-w-0 flex-1 pb-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-foreground">{item.title}</p>
              {item.meta && <span className="text-xs text-muted-foreground">{item.meta}</span>}
            </div>
            {item.description && <div className="mt-0.5 text-sm text-muted-foreground">{item.description}</div>}
          </div>
        </li>
      ))}
    </ol>
  );
}

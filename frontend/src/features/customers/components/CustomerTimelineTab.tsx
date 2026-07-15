import type { ReactElement } from "react";
import { Banknote, FileText, Flag, RotateCcw, Settings2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/common/EmptyState";
import { Timeline, type TimelineItem } from "@/components/common/Timeline";
import { formatCurrency, formatDateTime } from "@/lib/utils/format";
import { useCustomerLedger } from "@/features/customers/hooks";
import type { LedgerEntryKind } from "@/types/ledger";
import type { ID } from "@/types/common";

/** Visual treatment per event kind, keeping the timeline legible at a glance. */
const KIND_STYLE: Record<LedgerEntryKind, { icon: ReactElement; accent: string }> = {
  invoice: { icon: <FileText />, accent: "bg-info/12 text-info" },
  payment: { icon: <Banknote />, accent: "bg-success/12 text-success" },
  return: { icon: <RotateCcw />, accent: "bg-warning/15 text-warning" },
  opening: { icon: <Flag />, accent: "bg-muted text-muted-foreground" },
  adjustment: { icon: <Settings2 />, accent: "bg-primary/10 text-primary" },
};

/**
 * Chronological activity history for a customer, derived from their ledger
 * events (newest first). When the backend exposes a dedicated activity feed,
 * only the data source below changes — the presentation stays the same.
 */
export function CustomerTimelineTab({ customerId }: { customerId: ID }) {
  const { data, isLoading, isError } = useCustomerLedger(customerId);

  const items: TimelineItem[] = (data?.entries ?? [])
    .slice()
    .reverse()
    .map((entry) => ({
      id: entry.id,
      icon: KIND_STYLE[entry.kind].icon,
      accentClassName: KIND_STYLE[entry.kind].accent,
      title: entry.description,
      meta: formatDateTime(entry.date),
      description: (
        <span>
          <code className="rounded bg-muted px-1 py-0.5 text-xs">{entry.reference}</code>
          {entry.debit > 0 && <> · Billed {formatCurrency(entry.debit)}</>}
          {entry.credit > 0 && <> · Received {formatCurrency(entry.credit)}</>}
          {" · Balance "}
          {formatCurrency(entry.balance)}
        </span>
      ),
    }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Activity timeline</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading && (
          <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        )}
        {isError && <p className="text-sm text-destructive">Failed to load activity.</p>}
        {!isLoading && !isError && items.length === 0 && (
          <EmptyState
            title="No activity yet"
            description="Invoices, payments, and returns will appear here as they happen."
            className="border-0"
          />
        )}
        {!isLoading && items.length > 0 && <Timeline items={items} />}
      </CardContent>
    </Card>
  );
}

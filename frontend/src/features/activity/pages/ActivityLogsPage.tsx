import { Search } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { Pagination } from "@/components/common/Pagination";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useListControls } from "@/hooks/use-list-controls";
import { formatDateTime } from "@/lib/utils/format";
import { useActivityLogs, useAuditLogs } from "@/features/activity/hooks";
import type { ActivityLog, AuditLog } from "@/features/activity/types";

const activityColumns: DataTableColumn<ActivityLog>[] = [
  { id: "when", header: "When", cell: (a) => <span className="whitespace-nowrap">{formatDateTime(a.created_at)}</span> },
  { id: "actor", header: "User", cell: (a) => <span className="font-medium text-foreground">{a.actor}</span> },
  { id: "module", header: "Module", cell: (a) => <Badge variant="secondary">{a.module}</Badge> },
  { id: "description", header: "Activity", cell: (a) => <span className="text-foreground">{a.description}</span> },
  {
    id: "action",
    header: "Action",
    cell: (a) => <code className="rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">{a.action}</code>,
  },
];

const OPERATION_VARIANT: Record<AuditLog["operation"], "success" | "info" | "destructive"> = {
  create: "success",
  update: "info",
  delete: "destructive",
};

const auditColumns: DataTableColumn<AuditLog>[] = [
  { id: "when", header: "When", cell: (a) => <span className="whitespace-nowrap">{formatDateTime(a.created_at)}</span> },
  { id: "actor", header: "User", cell: (a) => <span className="font-medium text-foreground">{a.actor}</span> },
  {
    id: "entity",
    header: "Record",
    cell: (a) => (
      <span className="text-foreground">
        {a.entity} <span className="text-muted-foreground">#{a.entity_id}</span>
      </span>
    ),
  },
  {
    id: "operation",
    header: "Operation",
    cell: (a) => <Badge variant={OPERATION_VARIANT[a.operation]}>{a.operation}</Badge>,
  },
  {
    id: "changes",
    header: "Changes",
    cell: (a) =>
      a.changes.length === 0 ? (
        <span className="text-muted-foreground">—</span>
      ) : (
        <div className="space-y-0.5">
          {a.changes.map((change) => (
            <p key={change.field} className="text-xs">
              <span className="font-medium text-foreground">{change.field}</span>{" "}
              <span className="text-destructive line-through">{change.from ?? "empty"}</span>{" "}
              <span className="text-muted-foreground">→</span>{" "}
              <span className="text-success">{change.to ?? "empty"}</span>
            </p>
          ))}
        </div>
      ),
  },
  { id: "ip", header: "IP", cell: (a) => <span className="text-xs text-muted-foreground">{a.ip_address ?? "—"}</span> },
];

/**
 * Activity and audit trails.
 *
 * Activity is a human-readable feed of what people did; the audit log is the
 * field-level record of what changed. Both are written by the backend and are
 * read-only here — that is precisely what makes them trustworthy.
 */
export default function ActivityLogsPage() {
  const activityControls = useListControls();
  const auditControls = useListControls();
  const activity = useActivityLogs(activityControls.filters);
  const audit = useAuditLogs(auditControls.filters);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity & Audit Logs"
        description="A complete record of who did what, and exactly what changed."
      />

      <Tabs defaultValue="activity">
        <TabsList>
          <TabsTrigger value="activity">Activity</TabsTrigger>
          <TabsTrigger value="audit">Audit trail</TabsTrigger>
        </TabsList>

        <TabsContent value="activity" className="space-y-3">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={activityControls.search}
              onChange={(e) => activityControls.setSearch(e.target.value)}
              placeholder="Search activity or user…"
              className="pl-9"
            />
          </div>

          {activity.isError ? (
            <Card className="p-8 text-center text-sm text-destructive">Failed to load activity.</Card>
          ) : (
            <>
              <DataTable
                columns={activityColumns}
                data={activity.data?.items ?? []}
                loading={activity.isLoading}
                getRowId={(a) => a.id}
                emptyTitle="No activity yet"
                emptyDescription="Actions taken in the system will appear here."
              />
              {activity.data && (
                <Pagination
                  page={activity.data.page}
                  pageSize={activity.data.pageSize}
                  total={activity.data.total}
                  totalPages={activity.data.totalPages}
                  onPageChange={activityControls.setPage}
                />
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="audit" className="space-y-3">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={auditControls.search}
              onChange={(e) => auditControls.setSearch(e.target.value)}
              placeholder="Search record or user…"
              className="pl-9"
            />
          </div>

          {audit.isError ? (
            <Card className="p-8 text-center text-sm text-destructive">Failed to load the audit trail.</Card>
          ) : (
            <>
              <DataTable
                columns={auditColumns}
                data={audit.data?.items ?? []}
                loading={audit.isLoading}
                getRowId={(a) => a.id}
                emptyTitle="No audit records"
                emptyDescription="Data changes will be recorded here automatically."
              />
              {audit.data && (
                <Pagination
                  page={audit.data.page}
                  pageSize={audit.data.pageSize}
                  total={audit.data.total}
                  totalPages={audit.data.totalPages}
                  onPageChange={auditControls.setPage}
                />
              )}
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

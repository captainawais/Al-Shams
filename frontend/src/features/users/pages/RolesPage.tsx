import { Fragment } from "react";
import { Check, Minus, ShieldCheck, Users } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { PERMISSIONS, type Permission } from "@/constants/roles";
import { useRoles } from "@/features/users/hooks";

/** Human labels for each permission code, grouped by the module it governs. */
const PERMISSION_GROUPS: Array<{ group: string; items: Array<{ key: Permission; label: string }> }> = [
  {
    group: "Overview",
    items: [
      { key: PERMISSIONS.DASHBOARD_VIEW, label: "View dashboard" },
      { key: PERMISSIONS.POS_OPERATE, label: "Operate POS" },
    ],
  },
  {
    group: "Catalog & Inventory",
    items: [
      { key: PERMISSIONS.PRODUCT_VIEW, label: "View products" },
      { key: PERMISSIONS.PRODUCT_MANAGE, label: "Manage products" },
      { key: PERMISSIONS.INVENTORY_VIEW, label: "View inventory" },
      { key: PERMISSIONS.INVENTORY_MANAGE, label: "Manage inventory" },
    ],
  },
  {
    group: "Trade",
    items: [
      { key: PERMISSIONS.SALES_VIEW, label: "View sales" },
      { key: PERMISSIONS.SALES_CREATE, label: "Create sales" },
      { key: PERMISSIONS.PURCHASE_VIEW, label: "View purchases" },
      { key: PERMISSIONS.PURCHASE_MANAGE, label: "Manage purchases" },
    ],
  },
  {
    group: "Parties",
    items: [
      { key: PERMISSIONS.CUSTOMER_VIEW, label: "View customers" },
      { key: PERMISSIONS.CUSTOMER_MANAGE, label: "Manage customers" },
      { key: PERMISSIONS.SUPPLIER_VIEW, label: "View suppliers" },
      { key: PERMISSIONS.SUPPLIER_MANAGE, label: "Manage suppliers" },
    ],
  },
  {
    group: "Finance & Admin",
    items: [
      { key: PERMISSIONS.ACCOUNTING_VIEW, label: "View accounting" },
      { key: PERMISSIONS.ACCOUNTING_MANAGE, label: "Manage accounting" },
      { key: PERMISSIONS.REPORT_VIEW, label: "View reports" },
      { key: PERMISSIONS.USER_MANAGE, label: "Manage users" },
      { key: PERMISSIONS.SETTINGS_MANAGE, label: "Manage settings" },
    ],
  },
];

/**
 * Roles & Permissions matrix.
 *
 * Read-only by design: the Django backend is the authority for authorization,
 * and editing grants is a privileged operation we will expose once the API
 * defines it. This screen makes the effective matrix auditable at a glance.
 */
export default function RolesPage() {
  const { data: roles, isLoading, isError, error } = useRoles();

  if (isError) {
    return (
      <Card className="p-8 text-center text-sm text-destructive">
        {error instanceof Error ? error.message : "Failed to load roles."}
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Roles & Permissions"
        description="What each role can access. The backend enforces these rules on every request."
        actions={<Badge variant="secondary">Read-only</Badge>}
      />

      {/* Role summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {isLoading
          ? Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-28 w-full rounded-xl" />)
          : roles?.map((role) => (
              <Card key={role.role}>
                <CardContent className="space-y-2 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <ShieldCheck className="h-4 w-4" />
                      </div>
                      <p className="font-medium text-foreground">{role.label}</p>
                    </div>
                    <Badge variant="secondary" className="gap-1">
                      <Users className="h-3 w-3" /> {role.user_count}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{role.description}</p>
                  <p className="text-xs text-muted-foreground">
                    {role.permissions.length} permission{role.permissions.length === 1 ? "" : "s"} granted
                  </p>
                </CardContent>
              </Card>
            ))}
      </div>

      {/* Permission matrix */}
      <Card>
        <CardHeader>
          <CardTitle>Permission matrix</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-2 p-6">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-8 w-full" />
              ))}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="min-w-[220px]">Permission</TableHead>
                  {roles?.map((role) => (
                    <TableHead key={role.role} className="text-center">{role.label}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {PERMISSION_GROUPS.map((group) => (
                  <Fragment key={group.group}>
                    <TableRow className="hover:bg-transparent">
                      <TableCell
                        colSpan={(roles?.length ?? 0) + 1}
                        className="bg-muted/50 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                      >
                        {group.group}
                      </TableCell>
                    </TableRow>
                    {group.items.map((item) => (
                      <TableRow key={item.key}>
                        <TableCell className="font-medium text-foreground">{item.label}</TableCell>
                        {roles?.map((role) => {
                          const granted = role.permissions.includes(item.key);
                          return (
                            <TableCell key={role.role} className="text-center">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span className="inline-flex">
                                    {granted ? (
                                      <Check className="h-4 w-4 text-success" />
                                    ) : (
                                      <Minus className="h-4 w-4 text-muted-foreground/40" />
                                    )}
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent>
                                  {role.label} {granted ? "can" : "cannot"} {item.label.toLowerCase()}
                                </TooltipContent>
                              </Tooltip>
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    ))}
                  </Fragment>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

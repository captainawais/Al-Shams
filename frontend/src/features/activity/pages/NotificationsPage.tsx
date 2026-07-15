import { AlertTriangle, Bell, CheckCheck, Package, ShoppingCart, Truck, Wallet } from "lucide-react";
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils/cn";
import { formatDateTime } from "@/lib/utils/format";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from "@/features/activity/hooks";
import type { NotificationKind } from "@/features/activity/types";

const KIND_META: Record<NotificationKind, { icon: typeof Bell; accent: string; label: string }> = {
  low_stock: { icon: AlertTriangle, accent: "bg-warning/15 text-warning-foreground dark:text-warning", label: "Stock" },
  payment_due: { icon: Wallet, accent: "bg-destructive/12 text-destructive", label: "Payment" },
  sale: { icon: ShoppingCart, accent: "bg-success/12 text-success", label: "Sale" },
  purchase: { icon: Truck, accent: "bg-info/12 text-info", label: "Purchase" },
  system: { icon: Package, accent: "bg-muted text-muted-foreground", label: "System" },
};

/** In-app notification centre. */
export default function NotificationsPage() {
  const { data, isLoading, isError, error } = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  const unreadCount = data?.filter((n) => !n.read).length ?? 0;

  if (isError) {
    return (
      <Card className="p-8 text-center text-sm text-destructive">
        {error instanceof Error ? error.message : "Failed to load notifications."}
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Stock alerts, payment reminders, and system messages."
        actions={
          unreadCount > 0 && (
            <Button variant="outline" onClick={() => markAllRead.mutate()} loading={markAllRead.isPending}>
              <CheckCheck className="h-4 w-4" /> Mark all read
            </Button>
          )
        }
      />

      {isLoading && (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      )}

      {!isLoading && data?.length === 0 && (
        <EmptyState icon={Bell} title="You're all caught up" description="No notifications right now." />
      )}

      <div className="space-y-2">
        {data?.map((notification) => {
          const meta = KIND_META[notification.kind];
          const Icon = meta.icon;
          return (
            <Card key={notification.id} className={cn(!notification.read && "border-primary/40 bg-primary/[0.03]")}>
              <CardContent className="flex items-start gap-4 p-4">
                <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-lg", meta.accent)}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-foreground">{notification.title}</p>
                    <Badge variant="secondary">{meta.label}</Badge>
                    {!notification.read && <Badge variant="default">New</Badge>}
                  </div>
                  <p className="mt-0.5 text-sm text-muted-foreground">{notification.body}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{formatDateTime(notification.created_at)}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {notification.link && (
                    <Button variant="ghost" size="sm" asChild>
                      <Link to={notification.link}>View</Link>
                    </Button>
                  )}
                  {!notification.read && (
                    <Button variant="ghost" size="sm" onClick={() => markRead.mutate(notification.id)}>
                      Mark read
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

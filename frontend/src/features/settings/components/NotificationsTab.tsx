import { Bell, Save } from "lucide-react";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useUpdateSettings } from "@/features/settings/hooks";
import type { NotificationToggles } from "@/features/settings/types";

/** Mirrors `apps.activity.models.NotificationType` on the backend. */
const NOTIFICATION_TYPES: Array<{ key: string; label: string; description: string }> = [
  { key: "low_stock", label: "Low stock alerts", description: "A product falls at or below its minimum stock level." },
  { key: "payment_due", label: "Payment due", description: "A customer invoice becomes overdue." },
  { key: "inventory_alert", label: "Inventory alerts", description: "Stock adjustments and other inventory events." },
  { key: "system", label: "System notifications", description: "Software updates and account-level messages." },
];

/**
 * Notification category toggles. An absent key means "enabled" — these gate
 * whichever notification-emitting code exists; today that's dormant, so
 * toggling one off has no visible effect until such a feature is built.
 */
export function NotificationsTab({ toggles }: { toggles: NotificationToggles }) {
  const mutation = useUpdateSettings();
  const [localToggles, setLocalToggles] = useState<NotificationToggles>(toggles);
  const isDirty = JSON.stringify(localToggles) !== JSON.stringify(toggles);

  const setToggle = (key: string, value: boolean) => {
    setLocalToggles((prev) => ({ ...prev, [key]: value }));
  };

  const submit = async () => {
    await mutation.mutateAsync({ notifications: { toggles: localToggles } });
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-4 w-4" /> Notification categories
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {NOTIFICATION_TYPES.map((type) => (
            <div
              key={type.key}
              className="flex items-center justify-between rounded-lg border border-border p-3"
            >
              <div className="space-y-0.5">
                <p className="text-sm font-medium text-foreground">{type.label}</p>
                <p className="text-sm text-muted-foreground">{type.description}</p>
              </div>
              <Switch
                checked={localToggles[type.key] ?? true}
                onCheckedChange={(checked) => setToggle(type.key, checked)}
              />
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={submit} loading={mutation.isPending} disabled={!isDirty}>
          <Save className="h-4 w-4" /> Save changes
        </Button>
      </div>
    </div>
  );
}

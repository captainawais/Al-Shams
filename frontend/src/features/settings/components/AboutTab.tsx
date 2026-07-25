import { Database, Info, Mail } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { APP_VERSION } from "@/constants/app";
import { useAbout } from "@/lib/about/useAbout";
import { useDatabaseInfo } from "@/features/settings/hooks";

function formatBytes(bytes: number | null): string {
  if (bytes === null) return "—";
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${(bytes / 1024).toFixed(0)} KB`;
}

/**
 * About Software / Help / Contact Support.
 *
 * The only place the software's own developer/support identity appears —
 * everywhere else in the app shows the customer's own business branding
 * instead (see `useBranding`).
 */
export function AboutTab() {
  const { data: about } = useAbout();
  const { data: dbInfo } = useDatabaseInfo();

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Info className="h-4 w-4" /> About this software
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Product</span>
            <span className="font-medium text-foreground">{about?.product_name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Version</span>
            <span className="font-medium text-foreground">{APP_VERSION}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Developed by</span>
            <span className="font-medium text-foreground">{about?.developed_by}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Powered by</span>
            <span className="font-medium text-foreground">{about?.powered_by}</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="h-4 w-4" /> Contact support
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {about?.support_emails.map((email) => (
            <a
              key={email}
              href={`mailto:${email}`}
              className="block font-medium text-primary hover:underline"
            >
              {email}
            </a>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-4 w-4" /> Database
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Engine</span>
            <span className="font-medium text-foreground">{dbInfo?.engine}</span>
          </div>
          {dbInfo?.size_bytes !== null && dbInfo?.size_bytes !== undefined && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Size on disk</span>
              <span className="font-medium text-foreground">{formatBytes(dbInfo.size_bytes)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-muted-foreground">Django version</span>
            <span className="font-medium text-foreground">{dbInfo?.django_version}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Migrations</span>
            <span className="font-medium text-foreground">
              {dbInfo?.migrations_up_to_date ? "Up to date" : `${dbInfo?.pending_migrations} pending`}
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

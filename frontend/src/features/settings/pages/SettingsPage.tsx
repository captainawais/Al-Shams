import { PageHeader } from "@/components/common/PageHeader";
import { FullScreenLoader } from "@/components/common/FullScreenLoader";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSettings } from "@/features/settings/hooks";
import { CompanySettingsTab } from "@/features/settings/components/CompanySettingsTab";
import { PrinterSettingsTab } from "@/features/settings/components/PrinterSettingsTab";
import { PreferencesTab } from "@/features/settings/components/PreferencesTab";
import { BackupTab } from "@/features/settings/components/BackupTab";
import { AboutTab } from "@/features/settings/components/AboutTab";

/**
 * Settings hub. Each section is its own component with its own form and save
 * action, so a change in one area never risks clobbering another.
 */
export default function SettingsPage() {
  const { data: settings, isLoading, isError, error } = useSettings();

  if (isLoading) return <FullScreenLoader label="Loading settings…" />;

  if (isError || !settings) {
    return (
      <Card className="p-8 text-center text-sm text-destructive">
        {error instanceof Error ? error.message : "Failed to load settings."}
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Company profile, printing, business rules, and backups." />

      <Tabs defaultValue="company">
        <TabsList>
          <TabsTrigger value="company">Business Profile</TabsTrigger>
          <TabsTrigger value="printer">Printing</TabsTrigger>
          <TabsTrigger value="preferences">Business Rules</TabsTrigger>
          <TabsTrigger value="backup">Backup &amp; Restore</TabsTrigger>
          <TabsTrigger value="about">About</TabsTrigger>
        </TabsList>

        <TabsContent value="company">
          <CompanySettingsTab company={settings.company} />
        </TabsContent>
        <TabsContent value="printer">
          <PrinterSettingsTab printer={settings.printer} />
        </TabsContent>
        <TabsContent value="preferences">
          <PreferencesTab preferences={settings.preferences} />
        </TabsContent>
        <TabsContent value="backup">
          <BackupTab backup={settings.backup} />
        </TabsContent>
        <TabsContent value="about">
          <AboutTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

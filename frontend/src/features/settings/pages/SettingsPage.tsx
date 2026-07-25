import { PageHeader } from "@/components/common/PageHeader";
import { FullScreenLoader } from "@/components/common/FullScreenLoader";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSettings } from "@/features/settings/hooks";
import { CompanySettingsTab } from "@/features/settings/components/CompanySettingsTab";
import { PrinterSettingsTab } from "@/features/settings/components/PrinterSettingsTab";
import { PreferencesTab } from "@/features/settings/components/PreferencesTab";
import { PricingConfigTab } from "@/features/settings/components/PricingConfigTab";
import { NumberingTab } from "@/features/settings/components/NumberingTab";
import { NotificationsTab } from "@/features/settings/components/NotificationsTab";
import { EmailSettingsTab } from "@/features/settings/components/EmailSettingsTab";
import { AccountTab } from "@/features/settings/components/AccountTab";
import { ShortcutsTab } from "@/features/settings/components/ShortcutsTab";
import { BackupTab } from "@/features/settings/components/BackupTab";
import { DataTransferTab } from "@/features/settings/components/DataTransferTab";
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
          <TabsTrigger value="account">My Account</TabsTrigger>
          <TabsTrigger value="company">Business Profile</TabsTrigger>
          <TabsTrigger value="printer">Printing</TabsTrigger>
          <TabsTrigger value="preferences">Business Rules</TabsTrigger>
          <TabsTrigger value="pricing">Pricing</TabsTrigger>
          <TabsTrigger value="numbering">Numbering</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="email">Email</TabsTrigger>
          <TabsTrigger value="shortcuts">Keyboard Shortcuts</TabsTrigger>
          <TabsTrigger value="backup">Backup &amp; Restore</TabsTrigger>
          <TabsTrigger value="data-transfer">Import &amp; Export</TabsTrigger>
          <TabsTrigger value="about">About</TabsTrigger>
        </TabsList>

        <TabsContent value="account">
          <AccountTab />
        </TabsContent>
        <TabsContent value="company">
          <CompanySettingsTab company={settings.company} />
        </TabsContent>
        <TabsContent value="printer">
          <PrinterSettingsTab printer={settings.printer} />
        </TabsContent>
        <TabsContent value="preferences">
          <PreferencesTab preferences={settings.preferences} company={settings.company} />
        </TabsContent>
        <TabsContent value="pricing">
          <PricingConfigTab pricing={settings.pricing} />
        </TabsContent>
        <TabsContent value="numbering">
          <NumberingTab numbering={settings.numbering} />
        </TabsContent>
        <TabsContent value="notifications">
          <NotificationsTab toggles={settings.notifications.toggles} />
        </TabsContent>
        <TabsContent value="email">
          <EmailSettingsTab email={settings.email} />
        </TabsContent>
        <TabsContent value="shortcuts">
          <ShortcutsTab />
        </TabsContent>
        <TabsContent value="backup">
          <BackupTab backup={settings.backup} />
        </TabsContent>
        <TabsContent value="data-transfer">
          <DataTransferTab />
        </TabsContent>
        <TabsContent value="about">
          <AboutTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

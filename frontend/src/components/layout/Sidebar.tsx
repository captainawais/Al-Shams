import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Sun, X } from "lucide-react";
import { NAVIGATION } from "@/constants/navigation";
import { useAuth } from "@/features/auth/auth-provider";
import { cn } from "@/lib/utils/cn";
import { APP_TAGLINE, APP_VERSION, PRODUCT_NAME } from "@/constants/app";
import { useBranding } from "@/lib/branding/useBranding";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";

interface SidebarProps {
  /** Mobile drawer open state. */
  open: boolean;
  onClose: () => void;
}

/**
 * Primary navigation. Renders the permission-filtered {@link NAVIGATION} model,
 * highlights the active route, and collapses into a drawer on small screens.
 */
export function Sidebar({ open, onClose }: SidebarProps) {
  const { t } = useTranslation("navigation");
  const { can } = useAuth();
  const { data: branding } = useBranding();
  const brandName = branding?.name?.trim() || PRODUCT_NAME;

  const sections = NAVIGATION.map((section) => ({
    ...section,
    items: section.items.filter((item) => can(item.permission)),
  })).filter((section) => section.items.length > 0);

  return (
    <>
      {/* Mobile backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-sidebar text-sidebar-foreground transition-transform duration-200 lg:static lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Brand */}
        <div className="flex h-16 items-center justify-between gap-2 border-b border-sidebar-border px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-sidebar-accent text-sidebar-accent-foreground">
              {branding?.logo_url ? (
                <img src={branding.logo_url} alt="" className="h-full w-full object-cover" />
              ) : (
                <Sun className="h-5 w-5" />
              )}
            </div>
            <div className="leading-tight">
              <p className="truncate text-sm font-semibold text-white">{brandName}</p>
              <p className="text-[11px] text-sidebar-foreground/70">{APP_TAGLINE}</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="text-sidebar-foreground hover:bg-white/10 hover:text-white lg:hidden"
            onClick={onClose}
            aria-label={t("closeMenu")}
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        {/* Navigation */}
        <ScrollArea className="flex-1 px-3 py-4">
          <nav className="space-y-6">
            {sections.map((section) => (
              <div key={section.titleKey}>
                <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/50">
                  {t(`sections.${section.titleKey}`)}
                </p>
                <ul className="space-y-1">
                  {section.items.map((item) => (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.to === "/"}
                        onClick={onClose}
                        className={({ isActive }) =>
                          cn(
                            "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                            isActive
                              ? "bg-sidebar-accent text-sidebar-accent-foreground"
                              : "text-sidebar-foreground/80 hover:bg-white/5 hover:text-white"
                          )
                        }
                      >
                        <item.icon className="h-[18px] w-[18px] shrink-0" />
                        <span className="truncate">{t(`items.${item.labelKey}`)}</span>
                        {item.badge && (
                          <span className="ml-auto rounded-full bg-sidebar-accent px-2 py-0.5 text-[10px] font-semibold text-sidebar-accent-foreground">
                            {item.badge}
                          </span>
                        )}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </ScrollArea>

        <div className="border-t border-sidebar-border p-4">
          <p className="text-[11px] text-sidebar-foreground/50">
            v{APP_VERSION} · © {new Date().getFullYear()} {brandName}
          </p>
        </div>
      </aside>
    </>
  );
}

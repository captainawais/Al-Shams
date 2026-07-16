import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { LucideIcon } from "lucide-react";
import { PackagePlus, ScanBarcode, Truck, UserPlus, Wallet } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/features/auth/auth-provider";
import { PERMISSIONS, type Permission } from "@/constants/roles";
import { paths } from "@/app/router/paths";
import { cn } from "@/lib/utils/cn";

interface QuickAction {
  labelKey: string;
  descriptionKey: string;
  to: string;
  icon: LucideIcon;
  accent: string;
  permission?: Permission;
}

/**
 * The handful of things a shopkeeper does dozens of times a day, one click from
 * the dashboard. Filtered by permission so a cashier isn't shown actions they
 * cannot complete.
 */
const ACTIONS: QuickAction[] = [
  {
    labelKey: "newSale",
    descriptionKey: "newSaleDescription",
    to: paths.pos,
    icon: ScanBarcode,
    accent: "bg-primary/10 text-primary",
    permission: PERMISSIONS.POS_OPERATE,
  },
  {
    labelKey: "newPurchase",
    descriptionKey: "newPurchaseDescription",
    to: paths.purchaseNew,
    icon: Truck,
    accent: "bg-info/12 text-info",
    permission: PERMISSIONS.PURCHASE_MANAGE,
  },
  {
    labelKey: "addProduct",
    descriptionKey: "addProductDescription",
    to: paths.products,
    icon: PackagePlus,
    accent: "bg-success/12 text-success",
    permission: PERMISSIONS.PRODUCT_MANAGE,
  },
  {
    labelKey: "addCustomer",
    descriptionKey: "addCustomerDescription",
    to: paths.customers,
    icon: UserPlus,
    accent: "bg-warning/15 text-warning-foreground dark:text-warning",
    permission: PERMISSIONS.CUSTOMER_MANAGE,
  },
  {
    labelKey: "recordExpense",
    descriptionKey: "recordExpenseDescription",
    to: paths.expenses,
    icon: Wallet,
    accent: "bg-destructive/12 text-destructive",
    permission: PERMISSIONS.ACCOUNTING_VIEW,
  },
];

export function QuickActions() {
  const { t } = useTranslation("dashboard");
  const { can } = useAuth();
  const visible = ACTIONS.filter((action) => can(action.permission));

  if (visible.length === 0) return null;

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {visible.map((action) => (
        <Link key={action.labelKey} to={action.to} className="focus-visible:outline-none">
          <Card className="h-full transition-all hover:border-primary hover:shadow-md">
            <CardContent className="flex flex-col gap-2 p-4">
              <div className={cn("flex h-9 w-9 items-center justify-center rounded-lg", action.accent)}>
                <action.icon className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">{t(`quickActions.${action.labelKey}`)}</p>
                <p className="text-xs text-muted-foreground">{t(`quickActions.${action.descriptionKey}`)}</p>
              </div>
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  );
}

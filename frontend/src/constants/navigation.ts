import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  ScanBarcode,
  Package,
  Layers,
  Tag,
  Ruler,
  Warehouse,
  Building2,
  ArrowLeftRight,
  ShoppingCart,
  Undo2,
  Truck,
  Users,
  Contact,
  BookOpen,
  Receipt,
  TrendingUp,
  BarChart3,
  UserCog,
  ShieldCheck,
  History,
  Settings,
  FileEdit,
} from "lucide-react";
import { paths } from "@/app/router/paths";
import { PERMISSIONS, type Permission } from "./roles";

/** A single navigable item in the sidebar. */
export interface NavItem {
  /** Key into the "navigation" i18n namespace's `items` map — never a raw label. */
  labelKey: string;
  to: string;
  icon: LucideIcon;
  /** Permission required to see this item; omit for always-visible. */
  permission?: Permission;
  /** Optional badge (e.g. "New", or a live count key resolved elsewhere). */
  badge?: string;
}

/** A titled group of navigation items. */
export interface NavSection {
  /** Key into the "navigation" i18n namespace's `sections` map. */
  titleKey: string;
  items: NavItem[];
}

/**
 * The full navigation model. The Sidebar renders this and filters items by the
 * current user's permissions, so adding a module means adding one entry here.
 * Labels are translation keys, resolved at render time, so the sidebar is
 * always in the user's chosen language with no separate localized copy to
 * keep in sync.
 */
export const NAVIGATION: NavSection[] = [
  {
    titleKey: "overview",
    items: [
      { labelKey: "dashboard", to: paths.dashboard, icon: LayoutDashboard, permission: PERMISSIONS.DASHBOARD_VIEW },
      { labelKey: "pos", to: paths.pos, icon: ScanBarcode, permission: PERMISSIONS.POS_OPERATE },
    ],
  },
  {
    titleKey: "catalog",
    items: [
      { labelKey: "products", to: paths.products, icon: Package, permission: PERMISSIONS.PRODUCT_VIEW },
      { labelKey: "categories", to: paths.categories, icon: Layers, permission: PERMISSIONS.PRODUCT_VIEW },
      { labelKey: "brands", to: paths.brands, icon: Tag, permission: PERMISSIONS.PRODUCT_VIEW },
      { labelKey: "units", to: paths.units, icon: Ruler, permission: PERMISSIONS.PRODUCT_VIEW },
    ],
  },
  {
    titleKey: "inventory",
    items: [
      { labelKey: "stock", to: paths.inventory, icon: Warehouse, permission: PERMISSIONS.INVENTORY_VIEW },
      { labelKey: "movements", to: paths.stockAdjustments, icon: ArrowLeftRight, permission: PERMISSIONS.INVENTORY_VIEW },
      { labelKey: "warehouses", to: paths.warehouses, icon: Building2, permission: PERMISSIONS.INVENTORY_MANAGE },
    ],
  },
  {
    titleKey: "trade",
    items: [
      { labelKey: "sales", to: paths.sales, icon: ShoppingCart, permission: PERMISSIONS.SALES_VIEW },
      { labelKey: "salesReturns", to: paths.salesReturns, icon: Undo2, permission: PERMISSIONS.SALES_VIEW },
      { labelKey: "purchases", to: paths.purchases, icon: Truck, permission: PERMISSIONS.PURCHASE_VIEW },
      { labelKey: "purchaseReturns", to: paths.purchaseReturns, icon: Undo2, permission: PERMISSIONS.PURCHASE_VIEW },
    ],
  },
  {
    titleKey: "parties",
    items: [
      { labelKey: "customers", to: paths.customers, icon: Users, permission: PERMISSIONS.CUSTOMER_VIEW },
      { labelKey: "suppliers", to: paths.suppliers, icon: Contact, permission: PERMISSIONS.SUPPLIER_VIEW },
    ],
  },
  {
    titleKey: "finance",
    items: [
      { labelKey: "cashBook", to: paths.accounting, icon: BookOpen, permission: PERMISSIONS.ACCOUNTING_VIEW },
      { labelKey: "expenses", to: paths.expenses, icon: Receipt, permission: PERMISSIONS.ACCOUNTING_VIEW },
      { labelKey: "income", to: paths.income, icon: TrendingUp, permission: PERMISSIONS.ACCOUNTING_VIEW },
      { labelKey: "reports", to: paths.reports, icon: BarChart3, permission: PERMISSIONS.REPORT_VIEW },
    ],
  },
  {
    titleKey: "administration",
    items: [
      { labelKey: "users", to: paths.users, icon: UserCog, permission: PERMISSIONS.USER_MANAGE },
      { labelKey: "roles", to: paths.roles, icon: ShieldCheck, permission: PERMISSIONS.USER_MANAGE },
      { labelKey: "activityLogs", to: paths.activityLogs, icon: History, permission: PERMISSIONS.USER_MANAGE },
      { labelKey: "settings", to: paths.settings, icon: Settings, permission: PERMISSIONS.SETTINGS_MANAGE },
      {
        labelKey: "invoiceDesigner",
        to: paths.invoiceDesigner,
        icon: FileEdit,
        permission: PERMISSIONS.SETTINGS_MANAGE,
      },
    ],
  },
];

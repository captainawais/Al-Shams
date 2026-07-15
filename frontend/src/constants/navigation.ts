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
} from "lucide-react";
import { paths } from "@/app/router/paths";
import { PERMISSIONS, type Permission } from "./roles";

/** A single navigable item in the sidebar. */
export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  /** Permission required to see this item; omit for always-visible. */
  permission?: Permission;
  /** Optional badge (e.g. "New", or a live count key resolved elsewhere). */
  badge?: string;
}

/** A titled group of navigation items. */
export interface NavSection {
  title: string;
  items: NavItem[];
}

/**
 * The full navigation model. The Sidebar renders this and filters items by the
 * current user's permissions, so adding a module means adding one entry here.
 */
export const NAVIGATION: NavSection[] = [
  {
    title: "Overview",
    items: [
      { label: "Dashboard", to: paths.dashboard, icon: LayoutDashboard, permission: PERMISSIONS.DASHBOARD_VIEW },
      { label: "Point of Sale", to: paths.pos, icon: ScanBarcode, permission: PERMISSIONS.POS_OPERATE },
    ],
  },
  {
    title: "Catalog",
    items: [
      { label: "Products", to: paths.products, icon: Package, permission: PERMISSIONS.PRODUCT_VIEW },
      { label: "Categories", to: paths.categories, icon: Layers, permission: PERMISSIONS.PRODUCT_VIEW },
      { label: "Brands", to: paths.brands, icon: Tag, permission: PERMISSIONS.PRODUCT_VIEW },
      { label: "Units", to: paths.units, icon: Ruler, permission: PERMISSIONS.PRODUCT_VIEW },
    ],
  },
  {
    title: "Inventory",
    items: [
      { label: "Stock", to: paths.inventory, icon: Warehouse, permission: PERMISSIONS.INVENTORY_VIEW },
      { label: "Movements", to: paths.stockAdjustments, icon: ArrowLeftRight, permission: PERMISSIONS.INVENTORY_VIEW },
      { label: "Warehouses", to: paths.warehouses, icon: Building2, permission: PERMISSIONS.INVENTORY_MANAGE },
    ],
  },
  {
    title: "Trade",
    items: [
      { label: "Sales", to: paths.sales, icon: ShoppingCart, permission: PERMISSIONS.SALES_VIEW },
      { label: "Sales Returns", to: paths.salesReturns, icon: Undo2, permission: PERMISSIONS.SALES_VIEW },
      { label: "Purchases", to: paths.purchases, icon: Truck, permission: PERMISSIONS.PURCHASE_VIEW },
      { label: "Purchase Returns", to: paths.purchaseReturns, icon: Undo2, permission: PERMISSIONS.PURCHASE_VIEW },
    ],
  },
  {
    title: "Parties",
    items: [
      { label: "Customers", to: paths.customers, icon: Users, permission: PERMISSIONS.CUSTOMER_VIEW },
      { label: "Suppliers", to: paths.suppliers, icon: Contact, permission: PERMISSIONS.SUPPLIER_VIEW },
    ],
  },
  {
    title: "Finance",
    items: [
      { label: "Cash Book", to: paths.accounting, icon: BookOpen, permission: PERMISSIONS.ACCOUNTING_VIEW },
      { label: "Expenses", to: paths.expenses, icon: Receipt, permission: PERMISSIONS.ACCOUNTING_VIEW },
      { label: "Income", to: paths.income, icon: TrendingUp, permission: PERMISSIONS.ACCOUNTING_VIEW },
      { label: "Reports", to: paths.reports, icon: BarChart3, permission: PERMISSIONS.REPORT_VIEW },
    ],
  },
  {
    title: "Administration",
    items: [
      { label: "Users", to: paths.users, icon: UserCog, permission: PERMISSIONS.USER_MANAGE },
      { label: "Roles & Permissions", to: paths.roles, icon: ShieldCheck, permission: PERMISSIONS.USER_MANAGE },
      { label: "Activity & Audit", to: paths.activityLogs, icon: History, permission: PERMISSIONS.USER_MANAGE },
      { label: "Settings", to: paths.settings, icon: Settings, permission: PERMISSIONS.SETTINGS_MANAGE },
    ],
  },
];

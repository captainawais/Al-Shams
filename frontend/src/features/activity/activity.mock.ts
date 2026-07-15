import type { Page } from "@/lib/api/types";
import type { MockListParams } from "@/lib/api/mock-store";
import type { ActivityLog, AppNotification, AuditLog } from "./types";

/** Dev mocks for notifications, activity, and audit trails. */

const NOTIFICATIONS: AppNotification[] = [
  { id: 1, kind: "low_stock", title: "Chana Daal is low", body: "Only 4 bags left — minimum is 10.", created_at: "2026-07-15T08:30:00Z", read: false, link: "/inventory" },
  { id: 2, kind: "payment_due", title: "Al-Madina Traders overdue", body: "Rs 326,400 outstanding past 30 days.", created_at: "2026-07-15T08:00:00Z", read: false, link: "/customers/3" },
  { id: 3, kind: "low_stock", title: "Basmati Rice (loose) out of stock", body: "Reorder to avoid lost sales.", created_at: "2026-07-14T18:10:00Z", read: false, link: "/inventory" },
  { id: 4, kind: "sale", title: "Large sale recorded", body: "INV-24815 for Rs 124,400 to Al-Madina Traders.", created_at: "2026-07-13T17:05:00Z", read: true, link: "/sales/invoice/3" },
  { id: 5, kind: "purchase", title: "Purchase received", body: "PO-3390 from Sona Rice Mills added 20 bags.", created_at: "2026-07-14T09:12:00Z", read: true, link: "/purchases/order/1" },
  { id: 6, kind: "system", title: "Backup completed", body: "Automatic backup finished successfully (18.8 MB).", created_at: "2026-07-15T02:00:00Z", read: true, link: "/settings" },
];

const ACTIVITY: ActivityLog[] = [
  { id: 1, created_at: "2026-07-15T09:47:00Z", actor: "Usman Ali", action: "sale.create", description: "Completed sale INV-24818 for Rs 7,600 (Walk-in)", module: "Sales" },
  { id: 2, created_at: "2026-07-14T11:40:00Z", actor: "Usman Ali", action: "sale.create", description: "Completed sale INV-24817 for Rs 48,200 (Karachi General Store)", module: "Sales" },
  { id: 3, created_at: "2026-07-14T09:12:00Z", actor: "Bilal Ahmed", action: "purchase.create", description: "Recorded purchase PO-3390 from Sona Rice Mills", module: "Purchases" },
  { id: 4, created_at: "2026-07-13T16:22:00Z", actor: "Haji Muhammad Shams", action: "stock.adjust", description: "Removed 3 kg of Red Chilli Powder (water damage)", module: "Inventory" },
  { id: 5, created_at: "2026-07-13T10:05:00Z", actor: "Fatima Noor", action: "expense.create", description: "Recorded expense: K-Electric bill — June (Rs 32,500)", module: "Accounting" },
  { id: 6, created_at: "2026-07-12T15:30:00Z", actor: "Bilal Ahmed", action: "product.update", description: "Updated retail price of Sona Basmati Rice", module: "Products" },
  { id: 7, created_at: "2026-07-12T09:00:00Z", actor: "Haji Muhammad Shams", action: "customer.update", description: "Blocked customer New Sabzi Mandi Shop (over credit limit)", module: "Customers" },
  { id: 8, created_at: "2026-07-11T14:48:00Z", actor: "Bilal Ahmed", action: "sales_return.create", description: "Processed return SR-0091 for Rs 18,400", module: "Sales" },
];

const AUDIT: AuditLog[] = [
  { id: 1, created_at: "2026-07-12T15:30:00Z", actor: "Bilal Ahmed", entity: "Product", entity_id: 1, operation: "update", changes: [{ field: "retail_price", from: "7400", to: "7600" }], ip_address: "192.168.1.24" },
  { id: 2, created_at: "2026-07-12T09:00:00Z", actor: "Haji Muhammad Shams", entity: "Customer", entity_id: 4, operation: "update", changes: [{ field: "status", from: "active", to: "blocked" }, { field: "notes", from: null, to: "Watch credit limit." }], ip_address: "192.168.1.10" },
  { id: 3, created_at: "2026-07-13T16:22:00Z", actor: "Haji Muhammad Shams", entity: "StockMovement", entity_id: 4, operation: "create", changes: [], ip_address: "192.168.1.10" },
  { id: 4, created_at: "2026-07-10T11:15:00Z", actor: "Fatima Noor", entity: "Expense", entity_id: 4, operation: "update", changes: [{ field: "amount", from: "180000", to: "185000" }], ip_address: "192.168.1.31" },
  { id: 5, created_at: "2026-07-09T13:40:00Z", actor: "Bilal Ahmed", entity: "Product", entity_id: 9, operation: "delete", changes: [], ip_address: "192.168.1.24" },
  { id: 6, created_at: "2026-07-08T10:20:00Z", actor: "Haji Muhammad Shams", entity: "User", entity_id: 6, operation: "create", changes: [], ip_address: "192.168.1.10" },
];

function delay<T>(value: T, ms = 300): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

function paginate<T>(rows: T[], params: MockListParams): Page<T> {
  const page = Number(params.page ?? 1);
  const pageSize = Number(params.pageSize ?? 10);
  const start = (page - 1) * pageSize;
  return {
    items: rows.slice(start, start + pageSize),
    total: rows.length,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(rows.length / pageSize)),
  };
}

export const activityMock = {
  listNotifications: (): Promise<AppNotification[]> => delay(NOTIFICATIONS),

  markRead(id: number | string): Promise<void> {
    const target = NOTIFICATIONS.find((n) => String(n.id) === String(id));
    if (target) target.read = true;
    return delay(undefined, 150);
  },

  markAllRead(): Promise<void> {
    NOTIFICATIONS.forEach((n) => (n.read = true));
    return delay(undefined, 200);
  },

  listActivity(params: MockListParams): Promise<Page<ActivityLog>> {
    const search = String(params.search ?? "").trim().toLowerCase();
    const rows = ACTIVITY.filter((a) => {
      const matchesSearch =
        !search || a.description.toLowerCase().includes(search) || a.actor.toLowerCase().includes(search);
      const matchesModule = !params.module || a.module === params.module;
      return matchesSearch && matchesModule;
    });
    return delay(paginate(rows, params));
  },

  listAudit(params: MockListParams): Promise<Page<AuditLog>> {
    const search = String(params.search ?? "").trim().toLowerCase();
    const rows = AUDIT.filter((a) => {
      const matchesSearch =
        !search || a.entity.toLowerCase().includes(search) || a.actor.toLowerCase().includes(search);
      const matchesOperation = !params.operation || a.operation === params.operation;
      return matchesSearch && matchesOperation;
    });
    return delay(paginate(rows, params));
  },
};

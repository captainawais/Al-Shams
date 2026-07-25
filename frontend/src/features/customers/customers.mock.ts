import { createMockStore, mockAudit } from "@/lib/api/mock-store";
import { ApiError } from "@/lib/api/api-error";
import type { ID } from "@/types/common";
import type { LedgerEntry } from "@/types/ledger";
import type { Customer, CustomerInput, CustomerLedger, CustomerSummary } from "./types";

/** Dev mock store + ledger generator for customers. Only used with env.useMocks. */

function code(n: number): string {
  return `CUST-${String(n).padStart(4, "0")}`;
}

const SEED: Customer[] = [
  { id: 1, customer_code: code(1), customer_type: "regular", segment: "wholesale", name: "Muhammad Aslam", business_name: "Karachi General Store", phone: "+92 300 2345671", whatsapp: "+92 300 2345671", email: "aslam@kgs.pk", cnic: "42101-1234567-1", address: "Shop 12, Jodia Bazar", city: "Karachi", notes: "Buys in bulk weekly.", credit_limit: 500000, outstanding_balance: 148200, status: "active", tags: ["Wholesale"], blocked_reason: null, avatar_url: null, registration_date: "2024-03-11T00:00:00Z", ...mockAudit() },
  { id: 2, customer_code: code(2), customer_type: "regular", segment: "retail", name: "Fatima Bibi", business_name: null, phone: "+92 321 9988776", whatsapp: null, email: null, cnic: null, address: "House 5, Gulshan", city: "Karachi", notes: null, credit_limit: 20000, outstanding_balance: 0, status: "active", tags: [], blocked_reason: null, avatar_url: null, registration_date: "2025-01-20T00:00:00Z", ...mockAudit() },
  { id: 3, customer_code: code(3), customer_type: "regular", segment: "vip", name: "Haji Yousuf", business_name: "Al-Madina Traders", phone: "+92 333 4455667", whatsapp: "+92 333 4455667", email: "yousuf@almadina.pk", cnic: "35202-7654321-9", address: "Main Market, Faisalabad", city: "Faisalabad", notes: "Priority customer.", credit_limit: 1000000, outstanding_balance: 326400, status: "active", tags: ["VIP", "High Value"], blocked_reason: null, avatar_url: null, registration_date: "2023-08-02T00:00:00Z", ...mockAudit() },
  { id: 4, customer_code: code(4), customer_type: "regular", segment: "credit", name: "Naveed Ahmed", business_name: "New Sabzi Mandi Shop", phone: "+92 301 1122334", whatsapp: null, email: null, cnic: "61101-1112223-4", address: "Sabzi Mandi", city: "Lahore", notes: "Watch credit limit.", credit_limit: 150000, outstanding_balance: 172500, status: "blocked", tags: ["Late Payment"], blocked_reason: "Repeatedly over credit limit", avatar_url: null, registration_date: "2024-11-15T00:00:00Z", ...mockAudit() },
  { id: 5, customer_code: code(5), customer_type: "walk_in", segment: "retail", name: "Walk-in Customer", business_name: null, phone: null, whatsapp: null, email: null, cnic: null, address: null, city: null, notes: null, credit_limit: 0, outstanding_balance: 0, status: "active", tags: [], blocked_reason: null, avatar_url: null, registration_date: "2025-06-01T00:00:00Z", ...mockAudit() },
  { id: 6, customer_code: code(6), customer_type: "regular", segment: "wholesale", name: "Imran Khan", business_name: "Imran Kiryana", phone: "+92 345 6677889", whatsapp: "+92 345 6677889", email: null, cnic: null, address: "Blue Area", city: "Islamabad", notes: null, credit_limit: 300000, outstanding_balance: 54000, status: "active", tags: [], blocked_reason: null, avatar_url: null, registration_date: "2025-02-28T00:00:00Z", ...mockAudit() },
];

export const customerStore = createMockStore<Customer, CustomerInput>({
  seed: SEED,
  searchFields: ["name", "business_name", "phone", "customer_code", "city"],
  extraFilter: (customer, params) => {
    if (params.customer_type && customer.customer_type !== params.customer_type) return false;
    if (params.segment && customer.segment !== params.segment) return false;
    if (params.status && customer.status !== params.status) return false;
    return true;
  },
  makeEntity: (input, id) => ({
    id,
    customer_code: code(id),
    customer_type: input.customer_type,
    segment: input.segment,
    name: input.name,
    business_name: input.business_name ?? null,
    phone: input.phone ?? null,
    whatsapp: input.whatsapp ?? null,
    email: input.email ?? null,
    cnic: input.cnic ?? null,
    address: input.address ?? null,
    city: input.city ?? null,
    notes: input.notes ?? null,
    credit_limit: input.credit_limit,
    outstanding_balance: 0,
    status: "active",
    tags: input.tags ?? [],
    blocked_reason: input.blocked_reason ?? null,
    avatar_url: null,
    registration_date: new Date().toISOString(),
    ...mockAudit(),
  }),
  applyUpdate: (entity, input) => ({
    ...entity,
    ...input,
    business_name: input.business_name ?? entity.business_name,
    updated_at: new Date().toISOString(),
  }),
});

/** Deterministically synthesise a ledger for a customer based on their balance. */
export function buildCustomerLedger(customerId: ID): Promise<CustomerLedger> {
  const customer = customerStore.raw().find((c) => String(c.id) === String(customerId));
  const closing = customer?.outstanding_balance ?? 0;

  const seedEntries: Array<Omit<LedgerEntry, "balance">> = [
    { id: 1, date: "2026-06-01T00:00:00Z", reference: "OPENING", description: "Opening balance", debit: 0, credit: 0, kind: "opening" },
    { id: 2, date: "2026-06-08T00:00:00Z", reference: "INV-24710", description: "Sale invoice", debit: 96000, credit: 0, kind: "invoice" },
    { id: 3, date: "2026-06-15T00:00:00Z", reference: "RCPT-1180", description: "Cash received", debit: 0, credit: 60000, kind: "payment" },
    { id: 4, date: "2026-06-24T00:00:00Z", reference: "INV-24788", description: "Sale invoice", debit: 132000, credit: 0, kind: "invoice" },
    { id: 5, date: "2026-07-02T00:00:00Z", reference: "SR-0091", description: "Sales return", debit: 0, credit: 18400, kind: "return" },
    { id: 6, date: "2026-07-10T00:00:00Z", reference: "RCPT-1233", description: "Bank transfer received", debit: 0, credit: 41000, kind: "payment" },
  ];

  // Derive an opening balance so the running total lands on the current balance.
  const netMovement = seedEntries.reduce((sum, e) => sum + e.debit - e.credit, 0);
  const opening = Math.max(0, closing - netMovement);

  let running = opening;
  const entries: LedgerEntry[] = seedEntries.map((entry) => {
    if (entry.kind === "opening") {
      return { ...entry, debit: opening, balance: opening };
    }
    running += entry.debit - entry.credit;
    return { ...entry, balance: running };
  });

  const totalDebit = entries.reduce((s, e) => s + e.debit, 0);
  const totalCredit = entries.reduce((s, e) => s + e.credit, 0);

  return new Promise((resolve) =>
    setTimeout(
      () =>
        resolve({
          party_id: customerId,
          opening_balance: opening,
          closing_balance: running,
          total_debit: totalDebit,
          total_credit: totalCredit,
          entries,
        }),
      350
    )
  );
}

/** Synthesise analytics figures from the same seeded ledger used by `buildCustomerLedger`. */
export function buildCustomerSummary(customerId: ID): Promise<CustomerSummary> {
  const customer = customerStore.raw().find((c) => String(c.id) === String(customerId));
  return buildCustomerLedger(customerId).then((ledger) => {
    const invoices = ledger.entries.filter((e) => e.kind === "invoice");
    const payments = ledger.entries.filter((e) => e.kind === "payment");
    const totalPurchases = invoices.reduce((s, e) => s + e.debit, 0);
    return {
      total_purchases: totalPurchases,
      total_paid: payments.reduce((s, e) => s + e.credit, 0),
      invoice_count: invoices.length,
      average_sale: invoices.length ? Math.round(totalPurchases / invoices.length) : 0,
      last_purchase_date: invoices.length ? invoices[invoices.length - 1].date : null,
      last_payment_date: payments.length ? payments[payments.length - 1].date : null,
      outstanding_balance: customer?.outstanding_balance ?? 0,
    };
  });
}

/** Merge `sourceId` into `targetId`: sums balances, deactivates the source. */
export function mergeCustomer(targetId: ID, sourceId: ID): Promise<Customer> {
  const rows = customerStore.raw();
  const target = rows.find((c) => String(c.id) === String(targetId));
  const source = rows.find((c) => String(c.id) === String(sourceId));
  if (!target || !source) {
    return Promise.reject(new ApiError({ message: "Customer not found.", status: 404, code: "not_found" }));
  }
  if (String(target.id) === String(source.id)) {
    return Promise.reject(
      new ApiError({ message: "Cannot merge a customer into itself.", status: 400, code: "merge_same_customer" })
    );
  }
  target.outstanding_balance += source.outstanding_balance;
  source.outstanding_balance = 0;
  source.is_active = false;
  return new Promise((resolve) => setTimeout(() => resolve({ ...target }), 400));
}

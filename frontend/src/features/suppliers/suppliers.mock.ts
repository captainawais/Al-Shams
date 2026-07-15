import { createMockStore, mockAudit } from "@/lib/api/mock-store";
import type { ID } from "@/types/common";
import type { LedgerEntry } from "@/types/ledger";
import type { Supplier, SupplierInput, SupplierLedger } from "./types";

/** Dev mock store + ledger generator for suppliers. Only used with env.useMocks. */

function code(n: number): string {
  return `SUP-${String(n).padStart(4, "0")}`;
}

const SEED: Supplier[] = [
  { id: 1, supplier_code: code(1), name: "Sona Rice Mills", business_name: "Sona Rice Mills (Pvt) Ltd", contact_person: "Tariq Mehmood", phone: "+92 300 8811223", whatsapp: "+92 300 8811223", email: "sales@sonarice.pk", tax_number: "1234567-8", address: "Industrial Estate", city: "Sheikhupura", notes: "Primary basmati supplier.", outstanding_payable: 186400, payment_terms_days: 30, status: "active", registration_date: "2023-05-14T00:00:00Z", ...mockAudit() },
  { id: 2, supplier_code: code(2), name: "Sunridge Foods", business_name: "Sunridge Foods (Pvt) Ltd", contact_person: "Amir Sohail", phone: "+92 321 4455661", whatsapp: null, email: "orders@sunridge.pk", tax_number: "7654321-0", address: "Korangi Industrial Area", city: "Karachi", notes: null, outstanding_payable: 92300, payment_terms_days: 15, status: "active", registration_date: "2024-01-09T00:00:00Z", ...mockAudit() },
  { id: 3, supplier_code: code(3), name: "Dalda Foods", business_name: "Dalda Foods Limited", contact_person: "Sana Iqbal", phone: "+92 333 7788990", whatsapp: "+92 333 7788990", email: "distribution@dalda.pk", tax_number: "2233445-6", address: "SITE Area", city: "Karachi", notes: "Monthly settlement.", outstanding_payable: 111050, payment_terms_days: 30, status: "active", registration_date: "2023-11-22T00:00:00Z", ...mockAudit() },
  { id: 4, supplier_code: code(4), name: "National Foods", business_name: "National Foods Limited", contact_person: "Kashif Raza", phone: "+92 345 1122998", whatsapp: null, email: null, tax_number: null, address: "Liaquatabad", city: "Karachi", notes: null, outstanding_payable: 0, payment_terms_days: 7, status: "active", registration_date: "2025-03-30T00:00:00Z", ...mockAudit() },
  { id: 5, supplier_code: code(5), name: "Punjab Daal Traders", business_name: null, contact_person: "Rana Saleem", phone: "+92 301 5566778", whatsapp: null, email: null, tax_number: null, address: "Grain Market", city: "Lahore", notes: "Cash on delivery only.", outstanding_payable: 0, payment_terms_days: 0, status: "inactive", registration_date: "2024-07-18T00:00:00Z", ...mockAudit() },
];

export const supplierStore = createMockStore<Supplier, SupplierInput>({
  seed: SEED,
  searchFields: ["name", "business_name", "phone", "supplier_code", "city", "contact_person"],
  extraFilter: (supplier, params) => {
    if (params.status && supplier.status !== params.status) return false;
    return true;
  },
  makeEntity: (input, id) => ({
    id,
    supplier_code: code(id),
    name: input.name,
    business_name: input.business_name ?? null,
    contact_person: input.contact_person ?? null,
    phone: input.phone ?? null,
    whatsapp: input.whatsapp ?? null,
    email: input.email ?? null,
    tax_number: input.tax_number ?? null,
    address: input.address ?? null,
    city: input.city ?? null,
    notes: input.notes ?? null,
    outstanding_payable: 0,
    payment_terms_days: input.payment_terms_days,
    status: "active",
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

/**
 * Synthesise a supplier payable ledger. Note the sign convention is mirrored
 * from the customer ledger: purchases CREDIT the payable, payments DEBIT it.
 */
export function buildSupplierLedger(supplierId: ID): Promise<SupplierLedger> {
  const supplier = supplierStore.raw().find((s) => String(s.id) === String(supplierId));
  const closing = supplier?.outstanding_payable ?? 0;

  const seedEntries: Array<Omit<LedgerEntry, "balance">> = [
    { id: 1, date: "2026-06-01T00:00:00Z", reference: "OPENING", description: "Opening balance", debit: 0, credit: 0, kind: "opening" },
    { id: 2, date: "2026-06-06T00:00:00Z", reference: "PO-3312", description: "Stock purchase", debit: 0, credit: 148000, kind: "invoice" },
    { id: 3, date: "2026-06-18T00:00:00Z", reference: "PV-0442", description: "Payment made", debit: 90000, credit: 0, kind: "payment" },
    { id: 4, date: "2026-06-27T00:00:00Z", reference: "PO-3390", description: "Stock purchase", debit: 0, credit: 121400, kind: "invoice" },
    { id: 5, date: "2026-07-05T00:00:00Z", reference: "PR-0077", description: "Purchase return", debit: 12600, credit: 0, kind: "return" },
    { id: 6, date: "2026-07-12T00:00:00Z", reference: "PV-0489", description: "Bank transfer", debit: 55000, credit: 0, kind: "payment" },
  ];

  // Payable rises with credit and falls with debit.
  const netMovement = seedEntries.reduce((sum, e) => sum + e.credit - e.debit, 0);
  const opening = Math.max(0, closing - netMovement);

  let running = opening;
  const entries: LedgerEntry[] = seedEntries.map((entry) => {
    if (entry.kind === "opening") {
      return { ...entry, credit: opening, balance: opening };
    }
    running += entry.credit - entry.debit;
    return { ...entry, balance: running };
  });

  return new Promise((resolve) =>
    setTimeout(
      () =>
        resolve({
          party_id: supplierId,
          opening_balance: opening,
          closing_balance: running,
          total_debit: entries.reduce((s, e) => s + e.debit, 0),
          total_credit: entries.reduce((s, e) => s + e.credit, 0),
          entries,
        }),
      350
    )
  );
}

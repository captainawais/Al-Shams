import type { InvoicePreviewData } from "./components/InvoicePreview";

/** Canned sample data so the preview is never empty while editing a template. */
export const SAMPLE_PREVIEW_DATA: InvoicePreviewData = {
  business: {
    name: "Al Shams Traders",
    address: "Shop 4, Jodia Bazar, Karachi",
    phone: "+92 300 1234567",
    logoUrl: null,
    taxNumber: "1234567-8",
  },
  customer: { name: "Walk-in Customer", phone: "+92 300 7654321", address: "Karachi", balance: 0 },
  invoice: {
    number: "INV-30001",
    date: new Date().toISOString(),
    cashier: "Owner",
    paymentMethod: "Cash",
    dueDate: new Date().toISOString(),
  },
  lines: [
    { name: "Sona Basmati Rice 40kg", qty: 2, unitPrice: 6500, discount: 0, total: 13000 },
    { name: "Loose Sugar (kg)", qty: 5, unitPrice: 150, discount: 0, total: 750 },
    { name: "Cooking Oil 1L", qty: 3, unitPrice: 550, discount: 50, total: 1600 },
  ],
  totals: { subtotal: 15350, discount: 50, tax: 0, grandTotal: 15300, paid: 15300, balanceDue: 0 },
};

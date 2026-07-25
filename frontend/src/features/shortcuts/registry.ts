import type { ShortcutAction } from "./types";

/**
 * The full set of customizable shortcuts. Modeled on `constants/navigation.ts`'s
 * shape: one flat, declarative list the Settings page and the dispatcher both
 * read from, so adding a shortcut later never means touching the dispatcher.
 *
 * Actions marked `implemented: false` don't have a live handler yet (no
 * "Hold Bill" or "Price Override" feature exists in the app today) — they
 * still appear here so their binding can be reserved and customized ahead of
 * time, and so wiring a real handler later needs no redesign.
 */
export const SHORTCUT_REGISTRY: ShortcutAction[] = [
  // Sales screen (POS)
  { id: "pos.focusProductSearch", label: "Product Search", description: "Focus the product search box.", defaultKey: "F1", scope: "pos", implemented: true },
  { id: "pos.focusCustomerSearch", label: "Customer Search", description: "Focus the customer picker.", defaultKey: "F2", scope: "pos", implemented: true },
  { id: "pos.openPayment", label: "Payment", description: "Open the payment dialog for the current cart.", defaultKey: "F3", scope: "pos", implemented: true },
  { id: "pos.holdBill", label: "Hold Bill", description: "Park the current sale to resume later.", defaultKey: "F4", scope: "pos", implemented: false },
  { id: "pos.newSale", label: "New Sale", description: "Clear the cart and start a fresh sale.", defaultKey: "F5", scope: "pos", implemented: true },
  { id: "pos.print", label: "Print", description: "Print the last completed receipt.", defaultKey: "F6", scope: "pos", implemented: true },
  { id: "pos.receiptPreview", label: "Receipt Preview", description: "Preview the receipt before printing.", defaultKey: "F7", scope: "pos", implemented: false },
  { id: "pos.discount", label: "Discount", description: "Focus the order discount field.", defaultKey: "F8", scope: "pos", implemented: true },
  { id: "pos.priceOverride", label: "Price Override", description: "Manually override a line's price.", defaultKey: "F9", scope: "pos", implemented: false },
  { id: "pos.completeSale", label: "Complete Sale", description: "Open payment and complete the sale.", defaultKey: "F10", scope: "pos", implemented: true },
  { id: "pos.closePopup", label: "Close Popup", description: "Clear the cart or close the open dialog.", defaultKey: "Escape", scope: "pos", implemented: true },

  // Inventory
  { id: "inventory.newProduct", label: "New Product", description: "Open the new product dialog.", defaultKey: "Ctrl+N", scope: "inventory", implemented: true },
  { id: "inventory.editProduct", label: "Edit Product", description: "Edit the selected product.", defaultKey: "Ctrl+E", scope: "inventory", implemented: false },
  { id: "inventory.deleteProduct", label: "Delete Product", description: "Delete the selected product.", defaultKey: "Ctrl+D", scope: "inventory", implemented: false },
  { id: "inventory.saveProduct", label: "Save Product", description: "Save the open product form.", defaultKey: "Ctrl+S", scope: "inventory", implemented: false },
  { id: "inventory.printLabels", label: "Print Labels", description: "Print barcode labels for the selected products.", defaultKey: "Ctrl+P", scope: "inventory", implemented: false },

  // Customer
  { id: "customer.new", label: "New Customer", description: "Go to Customers and add a new one.", defaultKey: "Ctrl+Shift+N", scope: "global", implemented: true },
  { id: "customer.search", label: "Customer Search", description: "Go to the Customers list.", defaultKey: "Ctrl+F", scope: "global", implemented: true },
  { id: "customer.ledger", label: "Customer Ledger", description: "Open the selected customer's ledger.", defaultKey: "Ctrl+L", scope: "global", implemented: false },

  // Reports
  { id: "reports.open", label: "Reports", description: "Go to Reports.", defaultKey: "Ctrl+R", scope: "global", implemented: true },
  { id: "reports.profit", label: "Profit Report (Owner Only)", description: "Go to the profit & loss report.", defaultKey: "Ctrl+Shift+P", scope: "global", implemented: false },

  // Settings
  { id: "settings.open", label: "Settings", description: "Go to Settings.", defaultKey: "Ctrl+,", scope: "global", implemented: true },
  { id: "settings.backup", label: "Backup", description: "Go to Settings → Backup & Restore.", defaultKey: "Ctrl+Shift+B", scope: "global", implemented: true },
  { id: "settings.restore", label: "Restore", description: "Restore from a backup.", defaultKey: "Ctrl+Shift+R", scope: "global", implemented: false },
];

export function findShortcutAction(id: string): ShortcutAction | undefined {
  return SHORTCUT_REGISTRY.find((action) => action.id === id);
}

import { lazy, Suspense } from "react";
import { BrowserRouter, HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { paths } from "./paths";
import { ProtectedRoute } from "./ProtectedRoute";
import { SetupGate } from "./SetupGate";
import { PERMISSIONS } from "@/constants/roles";
import { DashboardLayout } from "@/app/layouts/DashboardLayout";
import { AuthLayout } from "@/app/layouts/AuthLayout";
import { PageLoader } from "@/components/common/PageLoader";
import { useDocumentTitle } from "@/lib/branding/useDocumentTitle";
import { ShortcutProvider } from "@/features/shortcuts/ShortcutProvider";

// Real, code-split feature pages.
const SetupWizardPage = lazy(() => import("@/features/setup/pages/SetupWizardPage"));
const LoginPage = lazy(() => import("@/features/auth/pages/LoginPage"));
const ForgotPasswordPage = lazy(() => import("@/features/auth/pages/ForgotPasswordPage"));
const ForgotUsernamePage = lazy(() => import("@/features/auth/pages/ForgotUsernamePage"));
const ResetPasswordPage = lazy(() => import("@/features/auth/pages/ResetPasswordPage"));
const DashboardPage = lazy(() => import("@/features/dashboard/pages/DashboardPage"));
const ProductsPage = lazy(() => import("@/features/products/pages/ProductsPage"));
const ProductDetailPage = lazy(() => import("@/features/products/pages/ProductDetailPage"));
const CategoriesPage = lazy(() => import("@/features/catalog/pages/CategoriesPage"));
const BrandsPage = lazy(() => import("@/features/catalog/pages/BrandsPage"));
const UnitsPage = lazy(() => import("@/features/catalog/pages/UnitsPage"));
const CustomersPage = lazy(() => import("@/features/customers/pages/CustomersPage"));
const CustomerDetailPage = lazy(() => import("@/features/customers/pages/CustomerDetailPage"));
const SuppliersPage = lazy(() => import("@/features/suppliers/pages/SuppliersPage"));
const SupplierDetailPage = lazy(() => import("@/features/suppliers/pages/SupplierDetailPage"));
const PosPage = lazy(() => import("@/features/pos/pages/PosPage"));
const InventoryPage = lazy(() => import("@/features/inventory/pages/InventoryPage"));
const StockMovementsPage = lazy(() => import("@/features/inventory/pages/StockMovementsPage"));
const WarehousesPage = lazy(() => import("@/features/inventory/pages/WarehousesPage"));
const SalesPage = lazy(() => import("@/features/sales/pages/SalesPage"));
const SaleDetailPage = lazy(() => import("@/features/sales/pages/SaleDetailPage"));
const SalesReturnsPage = lazy(() => import("@/features/sales/pages/SalesReturnsPage"));
const PurchasesPage = lazy(() => import("@/features/purchases/pages/PurchasesPage"));
const PurchaseDetailPage = lazy(() => import("@/features/purchases/pages/PurchaseDetailPage"));
const NewPurchasePage = lazy(() => import("@/features/purchases/pages/NewPurchasePage"));
const PurchaseReturnsPage = lazy(() => import("@/features/purchases/pages/PurchaseReturnsPage"));
const CashBookPage = lazy(() => import("@/features/accounting/pages/CashBookPage"));
const ExpensesPage = lazy(() => import("@/features/accounting/pages/ExpensesPage"));
const IncomePage = lazy(() => import("@/features/accounting/pages/IncomePage"));
const ReportsPage = lazy(() => import("@/features/reports/pages/ReportsPage"));
const UsersPage = lazy(() => import("@/features/users/pages/UsersPage"));
const RolesPage = lazy(() => import("@/features/users/pages/RolesPage"));
const SettingsPage = lazy(() => import("@/features/settings/pages/SettingsPage"));
const InvoiceDesignerListPage = lazy(() => import("@/features/invoice-designer/pages/InvoiceDesignerListPage"));
const InvoiceDesignerEditPage = lazy(() => import("@/features/invoice-designer/pages/InvoiceDesignerEditPage"));
const NotificationsPage = lazy(() => import("@/features/activity/pages/NotificationsPage"));
const ActivityLogsPage = lazy(() => import("@/features/activity/pages/ActivityLogsPage"));
const NotFoundPage = lazy(() => import("@/features/misc/pages/NotFoundPage"));

/**
 * Central route table. Public auth routes sit under {@link AuthLayout}; every
 * business route is wrapped by {@link ProtectedRoute} (optionally with a
 * required permission) inside the {@link DashboardLayout} shell.
 *
 * NOTE: For Electron packaging, swap BrowserRouter for HashRouter — no other
 * change is required because navigation uses the `paths` registry.
 */
// Electron loads the built app from a file:// origin, where BrowserRouter's
// pushState-based routing cannot resolve paths on refresh/relaunch. The
// desktop preload script sets this flag; it is always undefined on the web.
const Router = window.isElectron ? HashRouter : BrowserRouter;

export function AppRouter() {
  useDocumentTitle();

  return (
    <Router>
      <ShortcutProvider>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* First-run wizard gate wraps everything else */}
          <Route element={<SetupGate />}>
            <Route path={paths.setup} element={<SetupWizardPage />} />

            {/* Public */}
            <Route element={<AuthLayout />}>
              <Route path={paths.login} element={<LoginPage />} />
              <Route path={paths.forgotPassword} element={<ForgotPasswordPage />} />
              <Route path={paths.forgotUsername} element={<ForgotUsernamePage />} />
              <Route path={paths.resetPassword} element={<ResetPasswordPage />} />
            </Route>

            {/* Authenticated app */}
            <Route element={<ProtectedRoute />}>
              <Route element={<DashboardLayout />}>
              <Route path={paths.dashboard} element={<DashboardPage />} />
              <Route path={paths.pos} element={<PosPage />} />

              <Route element={<ProtectedRoute permission={PERMISSIONS.PRODUCT_VIEW} />}>
                <Route path={paths.products} element={<ProductsPage />} />
                <Route path={paths.productDetail()} element={<ProductDetailPage />} />
                <Route path={paths.categories} element={<CategoriesPage />} />
                <Route path={paths.brands} element={<BrandsPage />} />
                <Route path={paths.units} element={<UnitsPage />} />
              </Route>

              <Route element={<ProtectedRoute permission={PERMISSIONS.INVENTORY_VIEW} />}>
                <Route path={paths.inventory} element={<InventoryPage />} />
                <Route path={paths.stockAdjustments} element={<StockMovementsPage />} />
                <Route path={paths.warehouses} element={<WarehousesPage />} />
              </Route>

              <Route element={<ProtectedRoute permission={PERMISSIONS.SALES_VIEW} />}>
                <Route path={paths.sales} element={<SalesPage />} />
                <Route path={paths.saleDetail()} element={<SaleDetailPage />} />
                <Route path={paths.salesReturns} element={<SalesReturnsPage />} />
              </Route>

              <Route element={<ProtectedRoute permission={PERMISSIONS.PURCHASE_VIEW} />}>
                <Route path={paths.purchases} element={<PurchasesPage />} />
                <Route path={paths.purchaseDetail()} element={<PurchaseDetailPage />} />
                <Route path={paths.purchaseReturns} element={<PurchaseReturnsPage />} />
                <Route element={<ProtectedRoute permission={PERMISSIONS.PURCHASE_MANAGE} />}>
                  <Route path={paths.purchaseNew} element={<NewPurchasePage />} />
                </Route>
              </Route>

              <Route element={<ProtectedRoute permission={PERMISSIONS.CUSTOMER_VIEW} />}>
                <Route path={paths.customers} element={<CustomersPage />} />
                <Route path={paths.customerDetail()} element={<CustomerDetailPage />} />
              </Route>
              <Route element={<ProtectedRoute permission={PERMISSIONS.SUPPLIER_VIEW} />}>
                <Route path={paths.suppliers} element={<SuppliersPage />} />
                <Route path={paths.supplierDetail()} element={<SupplierDetailPage />} />
              </Route>

              <Route element={<ProtectedRoute permission={PERMISSIONS.ACCOUNTING_VIEW} />}>
                <Route path={paths.accounting} element={<CashBookPage />} />
                <Route path={paths.expenses} element={<ExpensesPage />} />
                <Route path={paths.income} element={<IncomePage />} />
              </Route>
              <Route element={<ProtectedRoute permission={PERMISSIONS.REPORT_VIEW} />}>
                <Route path={paths.reports} element={<ReportsPage />} />
              </Route>

              {/* Available to every signed-in user. */}
              <Route path={paths.notifications} element={<NotificationsPage />} />

              <Route element={<ProtectedRoute permission={PERMISSIONS.USER_MANAGE} />}>
                <Route path={paths.users} element={<UsersPage />} />
                <Route path={paths.roles} element={<RolesPage />} />
                <Route path={paths.activityLogs} element={<ActivityLogsPage />} />
              </Route>
              <Route element={<ProtectedRoute permission={PERMISSIONS.SETTINGS_MANAGE} />}>
                <Route path={paths.settings} element={<SettingsPage />} />
                <Route path={paths.invoiceDesigner} element={<InvoiceDesignerListPage />} />
                <Route path={paths.invoiceDesignerEdit()} element={<InvoiceDesignerEditPage />} />
              </Route>
              </Route>
            </Route>

            <Route path={paths.notFound} element={<NotFoundPage />} />
            <Route path="/index.html" element={<Navigate to={paths.dashboard} replace />} />
          </Route>
        </Routes>
      </Suspense>
      </ShortcutProvider>
    </Router>
  );
}

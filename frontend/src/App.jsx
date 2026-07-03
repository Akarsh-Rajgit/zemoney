import React, { useMemo } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Provider, useSelector } from "react-redux";
import { ThemeProvider, CssBaseline } from "@mui/material";
import { SnackbarProvider } from "notistack";
import { store } from "@/store";
import { lightTheme, darkTheme } from "@/theme";
import MainLayout from "@/components/layout/MainLayout";
import ProtectedRoute from "@/components/auth/ProtectedRoute";

const LoginPage          = React.lazy(()=>import("@/pages/LoginPage"));
const RegisterPage       = React.lazy(()=>import("@/pages/RegisterPage"));
const ForgotPasswordPage = React.lazy(()=>import("@/pages/ForgotPasswordPage"));
const ResetPasswordPage  = React.lazy(()=>import("@/pages/ResetPasswordPage"));
const DashboardPage      = React.lazy(()=>import("@/pages/DashboardPage"));
const CustomersPage      = React.lazy(()=>import("@/pages/CustomersPage"));
const CustomerDetailPage = React.lazy(()=>import("@/pages/CustomerDetailPage"));
const VendorsPage        = React.lazy(()=>import("@/pages/VendorsPage"));
const InvoicesPage       = React.lazy(()=>import("@/pages/InvoicesPage"));
const InvoiceDetailPage  = React.lazy(()=>import("@/pages/InvoiceDetailPage"));
const CreateInvoicePage  = React.lazy(()=>import("@/pages/CreateInvoicePage"));
const PurchaseOrdersPage = React.lazy(()=>import("@/pages/PurchaseOrdersPage"));
const ReportsPage        = React.lazy(()=>import("@/pages/ReportsPage"));
const SettingsPage       = React.lazy(()=>import("@/pages/SettingsPage"));
const NotFoundPage       = React.lazy(()=>import("@/pages/NotFoundPage"));

function ThemedApp() {
  const darkMode = useSelector((s) => s.app.darkMode);
  const theme = useMemo(() => (darkMode ? darkTheme : lightTheme), [darkMode]);
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <SnackbarProvider maxSnack={4} anchorOrigin={{ vertical:"top", horizontal:"right" }} autoHideDuration={4000}>
        <BrowserRouter>
          <React.Suspense fallback={null}>
            <Routes>
              <Route path="/login"            element={<LoginPage />} />
              <Route path="/register"         element={<RegisterPage />} />
              <Route path="/forgot-password"  element={<ForgotPasswordPage />} />
              <Route path="/reset-password"   element={<ResetPasswordPage />} />
              <Route element={<ProtectedRoute><MainLayout /></ProtectedRoute>}>
                <Route index element={<Navigate to="/dashboard" replace />} />
                <Route path="/dashboard"        element={<DashboardPage />} />
                <Route path="/customers"        element={<CustomersPage />} />
                <Route path="/customers/:id"    element={<CustomerDetailPage />} />
                <Route path="/vendors"          element={<VendorsPage />} />
                <Route path="/invoices"         element={<InvoicesPage />} />
                <Route path="/invoices/new"     element={<CreateInvoicePage />} />
                <Route path="/invoices/:id"     element={<InvoiceDetailPage />} />
                <Route path="/purchase-orders"  element={<PurchaseOrdersPage />} />
                <Route path="/reports"          element={<ReportsPage />} />
                <Route path="/settings"         element={<SettingsPage />} />
              </Route>
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </React.Suspense>
        </BrowserRouter>
      </SnackbarProvider>
    </ThemeProvider>
  );
}

export default function App() {
  return <Provider store={store}><ThemedApp /></Provider>;
}

import { Suspense } from "react";
import { Routes, Route } from "react-router-dom";
import ProtectedRoute from "@/routes/ProtectedRoute";
import MainLayout from "@/layouts/MainLayout";
import { lazyWithOfflineFallback } from "@/utils/lazyWithOfflineFallback";

// Lazy load components
const Dashboard = lazyWithOfflineFallback(
  () => import("@/features/dashboard/components/Dashboard"),
);
const SignIn = lazyWithOfflineFallback(
  () => import("@/features/auth/components/SignIn"),
);
const SignUp = lazyWithOfflineFallback(
  () => import("@/features/auth/components/SignUp"),
);
const Transactions = lazyWithOfflineFallback(
  () => import("@/features/transactions/components/Transactions"),
);
const Accounts = lazyWithOfflineFallback(
  () => import("@/features/accounts/components/Accounts"),
);
const Settings = lazyWithOfflineFallback(
  () => import("@/features/settings/components/Settings"),
);
const People = lazyWithOfflineFallback(
  () => import("@/features/settings/components/People"),
);
const Loans = lazyWithOfflineFallback(
  () => import("@/features/loans/components/Loans"),
);
const Categories = lazyWithOfflineFallback(
  () => import("@/features/categories/components/Categories"),
);
const Reports = lazyWithOfflineFallback(
  () => import("@/features/dashboard/components/Reports"),
);
const Budget = lazyWithOfflineFallback(
  () => import("@/features/budget/components/Budget"),
);
const Recurring = lazyWithOfflineFallback(
  () => import("@/features/recurring/components/Recurring"),
);
const Onboarding = lazyWithOfflineFallback(
  () => import("@/features/auth/components/Onboarding"),
);
const NetWorth = lazyWithOfflineFallback(
  () => import("@/features/dashboard/components/NetWorth"),
);
const Zakat = lazyWithOfflineFallback(
  () => import("@/features/zakat/components/Zakat"),
);
const Assets = lazyWithOfflineFallback(
  () => import("@/features/assets/components/Assets"),
);
const FinancialAnalysis = lazyWithOfflineFallback(
  () => import("@/features/dashboard/components/FinancialAnalysis"),
);
const ForgotPassword = lazyWithOfflineFallback(
  () => import("@/features/auth/components/ForgotPassword"),
);
const ResetPassword = lazyWithOfflineFallback(
  () => import("@/features/auth/components/ResetPassword"),
);
const EmailVerification = lazyWithOfflineFallback(
  () => import("@/features/auth/components/EmailVerification"),
);

const SplitDashboard = lazyWithOfflineFallback(
  () => import("@/features/split/components/SplitDashboard"),
);
const EventDetail = lazyWithOfflineFallback(
  () => import("@/features/split/components/EventDetail"),
);

const AdminDashboard = lazyWithOfflineFallback(
  () => import("@/features/admin/components/AdminDashboard"),
);
const AdminUserList = lazyWithOfflineFallback(
  () => import("@/features/admin/components/AdminUserList"),
);

const PageLoader = () => (
  <div className="w-full h-screen flex items-center justify-center bg-background">
    <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
  </div>
);

export default function AppRoutes() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<MainLayout />}>
            <Route index element={<Dashboard />} />
          </Route>
          <Route path="/transactions" element={<MainLayout />}>
            <Route index element={<Transactions />} />
          </Route>
          <Route path="/categories" element={<MainLayout />}>
            <Route index element={<Categories />} />
          </Route>
          <Route path="/accounts" element={<MainLayout />}>
            <Route index element={<Accounts />} />
          </Route>
          <Route path="/settings" element={<MainLayout />}>
            <Route index element={<Settings />} />
          </Route>
          <Route path="/people" element={<MainLayout />}>
            <Route index element={<People />} />
          </Route>
          <Route path="/loans" element={<MainLayout />}>
            <Route index element={<Loans />} />
          </Route>
          <Route path="/reports" element={<MainLayout />}>
            <Route index element={<Reports />} />
          </Route>
          <Route path="/budget" element={<MainLayout />}>
            <Route index element={<Budget />} />
          </Route>
          <Route path="/recurring" element={<MainLayout />}>
            <Route index element={<Recurring />} />
          </Route>
          <Route path="/net-worth" element={<MainLayout />}>
            <Route index element={<NetWorth />} />
          </Route>
          <Route path="/zakat" element={<MainLayout />}>
            <Route index element={<Zakat />} />
          </Route>
          <Route path="/assets" element={<MainLayout />}>
            <Route index element={<Assets />} />
          </Route>
          <Route path="/analysis" element={<MainLayout />}>
            <Route index element={<FinancialAnalysis />} />
          </Route>
          <Route path="/split" element={<MainLayout />}>
            <Route index element={<SplitDashboard />} />
            <Route path=":id" element={<EventDetail />} />
          </Route>
          <Route path="/onboarding" element={<Onboarding />} />
        </Route>

        {/* Admin Routes */}
        <Route element={<ProtectedRoute adminOnly={true} />}>
          <Route path="/admin/dashboard" element={<MainLayout />}>
            <Route index element={<AdminDashboard />} />
          </Route>
          <Route path="/admin/users" element={<MainLayout />}>
            <Route index element={<AdminUserList />} />
          </Route>
        </Route>

        <Route path="/signin" element={<SignIn />} />
        <Route path="/signup" element={<SignUp />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />
        <Route path="/verify-email" element={<EmailVerification />} />
        <Route path="/confirmation/:token" element={<EmailVerification />} />
        <Route path="/" element={<SignIn />} />
      </Routes>
    </Suspense>
  );
}

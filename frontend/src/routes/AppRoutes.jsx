import React, { Suspense, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import ProtectedRoute from '@/routes/ProtectedRoute';
import MainLayout from '@/layouts/MainLayout';

// Lazy load components
const Dashboard = lazy(() => import('@/features/dashboard/components/Dashboard'));
const SignIn = lazy(() => import('@/features/auth/components/SignIn'));
const SignUp = lazy(() => import('@/features/auth/components/SignUp'));
const Transactions = lazy(() => import('@/features/transactions/components/Transactions'));
const Accounts = lazy(() => import('@/features/accounts/components/Accounts'));
const Settings = lazy(() => import('@/features/settings/components/Settings'));
const Loans = lazy(() => import('@/features/loans/components/Loans'));
const Categories = lazy(() => import('@/features/categories/components/Categories'));
const Reports = lazy(() => import('@/features/dashboard/components/Reports'));
const Budget = lazy(() => import('@/features/budget/components/Budget'));
const Recurring = lazy(() => import('@/features/recurring/components/Recurring'));
const Onboarding = lazy(() => import('@/features/auth/components/Onboarding'));
const NetWorth = lazy(() => import('@/features/dashboard/components/NetWorth'));
const Assets = lazy(() => import('@/features/assets/components/Assets'));
const FinancialAnalysis = lazy(() => import('@/features/dashboard/components/FinancialAnalysis'));
const ForgotPassword = lazy(() => import('@/features/auth/components/ForgotPassword'));
const ResetPassword = lazy(() => import('@/features/auth/components/ResetPassword'));
const EmailVerification = lazy(() => import('@/features/auth/components/EmailVerification'));

const SplitDashboard = lazy(() => import('@/features/split/components/SplitDashboard'));
const EventDetail = lazy(() => import('@/features/split/components/EventDetail'));

const AdminDashboard = lazy(() => import('@/features/admin/components/AdminDashboard'));
const AdminUserList = lazy(() => import('@/features/admin/components/AdminUserList'));
const AdminPayments = lazy(() => import('@/features/admin/components/AdminPayments'));
const AdminSettings = lazy(() => import('@/features/admin/components/AdminSettings'));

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
          <Route path="/admin/payments" element={<MainLayout />}>
            <Route index element={<AdminPayments />} />
          </Route>
          <Route path="/admin/settings" element={<MainLayout />}>
            <Route index element={<AdminSettings />} />
          </Route>
        </Route>

        <Route path="/signin" element={<SignIn />} />
        <Route path="/signup" element={<SignUp />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />
        <Route path="/verify-email" element={<EmailVerification />} />
        <Route
          path="/confirmation/:token"
          element={<EmailVerification />}
        />
        <Route path="/" element={<SignIn />} />
      </Routes>
    </Suspense>
  );
}

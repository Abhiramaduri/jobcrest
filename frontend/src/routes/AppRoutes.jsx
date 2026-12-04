import React, { Suspense, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import MainLayout from '../layouts/MainLayout';
import AuthLayout from '../layouts/AuthLayout';
import ProtectedRoute from './ProtectedRoute';
import ErrorBoundary from '../components/common/ErrorBoundary';
import PageSkeleton from '../components/common/Skeleton';

// Public & Auth Pages (code-split per route)
const Home = lazy(() => import('../pages/Home'));
const Jobs = lazy(() => import('../pages/Jobs'));
const JobDetail = lazy(() => import('../pages/JobDetail'));
const Companies = lazy(() => import('../pages/Companies'));
const CompanyDetail = lazy(() => import('../pages/CompanyDetail'));
const Login = lazy(() => import('../pages/Login'));
const Register = lazy(() => import('../pages/Register'));
const ForgotPassword = lazy(() => import('../pages/ForgotPassword'));
const ResetPasswordConfirm = lazy(() => import('../pages/ResetPasswordConfirm'));
const NotFound = lazy(() => import('../pages/NotFound'));

// Job Seeker Pages (never loaded by employers or anonymous visitors)
const Profile = lazy(() => import('../pages/Profile'));
const Applications = lazy(() => import('../pages/Applications'));
const SavedJobs = lazy(() => import('../pages/SavedJobs'));
const Interviews = lazy(() => import('../pages/Interviews'));

// Employer Pages (never loaded by job seekers or anonymous visitors)
const EmployerDashboard = lazy(() => import('../pages/EmployerDashboard'));
const EmployerJobs = lazy(() => import('../pages/EmployerJobs'));
const JobPostWizard = lazy(() => import('../pages/JobPostWizard'));
const EmployerInterviews = lazy(() => import('../pages/EmployerInterviews'));
const EmployerCompany = lazy(() => import('../pages/EmployerCompany'));

export const AppRoutes = () => {
  return (
    <ErrorBoundary>
      <Suspense fallback={<PageSkeleton />}>
        <Routes>
          {/* Public Pages with Main Layout */}
          <Route element={<MainLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/jobs" element={<Jobs />} />
            <Route path="/jobs/:slug" element={<JobDetail />} />
            <Route path="/companies" element={<Companies />} />
            <Route path="/companies/:slug" element={<CompanyDetail />} />

            {/* Job Seeker Protected Routes */}
            <Route
              path="/profile"
              element={
                <ProtectedRoute allowedRoles={['jobseeker']}>
                  <Profile />
                </ProtectedRoute>
              }
            />
            <Route
              path="/applications"
              element={
                <ProtectedRoute allowedRoles={['jobseeker']}>
                  <Applications />
                </ProtectedRoute>
              }
            />
            <Route
              path="/saved-jobs"
              element={
                <ProtectedRoute allowedRoles={['jobseeker']}>
                  <SavedJobs />
                </ProtectedRoute>
              }
            />
            <Route
              path="/interviews"
              element={
                <ProtectedRoute allowedRoles={['jobseeker']}>
                  <Interviews />
                </ProtectedRoute>
              }
            />

            {/* Employer Protected Routes */}
            <Route
              path="/employer/dashboard"
              element={
                <ProtectedRoute allowedRoles={['employer']}>
                  <EmployerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employer/jobs"
              element={
                <ProtectedRoute allowedRoles={['employer']}>
                  <EmployerJobs />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employer/jobs/new"
              element={
                <ProtectedRoute allowedRoles={['employer']}>
                  <JobPostWizard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employer/interviews"
              element={
                <ProtectedRoute allowedRoles={['employer']}>
                  <EmployerInterviews />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employer/company"
              element={
                <ProtectedRoute allowedRoles={['employer']}>
                  <EmployerCompany />
                </ProtectedRoute>
              }
            />

            {/* Catch-all 404 inside MainLayout */}
            <Route path="*" element={<NotFound />} />
          </Route>

          {/* Auth Layout for Login / Register / Password Reset */}
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPasswordConfirm />} />
            <Route path="/reset-password/:uid/:token" element={<ResetPasswordConfirm />} />
          </Route>

          {/* Global Catch-all fallback */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
};

export default AppRoutes;

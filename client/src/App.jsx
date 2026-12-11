import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { Footer, Navbar } from './components/Layout.jsx';
import { LoadingState, ProtectedRoute } from './components/Common.jsx';

import HomePage from './pages/public/HomePage.jsx';
import JobsPage from './pages/public/JobsPage.jsx';
import JobDetailPage from './pages/public/JobDetailPage.jsx';
import { CompaniesPage, CompanyDetailPage } from './pages/public/CompaniesPage.jsx';
import { AboutPage, ContactPage, HelpFaqPage, LegalPage } from './pages/public/InfoPages.jsx';
import { ForgotResetPasswordPage, LoginPage, RegisterPage, VerifyEmailPage } from './pages/auth/AuthPages.jsx';

const StudentDashboard = lazy(() => import('./pages/student/StudentDashboard.jsx'));
const StudentProfilePage = lazy(() => import('./pages/student/StudentProfilePage.jsx'));
const StudentResumesPage = lazy(() => import('./pages/student/StudentResumesPage.jsx'));
const StudentApplicationsPage = lazy(() => import('./pages/student/StudentApplicationsPage.jsx'));
const StudentSavedJobsPage = lazy(() => import('./pages/student/StudentSavedJobsPage.jsx'));
const StudentAiCoachPage = lazy(() => import('./pages/student/StudentAiCoachPage.jsx'));
const NotificationsPage = lazy(() => import('./pages/shared/NotificationsPage.jsx'));
const StudentSettingsPage = lazy(() => import('./pages/student/StudentSettingsPage.jsx'));

const RecruiterDashboard = lazy(() => import('./pages/recruiter/RecruiterDashboard.jsx'));
const CompanyProfilePage = lazy(() => import('./pages/recruiter/CompanyProfilePage.jsx'));
const PostJobPage = lazy(() => import('./pages/recruiter/PostJobPage.jsx'));
const ManageJobsPage = lazy(() => import('./pages/recruiter/ManageJobsPage.jsx'));
const ApplicantsPage = lazy(() => import('./pages/recruiter/ApplicantsPage.jsx'));
const RecruiterAnalyticsPage = lazy(() => import('./pages/recruiter/RecruiterAnalyticsPage.jsx'));

const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard.jsx'));
const AdminUsersPage = lazy(() => import('./pages/admin/AdminUsersPage.jsx'));
const AdminCompaniesPage = lazy(() => import('./pages/admin/AdminCompaniesPage.jsx'));
const AdminJobsPage = lazy(() => import('./pages/admin/AdminJobsPage.jsx'));
const AdminPlatformPage = lazy(() => import('./pages/admin/AdminPlatformPage.jsx'));
const AdminReportsPage = lazy(() => import('./pages/admin/AdminReportsPage.jsx'));
const AdminAuditLogsPage = lazy(() => import('./pages/admin/AdminAuditLogsPage.jsx'));

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <div className="flex min-h-screen flex-col bg-slate-50">
            <Navbar />
            <div className="flex-1">
              <Suspense
                fallback={
                  <div className="mx-auto max-w-5xl px-4 py-12">
                    <LoadingState label="Loading page..." />
                  </div>
                }
              >
                <Routes>
                {/* Public Routes */}
                <Route path="/" element={<HomePage />} />
                <Route path="/jobs" element={<JobsPage />} />
                <Route path="/internships" element={<JobsPage fixedType="internship" />} />
                <Route path="/jobs/:id" element={<JobDetailPage />} />
                <Route path="/companies" element={<CompaniesPage />} />
                <Route path="/companies/:id" element={<CompanyDetailPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/help" element={<HelpFaqPage />} />
                <Route path="/terms" element={<LegalPage type="terms" />} />
                <Route path="/privacy" element={<LegalPage type="privacy" />} />

                {/* Auth Routes */}
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotResetPasswordPage />} />
                <Route path="/verify-email" element={<VerifyEmailPage />} />

                {/* Student Panel */}
                <Route path="/student/dashboard" element={<ProtectedRoute roles={['student']}><StudentDashboard /></ProtectedRoute>} />
                <Route path="/student/profile" element={<ProtectedRoute roles={['student']}><StudentProfilePage /></ProtectedRoute>} />
                <Route path="/student/resumes" element={<ProtectedRoute roles={['student']}><StudentResumesPage /></ProtectedRoute>} />
                <Route path="/student/applications" element={<ProtectedRoute roles={['student']}><StudentApplicationsPage /></ProtectedRoute>} />
                <Route path="/student/saved" element={<ProtectedRoute roles={['student']}><StudentSavedJobsPage /></ProtectedRoute>} />
                <Route path="/student/ai-coach" element={<ProtectedRoute roles={['student']}><StudentAiCoachPage /></ProtectedRoute>} />
                <Route path="/student/notifications" element={<ProtectedRoute roles={['student']}><NotificationsPage role="student" /></ProtectedRoute>} />
                <Route path="/student/settings" element={<ProtectedRoute roles={['student']}><StudentSettingsPage /></ProtectedRoute>} />

                {/* Recruiter Panel */}
                <Route path="/recruiter/dashboard" element={<ProtectedRoute roles={['recruiter']}><RecruiterDashboard /></ProtectedRoute>} />
                <Route path="/recruiter/company" element={<ProtectedRoute roles={['recruiter']}><CompanyProfilePage /></ProtectedRoute>} />
                <Route path="/recruiter/post-job" element={<ProtectedRoute roles={['recruiter']}><PostJobPage /></ProtectedRoute>} />
                <Route path="/recruiter/jobs" element={<ProtectedRoute roles={['recruiter']}><ManageJobsPage /></ProtectedRoute>} />
                <Route path="/recruiter/applicants" element={<ProtectedRoute roles={['recruiter']}><ApplicantsPage /></ProtectedRoute>} />
                <Route path="/recruiter/analytics" element={<ProtectedRoute roles={['recruiter']}><RecruiterAnalyticsPage /></ProtectedRoute>} />
                <Route path="/recruiter/notifications" element={<ProtectedRoute roles={['recruiter']}><NotificationsPage role="recruiter" /></ProtectedRoute>} />

                {/* Admin Panel */}
                <Route path="/admin/dashboard" element={<ProtectedRoute roles={['admin']}><AdminDashboard /></ProtectedRoute>} />
                <Route path="/admin/users" element={<ProtectedRoute roles={['admin']}><AdminUsersPage /></ProtectedRoute>} />
                <Route path="/admin/companies" element={<ProtectedRoute roles={['admin']}><AdminCompaniesPage /></ProtectedRoute>} />
                <Route path="/admin/jobs" element={<ProtectedRoute roles={['admin']}><AdminJobsPage /></ProtectedRoute>} />
                <Route path="/admin/platform" element={<ProtectedRoute roles={['admin']}><AdminPlatformPage /></ProtectedRoute>} />
                <Route path="/admin/reports" element={<ProtectedRoute roles={['admin']}><AdminReportsPage /></ProtectedRoute>} />
                <Route path="/admin/notifications" element={<ProtectedRoute roles={['admin']}><NotificationsPage role="admin" /></ProtectedRoute>} />
                <Route path="/admin/audit-logs" element={<ProtectedRoute roles={['admin']}><AdminAuditLogsPage /></ProtectedRoute>} />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
              </Suspense>
            </div>
            <Footer />
          </div>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

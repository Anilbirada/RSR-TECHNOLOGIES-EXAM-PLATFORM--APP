import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import DashboardLayout from './layouts/DashboardLayout';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import VerifyCertificatePage from './pages/VerifyCertificatePage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import QuestionBankPage from './pages/QuestionBankPage';
import ExamsManagementPage from './pages/ExamsManagementPage';
import InstitutionsUsersPage from './pages/InstitutionsUsersPage';
import AnalyticsReportsPage from './pages/AnalyticsReportsPage';
import AuditSettingsPage from './pages/AuditSettingsPage';
import ExcelImportPage from './pages/ExcelImportPage';
import ControlledExamAdminPage from './pages/ControlledExamAdminPage';
import ControlledExamFlowPage from './pages/ControlledExamFlowPage';
import StudentDashboardPage from './pages/StudentDashboardPage';
import LiveExamPage from './pages/LiveExamPage';
import ExamResultPage from './pages/ExamResultPage';
import {
  StudentHistoryPage,
  StudentAnalyticsPage,
  StudentCertificatesPage,
  StudentProfilePage,
} from './pages/StudentHistoryCertificatesPage';

function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) return <div style={{ padding: 32 }}>Loading session...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) {
    return <Navigate to={user.role === 'student' ? '/student' : '/admin'} replace />;
  }
  return children;
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <div style={{ padding: 32 }}>Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'student') return <Navigate to="/student" replace />;
  if (user.role === 'mentor') return <Navigate to="/mentor" replace />;
  return <Navigate to="/admin" replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/verify-certificate" element={<VerifyCertificatePage />} />

          <Route element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
            {/* Admin & Mentor Routes */}
            <Route path="/admin" element={<ProtectedRoute roles={['super_admin', 'institution_admin']}><AdminDashboardPage /></ProtectedRoute>} />
            <Route path="/mentor" element={<ProtectedRoute roles={['mentor']}><AdminDashboardPage /></ProtectedRoute>} />
            <Route path="/admin/institutions" element={<ProtectedRoute roles={['super_admin', 'institution_admin']}><InstitutionsUsersPage /></ProtectedRoute>} />
            <Route path="/admin/users" element={<ProtectedRoute roles={['super_admin', 'institution_admin', 'mentor']}><InstitutionsUsersPage /></ProtectedRoute>} />
            <Route path="/admin/audit" element={<ProtectedRoute roles={['super_admin']}><AuditSettingsPage /></ProtectedRoute>} />
            <Route path="/admin/control-room" element={<ProtectedRoute roles={['super_admin', 'institution_admin', 'mentor']}><ControlledExamAdminPage /></ProtectedRoute>} />
            <Route path="/questions" element={<ProtectedRoute roles={['super_admin', 'institution_admin', 'mentor']}><QuestionBankPage /></ProtectedRoute>} />
            <Route path="/excel-import" element={<ProtectedRoute roles={['super_admin', 'institution_admin', 'mentor']}><ExcelImportPage /></ProtectedRoute>} />
            <Route path="/exams" element={<ProtectedRoute roles={['super_admin', 'institution_admin', 'mentor']}><ExamsManagementPage /></ProtectedRoute>} />
            <Route path="/analytics" element={<ProtectedRoute roles={['super_admin', 'institution_admin', 'mentor']}><AnalyticsReportsPage /></ProtectedRoute>} />

            {/* Student Routes */}
            <Route path="/student" element={<ProtectedRoute roles={['student']}><StudentDashboardPage /></ProtectedRoute>} />
            <Route path="/student/exams" element={<ProtectedRoute roles={['student']}><StudentDashboardPage /></ProtectedRoute>} />
            <Route path="/student/history" element={<ProtectedRoute roles={['student']}><StudentHistoryPage /></ProtectedRoute>} />
            <Route path="/student/analytics" element={<ProtectedRoute roles={['student']}><StudentAnalyticsPage /></ProtectedRoute>} />
            <Route path="/student/certificates" element={<ProtectedRoute roles={['student']}><StudentCertificatesPage /></ProtectedRoute>} />
            <Route path="/student/profile" element={<ProtectedRoute roles={['student']}><StudentProfilePage /></ProtectedRoute>} />
            <Route path="/student/results/:attemptId" element={<ProtectedRoute roles={['student']}><ExamResultPage /></ProtectedRoute>} />
          </Route>

          <Route
            path="/student/controlled-exam/:examId"
            element={<ProtectedRoute roles={['student']}><ControlledExamFlowPage /></ProtectedRoute>}
          />
          <Route
            path="/student/exam-session/:attemptId"
            element={<ProtectedRoute roles={['student']}><LiveExamPage /></ProtectedRoute>}
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

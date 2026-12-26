import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './features/auth/AuthContext';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import AssessmentsPage from './pages/AssessmentsPage';
import AssessmentFormPage from './pages/AssessmentFormPage';
import AssessmentResultPage from './pages/AssessmentResultPage';
import TeachersPage from './pages/TeachersPage';
import PeriodsPage from './pages/PeriodsPage';
import InstrumentsPage from './pages/InstrumentsPage';
import SettingsPage from './pages/SettingsPage';

function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-gray-500">Memuat...</div>;
  }

  if (!user) return <Navigate to="/login" replace />;

  if (allowedRoles) {
    const allowed = allowedRoles.some(role => {
      if (role === 'admin') return user.isAdmin;
      if (role === 'principal') return user.isPrincipal;
      return false;
    });
    if (!allowed) return <Navigate to="/dashboard" replace />;
  }

  return <Layout>{children}</Layout>;
}

function PublicOnlyRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center text-sm text-gray-500">Memuat...</div>;
  if (user) return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<PublicOnlyRoute><LoginPage /></PublicOnlyRoute>} />

          <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
          <Route path="/assessments" element={<ProtectedRoute><AssessmentsPage /></ProtectedRoute>} />
          <Route path="/assessments/form/:teacherId" element={<ProtectedRoute allowedRoles={['principal']}><AssessmentFormPage /></ProtectedRoute>} />
          <Route path="/assessments/result/:teacherId" element={<ProtectedRoute allowedRoles={['principal']}><AssessmentResultPage /></ProtectedRoute>} />

          <Route path="/teachers" element={<ProtectedRoute allowedRoles={['admin']}><TeachersPage /></ProtectedRoute>} />
          <Route path="/periods" element={<ProtectedRoute allowedRoles={['admin']}><PeriodsPage /></ProtectedRoute>} />
          <Route path="/instruments" element={<ProtectedRoute allowedRoles={['admin']}><InstrumentsPage /></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute allowedRoles={['admin']}><SettingsPage /></ProtectedRoute>} />

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';

import Home from './pages/Home';
import Jobs from './pages/Jobs';
import Register from './pages/Register';
import Login from './pages/Login';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import AuthCallback from './pages/AuthCallback';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';
import ApplicantRoute from './components/ApplicantRoute';
import Tracker from './pages/Tracker';
import JobDetail from './pages/JobDetail';
import Companies from './pages/Companies';
import CompanyPage from './pages/CompanyPage';
import Resume from './pages/Resume';
import Profile from './pages/Profile';
import AdminRoute from './components/AdminRoute';
import AdminDashboard from './pages/admin/AdminDashboard';
import { useKeepBackendWarm } from './hooks/useKeepBackendWarm';

function AppRoutes() {
  useKeepBackendWarm();
  const { pathname } = useLocation();
  const isAdminApp = pathname.startsWith('/admin');

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <Routes>
        <Route
          path="/"
          element={
            <ApplicantRoute>
              <Home />
            </ApplicantRoute>
          }
        />
        <Route
          path="/jobs"
          element={
            <ApplicantRoute>
              <Jobs />
            </ApplicantRoute>
          }
        />
        <Route
          path="/jobs/:id"
          element={
            <ApplicantRoute>
              <JobDetail />
            </ApplicantRoute>
          }
        />
        <Route
          path="/companies"
          element={
            <ApplicantRoute>
              <Companies />
            </ApplicantRoute>
          }
        />
        <Route
          path="/companies/:slug"
          element={
            <ApplicantRoute>
              <CompanyPage />
            </ApplicantRoute>
          }
        />
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />
        <Route path="/auth/callback" element={<AuthCallback />} />
        <Route
          path="/tracker"
          element={
            <ProtectedRoute>
              <ApplicantRoute>
                <Tracker />
              </ApplicantRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/resume"
          element={
            <ProtectedRoute>
              <ApplicantRoute>
                <Resume />
              </ApplicantRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <Profile />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminDashboard />
            </AdminRoute>
          }
        />
        </Routes>
      </main>
      {!isAdminApp ? <Footer /> : null}
    </div>
  );
}

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;

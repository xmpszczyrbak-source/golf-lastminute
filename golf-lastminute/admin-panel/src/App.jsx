import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './store/auth';
import LoginPage    from './pages/Login';
import Dashboard    from './pages/Dashboard';
import OffersPage   from './pages/Offers';
import BookingsPage from './pages/Bookings';
import RulesPage    from './pages/Rules';
import SettingsPage from './pages/Settings';
import './index.css';
import './components/ui/styles.css';

const qc = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 30000, refetchOnWindowFocus: false } } });

function ProtectedRoute({ children }) {
  const { admin, loading } = useAuth();
  if (loading) return <div style={{ minHeight:'100dvh', display:'flex', alignItems:'center', justifyContent:'center' }}><span className="spinner" style={{ width:40, height:40 }} /></div>;
  return admin ? children : <Navigate to="/login" replace />;
}
function PublicRoute({ children }) {
  const { admin } = useAuth();
  return admin ? <Navigate to="/dashboard" replace /> : children;
}

export default function App() {
  return (
    <QueryClientProvider client={qc}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login"     element={<PublicRoute><LoginPage /></PublicRoute>} />
            <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/offers"    element={<ProtectedRoute><OffersPage /></ProtectedRoute>} />
            <Route path="/bookings"  element={<ProtectedRoute><BookingsPage /></ProtectedRoute>} />
            <Route path="/rules"     element={<ProtectedRoute><RulesPage /></ProtectedRoute>} />
            <Route path="/settings"  element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
            <Route path="*"          element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
        <Toaster position="top-right" toastOptions={{ style: { borderRadius:10, fontSize:14, fontFamily:'DM Sans, sans-serif' } }} />
      </AuthProvider>
    </QueryClientProvider>
  );
}

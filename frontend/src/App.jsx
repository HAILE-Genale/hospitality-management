import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { API_BASE } from './api';
import CheckoutPage from './pages/CheckoutPage';
import Login from './components/Login';
import SignUp from './components/SignUp';
import CustomerLogin from './components/CustomerLogin';
import Verify from './components/Verify';
import CustomerHome from './components/CustomerHome';
import StaffPortal from './components/StaffPortal';
import AppLayout from './layouts/AppLayout';
import Dashboard from './components/Dashboard';
import POS from './components/POS';
import Hotel from './components/Hotel';
import Kitchen from './components/Kitchen';
import Delivery from './components/Delivery';
import MyDeliveries from './components/MyDeliveries';
import Reports from './components/Reports';
import Settings from './components/Settings';
import PublicMenu from './components/PublicMenu';
import MenuManager from './components/MenuManager';
import UserManager from './components/UserManager';
import StaffScan from './components/StaffScan';

/* ── Role normalisation ── */
const ROLE_KEYS = {
  'Administrator': 'admin',
  'Manager': 'manager',
  'Cashier': 'cashier',
  'Kitchen': 'kitchen',
  'Driver': 'driver',
};

function normalizeUser(user) {
  if (!user || !user.role) return null;
  return {
    ...user,
    id: user.id,
    name: user.name || user.label,
    email: user.email,
    role: ROLE_KEYS[user.role] || user.role.toLowerCase(),
  };
}

/**
 * ProtectedStaffRoute — only renders children when staff is authenticated.
 * Customers hitting /dashboard, /pos, etc. are redirected to /login.
 * Staff already logged in are never shown the login page again.
 */
function ProtectedStaffRoute({ isAuthenticated, redirectTo = '/login', children }) {
  if (!isAuthenticated) return <Navigate to={redirectTo} replace />;
  return children;
}

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  /* Restore staff session from localStorage on first load */
  useEffect(() => {
    (async () => {
      try {
        const stored = localStorage.getItem('hospitality_auth');
        if (stored) {
          setUser(normalizeUser(JSON.parse(stored)));
          setIsAuthenticated(true);
        }
      } catch { /* ignore */ }
      setChecking(false);
    })();
  }, []);

  /* Verify staff session with the server */
  useEffect(() => {
    if (!isAuthenticated) return;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}?action=me`, { credentials: 'same-origin' });
        if (res.ok) {
          const data = await res.json();
          if (data.user) {
            setUser(normalizeUser(data.user));
            return;
          }
        }
        localStorage.removeItem('hospitality_auth');
        setIsAuthenticated(false);
        setUser(null);
      } catch {
        localStorage.removeItem('hospitality_auth');
        setIsAuthenticated(false);
        setUser(null);
      }
    })();
  }, [isAuthenticated]);

  /* ── Handlers ── */
  const handleLogin = (loggedInUser) => {
    setUser(normalizeUser(loggedInUser));
    setIsAuthenticated(true);
  };

  const handleLogout = async () => {
    try {
      await fetch(`${API_BASE}?action=logout`, { credentials: 'same-origin' });
    } catch { /* ignore */ }
    localStorage.removeItem('hospitality_auth');
    setIsAuthenticated(false);
    setUser(null);
  };

  /* Customer auth is completely independent — staff auth doesn't affect it */
  const handleClientLogin = (customer) => {
    localStorage.setItem('hospitality_client', JSON.stringify(customer));
  };

  /* Loading spinner while checking stored session */
  if (checking) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--background)' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
          <div style={{
            width: 44, height: 44, borderRadius: '50%',
            border: '3px solid rgba(212,175,55,0.2)',
            borderTopColor: 'var(--gold)',
            animation: 'spin 0.8s linear infinite',
          }} />
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          <span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Loading…</span>
        </div>
      </div>
    );
  }

  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Routes>

        {/* ═══════════════════════════════════════════
            CUSTOMER PORTAL — always public, no staff auth required
            Customers never see staff pages.
        ═══════════════════════════════════════════ */}
        <Route path="/" element={isAuthenticated ? <Navigate to="/staff/dashboard" replace /> : <CustomerHome />} />
        <Route path="/menu" element={<PublicMenu onCreateClient={handleClientLogin} />} />

        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/signup" element={<SignUp onLogin={handleClientLogin} />} />
        <Route path="/customer-login" element={<CustomerLogin onLogin={handleClientLogin} />} />
        <Route path="/verify/:type/:no" element={<Verify />} />

        {/* ═══════════════════════════════════════════
            STAFF PORTAL LANDING — public, shows staff info & login CTA
        ═══════════════════════════════════════════ */}
        <Route path="/staff" element={<StaffPortal />} />

        {/* ═══════════════════════════════════════════
            STAFF LOGIN — if already authenticated, skip to dashboard
        ═══════════════════════════════════════════ */}
        <Route
          path="/staff/login"
          element={
            isAuthenticated
              ? <Navigate to="/staff/dashboard" replace />
              : <Login onLogin={handleLogin} />
          }
        />

        {/* ═══════════════════════════════════════════
            STAFF AUTHENTICATED ROUTES — guarded by ProtectedStaffRoute
            Any unauthenticated visitor is sent to /login, not /
            so they land on the staff login page (not the customer home).
        ═══════════════════════════════════════════ */}
        <Route
          path="/staff/*"
          element={
            <ProtectedStaffRoute isAuthenticated={isAuthenticated} redirectTo="/staff/login">
              <AppLayout user={user} onLogout={handleLogout} />
            </ProtectedStaffRoute>
          }
        >
          <Route path="dashboard" element={<Dashboard user={user} />} />
          <Route path="pos" element={<POS />} />
          <Route path="scan" element={<StaffScan />} />
          <Route path="hotel" element={<Hotel user={user} />} />
          <Route path="kitchen" element={<Kitchen />} />
          <Route path="delivery" element={<Delivery user={user} />} />
          <Route path="my-deliveries" element={<MyDeliveries />} />
          <Route path="reports" element={<Reports />} />
          <Route path="menu-manager" element={<MenuManager user={user} />} />
          <Route path="users" element={<UserManager />} />
          <Route path="settings" element={<Settings />} />
        </Route>

        {/* Fallback — unknown routes go to customer home */}
        <Route path="*" element={<Navigate to="/" replace />} />

      </Routes>
    </BrowserRouter>
  );
}

export default App;

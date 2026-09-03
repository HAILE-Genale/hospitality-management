import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { API_BASE } from './api';
import Login from './components/Login';
import SignUp from './components/SignUp';
import CustomerLogin from './components/CustomerLogin';
import Verify from './components/Verify';
import LandingPage from './components/LandingPage';
import AppLayout from './layouts/AppLayout';
import Dashboard from './components/Dashboard';
import POS from './components/POS';
import Hotel from './components/Hotel';
import Kitchen from './components/Kitchen';
import Delivery from './components/Delivery';
import Reports from './components/Reports';
import Settings from './components/Settings';
import PublicMenu from './components/PublicMenu';
import MenuManager from './components/MenuManager';
import UserManager from './components/UserManager';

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

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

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

  const handleClientLogin = (customer) => {
    localStorage.setItem('hospitality_client', JSON.stringify(customer));
  };

  if (checking) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--background)' }}>
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16,
        }}>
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

  if (!isAuthenticated) {
    return (
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/menu" element={<PublicMenu onCreateClient={handleClientLogin} />} />
          <Route path="/signup" element={<SignUp onLogin={handleClientLogin} />} />
          <Route path="/customer-login" element={<CustomerLogin onLogin={handleClientLogin} />} />
          <Route path="/login" element={<Login onLogin={handleLogin} />} />
          <Route path="/verify/:type/:no" element={<Verify />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    );
  }

  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Routes>
        <Route path="/menu" element={<PublicMenu onCreateClient={handleClientLogin} />} />
        <Route path="/" element={<AppLayout user={user} onLogout={handleLogout} />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard user={user} />} />
          <Route path="pos" element={<POS />} />
          <Route path="hotel" element={<Hotel user={user} />} />
          <Route path="kitchen" element={<Kitchen />} />
          <Route path="delivery" element={<Delivery user={user} />} />
          <Route path="reports" element={<Reports />} />
          <Route path="menu-manager" element={<MenuManager user={user} />} />
          <Route path="users" element={<UserManager />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
        <Route path="/login" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;

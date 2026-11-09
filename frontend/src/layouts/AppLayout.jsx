import { useState, useEffect } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  Monitor,
  BedDouble,
  ChefHat,
  Truck,
  Settings,
  LogOut,
  Hotel,
  Bell,
  FileBarChart,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  UtensilsCrossed,
  Users,
  ScanLine,
} from 'lucide-react';
import ScanVerifyButton from '../components/ScanVerifyButton';

const NAV_ITEMS = [
  { to: '/staff/dashboard',    icon: <LayoutDashboard size={18} />, label: 'Dashboard',       roles: null },
  { to: '/staff/pos',          icon: <Monitor size={18} />,         label: 'POS System',      roles: ['admin','manager','cashier'] },
  { to: '/staff/scan',         icon: <ScanLine size={18} />,        label: 'Scan & Verify',   roles: ['admin','manager','cashier'] },
  { to: '/staff/hotel',        icon: <BedDouble size={18} />,       label: 'Hotel Rooms',     roles: ['admin','manager'] },
  { to: '/staff/kitchen',      icon: <ChefHat size={18} />,         label: 'Kitchen Display', roles: ['admin','manager','kitchen'] },
  { to: '/staff/delivery',     icon: <Truck size={18} />,           label: 'Delivery',        roles: ['admin','manager','driver'] },
  { to: '/staff/my-deliveries', icon: <Truck size={18} />,          label: 'My Deliveries',   roles: ['driver'] },
  { to: '/staff/reports',      icon: <FileBarChart size={18} />,    label: 'Reports',         roles: ['admin','manager'] },
  { to: '/staff/menu-manager', icon: <UtensilsCrossed size={18} />, label: 'Menu Manager',    roles: ['admin','manager'] },
];

const SYSTEM_ITEMS = [
  { to: '/staff/users',    icon: <Users size={18} />,    label: 'User Management', roles: ['admin'] },
  { to: '/staff/settings', icon: <Settings size={18} />, label: 'Settings',        roles: ['admin','manager'] },
];

const SidebarItem = ({ to, icon, label, collapsed }) => (
  <NavLink
    to={to}
    title={collapsed ? label : undefined}
    style={({ isActive }) => ({
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      padding: collapsed ? '10px' : '9px 12px',
      justifyContent: collapsed ? 'center' : 'flex-start',
      borderRadius: 8,
      textDecoration: 'none',
      color: isActive ? '#0B0F19' : 'var(--text-secondary)',
      background: isActive
        ? 'linear-gradient(135deg, #D4AF37 0%, #C09B20 100%)'
        : 'transparent',
      fontWeight: isActive ? 700 : 500,
      fontSize: '0.875rem',
      transition: 'all 0.18s ease',
      marginBottom: 2,
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      boxShadow: isActive ? '0 2px 12px rgba(212,175,55,0.35)' : 'none',
      fontFamily: "'Karla', sans-serif",
    })}
  >
    {({ isActive }) => (
      <>
        <span style={{ flexShrink: 0, color: isActive ? '#0B0F19' : 'inherit' }}>{icon}</span>
        {!collapsed && <span>{label}</span>}
      </>
    )}
  </NavLink>
);

const AppLayout = ({ user, onLogout }) => {
  const [collapsed, setCollapsed] = useState(false);
  const [isDark, setIsDark]       = useState(true);

  useEffect(() => {
    const saved = localStorage.getItem('theme');
    if (saved === 'light') {
      setIsDark(false);
      document.documentElement.setAttribute('data-theme', 'light');
    } else {
      // Ensure dark is applied by default
      document.documentElement.removeAttribute('data-theme');
    }
  }, []);

  const toggleTheme = () => {
    if (isDark) {
      document.documentElement.setAttribute('data-theme', 'light');
      localStorage.setItem('theme', 'light');
      setIsDark(false);
    } else {
      document.documentElement.removeAttribute('data-theme');
      localStorage.setItem('theme', 'dark');
      setIsDark(true);
    }
  };

  const canSee = (roles) => !roles || roles.includes(user?.role);
  const initial = user?.name?.charAt(0)?.toUpperCase() || 'U';
  const roleLabel = user?.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : 'User';

  return (
    <div className="app-shell" style={{
      display: 'flex', height: '100dvh', overflow: 'hidden',
      background: 'var(--background)',
    }}>

      {/* ── Sidebar ── */}
      <aside className="app-sidebar" style={{
        width: collapsed ? 60 : 240,
        height: '100%',
        background: 'var(--surface)',
        borderRight: '1px solid var(--surface-border)',
        display: 'flex', flexDirection: 'column',
        transition: 'width 0.22s cubic-bezier(0.22,1,0.36,1)',
        zIndex: 50,
        flexShrink: 0,
        overflow: 'hidden',
      }}>

        {/* Logo */}
        <div style={{
          padding: collapsed ? '14px 10px' : '14px 16px',
          borderBottom: '1px solid var(--surface-border)',
          display: 'flex', alignItems: 'center',
          justifyContent: collapsed ? 'center' : 'space-between',
          gap: 8, minHeight: 60,
        }}>
          {!collapsed && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, overflow: 'hidden' }}>
              <div style={{
                width: 32, height: 32, borderRadius: 8, flexShrink: 0,
                background: 'linear-gradient(135deg, #D4AF37, #C09B20)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 2px 10px rgba(212,175,55,0.4)',
              }}>
                <Hotel size={17} color="#0B0F19" />
              </div>
              <span style={{
                fontFamily: "'Playfair Display SC', serif",
                fontSize: '0.95rem', fontWeight: 700,
                color: 'var(--text-primary)', whiteSpace: 'nowrap',
              }}>
                Hospitality<span style={{ color: 'var(--gold)' }}>Hub</span>
              </span>
            </div>
          )}
          {collapsed && (
            <div style={{
              width: 32, height: 32, borderRadius: 8,
              background: 'linear-gradient(135deg, #D4AF37, #C09B20)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Hotel size={17} color="#0B0F19" />
            </div>
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="btn btn-ghost"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            style={{ padding: 4, flexShrink: 0 }}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>

        {/* Nav */}
        <nav style={{ padding: collapsed ? '12px 8px' : '12px 8px', flexGrow: 1, overflowY: 'auto', overflowX: 'hidden' }}>
          {!collapsed && (
            <div style={{
              fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase',
              color: 'var(--text-muted)', letterSpacing: '0.1em',
              margin: '0 4px 8px', padding: '0 4px',
            }}>
              Menu
            </div>
          )}

          {NAV_ITEMS.map((item) => canSee(item.roles) && (
            <SidebarItem key={item.to} {...item} collapsed={collapsed} />
          ))}

          {canSee(['admin', 'manager']) && (
            <>
              {!collapsed && (
                <div style={{
                  fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase',
                  color: 'var(--text-muted)', letterSpacing: '0.1em',
                  margin: '20px 4px 8px', padding: '0 4px',
                }}>
                  System
                </div>
              )}
              {collapsed && <div style={{ height: 16 }} />}
              {SYSTEM_ITEMS.map((item) => canSee(item.roles) && (
                <SidebarItem key={item.to} {...item} collapsed={collapsed} />
              ))}
            </>
          )}
        </nav>

        {/* User + Logout */}
        <div style={{
          padding: collapsed ? '12px 8px' : '12px 12px',
          borderTop: '1px solid var(--surface-border)',
        }}>
          {/* User info */}
          {!collapsed && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 10,
              padding: '8px 8px 12px',
              marginBottom: 4,
            }}>
              <div style={{
                width: 32, height: 32, borderRadius: 8, flexShrink: 0,
                background: 'linear-gradient(135deg, #D4AF37, #C09B20)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontWeight: 700, fontSize: '0.875rem', color: '#0B0F19',
              }}>
                {initial}
              </div>
              <div style={{ overflow: 'hidden' }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {user?.name || 'User'}
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'capitalize' }}>
                  {roleLabel}
                </div>
              </div>
            </div>
          )}

          <button
            onClick={onLogout}
            className="btn btn-ghost"
            title="Logout"
            style={{
              width: '100%',
              justifyContent: collapsed ? 'center' : 'flex-start',
              padding: collapsed ? '8px' : '8px 10px',
              gap: 8, color: 'var(--danger)',
            }}
          >
            <LogOut size={16} />
            {!collapsed && <span style={{ fontSize: '0.875rem' }}>Logout</span>}
          </button>
        </div>
      </aside>

      {/* ── Main ── */}
      <main className="app-main" style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', overflow: 'auto', minWidth: 0 }}>

        {/* Top Header */}
        <header className="app-topbar" style={{
          background: 'var(--surface)',
          borderBottom: '1px solid var(--surface-border)',
          padding: '0 20px',
          height: 56,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          zIndex: 40, flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {/* Notification dot */}
            <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--gold)', marginRight: 4 }} />
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              {new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {['admin', 'manager', 'cashier', 'driver'].includes(user?.role) && <ScanVerifyButton />}

            {/* Theme toggle */}
            <button
              onClick={toggleTheme}
              className="btn btn-ghost"
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title="Toggle Theme"
              style={{ padding: 8, borderRadius: 8 }}
            >
              {isDark ? <Sun size={17} /> : <Moon size={17} />}
            </button>

            {/* Bell */}
            <button
              className="btn btn-ghost"
              aria-label="Notifications"
              style={{ padding: 8, borderRadius: 8, position: 'relative' }}
            >
              <Bell size={17} />
              <span style={{
                position: 'absolute', top: 6, right: 6,
                width: 7, height: 7, borderRadius: '50%',
                background: 'var(--danger)', border: '1.5px solid var(--surface)',
              }} />
            </button>

            <div style={{ width: 1, height: 20, background: 'var(--surface-border)', margin: '0 4px' }} />

            {/* User avatar */}
            <div className="app-user-chip" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.825rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  {user?.name || 'Administrator'}
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'capitalize' }}>
                  {roleLabel}
                </div>
              </div>
              <div style={{
                width: 34, height: 34, borderRadius: 9,
                background: 'linear-gradient(135deg, #D4AF37, #C09B20)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontWeight: 700, fontSize: '0.875rem', color: '#0B0F19',
                boxShadow: '0 2px 8px rgba(212,175,55,0.35)',
              }}>
                {initial}
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <div className="app-content" style={{ flexGrow: 1, overflowY: 'auto', padding: '20px' }}>
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default AppLayout;

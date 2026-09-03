import { useState, useEffect } from 'react';
import { LogOut, Hotel, Sun, Moon } from 'lucide-react';

const Navbar = ({ user, onLogout }) => {
  const [isLightMode, setIsLightMode] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'light') {
      setIsLightMode(true);
      document.documentElement.setAttribute('data-theme', 'light');
    }
  }, []);

  const toggleTheme = () => {
    if (isLightMode) {
      document.documentElement.removeAttribute('data-theme');
      localStorage.setItem('theme', 'dark');
      setIsLightMode(false);
    } else {
      document.documentElement.setAttribute('data-theme', 'light');
      localStorage.setItem('theme', 'light');
      setIsLightMode(true);
    }
  };

  return (
    <nav style={{ 
      display: 'flex', 
      justifyContent: 'space-between', 
      alignItems: 'center', 
      padding: '8px 24px', 
      backgroundColor: 'var(--surface)',
      borderBottom: '1px solid var(--surface-border)',
      position: 'sticky',
      top: 0,
      zIndex: 100,
      minHeight: '48px'
    }}>
      <div className="flex-center gap-2">
        <div className="flex-center" style={{ 
          backgroundColor: 'var(--primary)',
          padding: '6px',
          borderRadius: '4px'
        }}>
          <Hotel size={16} color="var(--surface)" />
        </div>
        <h1 style={{ fontSize: '1.125rem', fontWeight: '600' }}>
          Hospitality<span className="text-secondary">Hub</span>
        </h1>
      </div>
      
      <div className="flex-center gap-4">
        <button
          onClick={toggleTheme}
          className="btn btn-ghost"
          aria-label={isLightMode ? "Switch to dark mode" : "Switch to light mode"}
          title="Toggle Theme"
          style={{ padding: '6px' }}
        >
          {isLightMode ? <Moon size={18} /> : <Sun size={18} />}
        </button>

        <div className="flex-center gap-2">
          <div className="flex-center" style={{ 
            width: '28px', 
            height: '28px', 
            borderRadius: '50%', 
            backgroundColor: 'var(--surface-border)', 
            fontSize: '12px', 
            fontWeight: '600',
            color: 'var(--text-primary)'
          }}>
            {user?.name?.charAt(0) || 'U'}
          </div>
          <span style={{ fontSize: '0.875rem', fontWeight: '500' }}>{user?.name || 'User'}</span>
        </div>

        <button 
          onClick={onLogout}
          className="btn btn-secondary"
          aria-label="Logout"
        >
          <LogOut size={16} />
          Logout
        </button>
      </div>
    </nav>
  );
};

export default Navbar;


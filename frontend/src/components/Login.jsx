import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogIn, User, Shield, DollarSign, ChefHat, Truck, Lock, Mail, Hotel, ArrowLeft } from 'lucide-react';
import { api } from '../api';

/* ── Demo accounts (FIXED: correct emails for Kitchen & Driver) ── */
const accounts = [
  { email: 'admin@example.com',   label: 'Administrator',    icon: <Shield   size={16} />, color: '#A78BFA' },
  { email: 'manager@example.com', label: 'Branch Manager',   icon: <User     size={16} />, color: '#60A5FA' },
  { email: 'cashier@example.com', label: 'Cashier',          icon: <DollarSign size={16} />, color: '#D4AF37' },
  { email: 'kitchen@example.com', label: 'Kitchen Staff',    icon: <ChefHat  size={16} />, color: '#34D399' },
  { email: 'driver@example.com',  label: 'Delivery Driver',  icon: <Truck    size={16} />, color: '#F472B6' },
];

const Login = ({ onLogin }) => {
  const navigate = useNavigate();
  const [email, setEmail]       = useState('admin@example.com');
  const [password, setPassword] = useState('password');
  const [error, setError]       = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const data = await api.post('auth', { email, password });
      localStorage.setItem('hospitality_auth', JSON.stringify(data.user));
      onLogin(data.user);
    } catch (err) {
      setError(err.message || 'Invalid credentials');
    } finally {
      setIsLoading(false);
    }
  };

  const selectedAccount = accounts.find((a) => a.email === email);

  return (
    <div style={{
      minHeight: '100dvh',
      display: 'flex',
      background: 'var(--background)',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Background decoration */}
      <div style={{
        position: 'absolute', top: '-20%', left: '-10%',
        width: '600px', height: '600px', borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(212,175,55,0.06) 0%, transparent 70%)',
        pointerEvents: 'none',
      }} />
      <div style={{
        position: 'absolute', bottom: '-10%', right: '-5%',
        width: '400px', height: '400px', borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(96,165,250,0.05) 0%, transparent 70%)',
        pointerEvents: 'none',
      }} />

      {/* Left panel – branding */}
      <div style={{
        display: 'none',
        flex: '1',
        background: 'linear-gradient(135deg, #0E1422 0%, #0B0F19 100%)',
        borderRight: '1px solid var(--surface-border)',
        padding: '60px 48px',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
      className="login-panel"
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 60 }}>
            <div style={{
              width: 40, height: 40, borderRadius: 10,
              background: 'linear-gradient(135deg, #D4AF37, #C09B20)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Hotel size={22} color="#0B0F19" />
            </div>
            <span style={{ fontFamily: "'Playfair Display SC', serif", fontSize: '1.2rem', color: '#F0F4FF' }}>
              Hospitality<span style={{ color: '#D4AF37' }}>Hub</span>
            </span>
          </div>
          <h2 style={{
            fontFamily: "'Playfair Display SC', serif",
            fontSize: '2.2rem',
            color: '#F0F4FF',
            lineHeight: 1.2,
            marginBottom: 16,
          }}>
            Manage Your<br /><span style={{ color: '#D4AF37' }}>Empire</span>
          </h2>
          <p style={{ color: '#4A5878', fontSize: '0.95rem', lineHeight: 1.8, maxWidth: 320 }}>
            All-in-one management for your hotel, restaurant, café, bar and delivery operations.
          </p>
        </div>
        <div style={{ color: '#4A5878', fontSize: '0.8rem' }}>
          Hotel • Restaurant • Café • Bar • Club
        </div>
      </div>

      {/* Right panel – form */}
      <div style={{
        flex: 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px 24px',
        position: 'relative',
        zIndex: 1,
      }}>
        <div className="animate-slide-up" style={{ width: '100%', maxWidth: 460 }}>

          {/* Back to Staff Portal */}
          <button
            onClick={() => navigate('/staff')}
            className="btn btn-ghost"
            style={{ marginBottom: 24, padding: '6px 10px', fontSize: '0.8rem', color: 'var(--text-muted)' }}
          >
            <ArrowLeft size={14} /> Back to Staff Portal
          </button>

          {/* Header */}
          <div style={{ marginBottom: 32 }}>
            <div style={{
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              width: 56, height: 56, borderRadius: 14,
              background: 'linear-gradient(135deg, #D4AF37, #C09B20)',
              marginBottom: 20,
              boxShadow: '0 4px 20px rgba(212,175,55,0.4)',
            }}>
              <LogIn size={26} color="#0B0F19" />
            </div>
            <h1 style={{
              fontFamily: "'Playfair Display SC', serif",
              fontSize: '1.75rem',
              marginBottom: 6,
            }}>
              Welcome Back
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Sign in to your HospitalityHub account
            </p>
          </div>

          {/* Error */}
          {error && (
            <div style={{
              background: 'var(--danger-bg)',
              border: '1px solid var(--danger)',
              color: 'var(--danger)',
              padding: '10px 14px',
              borderRadius: 'var(--radius-sm)',
              fontSize: '0.875rem',
              marginBottom: 20,
            }}>
              {error}
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div>
              <label className="form-label" htmlFor="login-email">Email Address</label>
              <div style={{ position: 'relative' }}>
                <Mail size={15} style={{
                  position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
                  color: 'var(--text-muted)', pointerEvents: 'none',
                }} />
                <input
                  id="login-email"
                  type="email"
                  className="input-field"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={{ paddingLeft: 36, height: 44 }}
                  required
                  autoComplete="email"
                />
              </div>
            </div>

            <div>
              <label className="form-label" htmlFor="login-password">Password</label>
              <div style={{ position: 'relative' }}>
                <Lock size={15} style={{
                  position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
                  color: 'var(--text-muted)', pointerEvents: 'none',
                }} />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  className="input-field"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  style={{ paddingLeft: 36, paddingRight: 80, height: 44 }}
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
                    background: 'none', border: 'none', cursor: 'pointer',
                    color: 'var(--text-muted)', fontSize: '0.75rem', fontWeight: 600, padding: '2px 6px',
                  }}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-gold"
              disabled={isLoading}
              style={{ height: 48, fontSize: '0.95rem', marginTop: 4, borderRadius: 8 }}
            >
              {isLoading ? (
                <>
                  <div style={{
                    width: 16, height: 16, borderRadius: '50%',
                    border: '2px solid rgba(0,0,0,0.2)', borderTopColor: '#0B0F19',
                    animation: 'spin 0.7s linear infinite',
                  }} />
                  Authenticating…
                </>
              ) : (
                <>Sign In <LogIn size={16} /></>
              )}
            </button>
          </form>

          {/* Demo accounts */}
          <div style={{ marginTop: 28 }}>
            <div style={{
              display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14,
            }}>
              <div style={{ flex: 1, height: 1, background: 'var(--surface-border)' }} />
              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                Demo Accounts
              </span>
              <div style={{ flex: 1, height: 1, background: 'var(--surface-border)' }} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {accounts.map((acc) => {
                const isSelected = email === acc.email;
                return (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => { setEmail(acc.email); setPassword('password'); }}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 9, padding: '10px 12px',
                      background: isSelected ? `${acc.color}14` : 'var(--surface-2)',
                      border: `1px solid ${isSelected ? acc.color + '50' : 'var(--surface-border)'}`,
                      borderRadius: 8,
                      cursor: 'pointer',
                      transition: 'all 0.18s ease',
                      textAlign: 'left',
                    }}
                  >
                    <div style={{
                      width: 28, height: 28, borderRadius: 6,
                      background: isSelected ? `${acc.color}22` : 'var(--surface-hover)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: isSelected ? acc.color : 'var(--text-muted)',
                      flexShrink: 0,
                      transition: 'all 0.18s',
                    }}>
                      {acc.icon}
                    </div>
                    <span style={{
                      fontSize: '0.78rem', fontWeight: 600,
                      color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
                      lineHeight: 1.2,
                    }}>
                      {acc.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.75rem', marginTop: 12 }}>
              All demo accounts use password: <strong style={{ color: 'var(--text-secondary)' }}>password</strong>
            </p>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @media (min-width: 900px) {
          .login-panel { display: flex !important; }
        }
      `}</style>
    </div>
  );
};

export default Login;

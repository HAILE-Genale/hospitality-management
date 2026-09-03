import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { LogIn, Phone, Lock, ArrowLeft, Menu } from 'lucide-react';
import { api } from '../api';

const CustomerLogin = ({ onLogin }) => {
  const navigate = useNavigate();
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const data = await api.post('client_login', { login, password });
      localStorage.setItem('hospitality_client', JSON.stringify(data.customer));
      if (onLogin) onLogin(data.customer);
      navigate('/menu');
    } catch (err) {
      setError(err.message || 'Invalid phone/email or password');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', background: 'var(--background)', position: 'relative', overflow: 'hidden' }}>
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

      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '32px 24px', position: 'relative', zIndex: 1 }}>
        <div className="animate-slide-up" style={{ width: '100%', maxWidth: 460 }}>
          <button
            onClick={() => navigate('/')}
            className="btn btn-ghost"
            style={{ marginBottom: 24, padding: '6px 10px', fontSize: '0.8rem', color: 'var(--text-muted)' }}
          >
            <ArrowLeft size={14} /> Back to home
          </button>

          <div style={{ marginBottom: 32 }}>
            <div style={{
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              width: 56, height: 56, borderRadius: 14,
              background: 'linear-gradient(135deg, #D4AF37, #C09B20)',
              marginBottom: 20, boxShadow: '0 4px 20px rgba(212,175,55,0.4)',
            }}>
              <LogIn size={26} color="#0B0F19" />
            </div>
            <h1 style={{ fontFamily: "'Playfair Display SC', serif", fontSize: '1.75rem', marginBottom: 6 }}>
              Customer Sign In
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Sign in to order food, book rooms and track your services.
            </p>
          </div>

          {error && (
            <div style={{
              background: 'var(--danger-bg)', border: '1px solid var(--danger)',
              color: 'var(--danger)', padding: '10px 14px', borderRadius: 'var(--radius-sm)',
              fontSize: '0.875rem', marginBottom: 20,
            }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div>
              <label className="form-label" htmlFor="cl-login">Phone or Email</label>
              <div style={{ position: 'relative' }}>
                <Phone size={15} style={{
                  position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
                  color: 'var(--text-muted)', pointerEvents: 'none',
                }} />
                <input
                  id="cl-login" className="input-field" value={login} required
                  onChange={(e) => setLogin(e.target.value)}
                  placeholder="+251..." style={{ paddingLeft: 36, height: 44 }} autoComplete="username"
                />
              </div>
            </div>

            <div>
              <label className="form-label" htmlFor="cl-password">Password</label>
              <div style={{ position: 'relative' }}>
                <Lock size={15} style={{
                  position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
                  color: 'var(--text-muted)', pointerEvents: 'none',
                }} />
                <input
                  id="cl-password" type="password" className="input-field" value={password} required
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••" style={{ paddingLeft: 36, height: 44 }} autoComplete="current-password"
                />
              </div>
            </div>

            <button
              type="submit" className="btn btn-gold" disabled={isLoading}
              style={{ height: 48, fontSize: '0.95rem', marginTop: 4, borderRadius: 8 }}
            >
              {isLoading ? 'Signing in…' : <>Sign In <LogIn size={16} /></>}
            </button>

            <button
              type="button" className="btn btn-secondary"
              style={{ height: 48, fontSize: '0.95rem' }}
              onClick={() => navigate('/menu')}
            >
              <Menu size={16} /> Browse Menu without sign in
            </button>
          </form>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center', marginTop: 24 }}>
            <div style={{ flex: 1, height: 1, background: 'var(--surface-border)' }} />
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>New here?</span>
            <div style={{ flex: 1, height: 1, background: 'var(--surface-border)' }} />
          </div>

          <Link to="/signup" style={{
            display: 'block', textAlign: 'center', marginTop: 16,
            color: 'var(--primary)', fontSize: '0.9rem', fontWeight: 600, textDecoration: 'none',
          }}>
            Create an account
          </Link>
        </div>
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
};

export default CustomerLogin;

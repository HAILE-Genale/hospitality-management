import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { UserPlus, User, Phone, Mail, MapPin, Lock, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { api } from '../api';

const SignUp = ({ onLogin }) => {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', password: '' });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const data = await api.post('register_client', form);
      localStorage.setItem('hospitality_client', JSON.stringify(data.customer));
      if (onLogin) onLogin(data.customer);
      setSuccess(true);
    } catch (err) {
      setError(err.message || 'Sign up failed');
    } finally {
      setIsLoading(false);
    }
  };

  if (success) {
    return (
      <div style={{
        minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'var(--background)', padding: '24px',
      }}>
        <div className="glass-card animate-slide-up" style={{ maxWidth: 480, width: '100%', padding: '48px 36px', textAlign: 'center' }}>
          <div style={{
            width: 72, height: 72, borderRadius: '50%', margin: '0 auto 20px',
            background: 'linear-gradient(135deg,#22c55e,#16a34a)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <CheckCircle2 size={36} color="white" />
          </div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700, margin: '0 0 8px' }}>You&apos;re all set!</h2>
          <p className="text-muted text-sm" style={{ marginBottom: 24 }}>
            Welcome, <strong style={{ color: 'var(--primary)' }}>{form.name}</strong>. Browse our menu to order food or book a room.
          </p>
          <button
            className="btn btn-gold"
            style={{ width: '100%', height: 46, fontSize: '0.95rem' }}
            onClick={() => navigate('/menu')}
          >
            Explore Menu &amp; Services
          </button>
        </div>
      </div>
    );
  }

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
        <div className="animate-slide-up" style={{ width: '100%', maxWidth: 480 }}>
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
              <UserPlus size={26} color="#0B0F19" />
            </div>
            <h1 style={{ fontFamily: "'Playfair Display SC', serif", fontSize: '1.75rem', marginBottom: 6 }}>
              Create Account
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Sign up to order food, book rooms and pay securely via Chapa.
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

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label className="form-label" htmlFor="su-name">Full Name *</label>
              <div style={{ position: 'relative' }}>
                <User size={15} style={{
                  position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
                  color: 'var(--text-muted)', pointerEvents: 'none',
                }} />
                <input
                  id="su-name" className="input-field" value={form.name} required
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Your full name" style={{ paddingLeft: 36, height: 44 }} autoComplete="name"
                />
              </div>
            </div>

            <div>
              <label className="form-label" htmlFor="su-phone">Phone Number *</label>
              <div style={{ position: 'relative' }}>
                <Phone size={15} style={{
                  position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
                  color: 'var(--text-muted)', pointerEvents: 'none',
                }} />
                <input
                  id="su-phone" type="tel" className="input-field" value={form.phone} required
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+251..." style={{ paddingLeft: 36, height: 44 }} autoComplete="tel"
                />
              </div>
            </div>

            <div>
              <label className="form-label" htmlFor="su-email">Email Address</label>
              <div style={{ position: 'relative' }}>
                <Mail size={15} style={{
                  position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
                  color: 'var(--text-muted)', pointerEvents: 'none',
                }} />
                <input
                  id="su-email" type="email" className="input-field" value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="you@example.com" style={{ paddingLeft: 36, height: 44 }} autoComplete="email"
                />
              </div>
            </div>

            <div>
              <label className="form-label" htmlFor="su-address">Delivery Address</label>
              <div style={{ position: 'relative' }}>
                <MapPin size={15} style={{
                  position: 'absolute', left: 12, top: '14px',
                  color: 'var(--text-muted)', pointerEvents: 'none',
                }} />
                <textarea
                  id="su-address" className="input-field" rows="2" value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Your delivery address..." style={{ paddingLeft: 36 }} autoComplete="street-address"
                />
              </div>
            </div>

            <div>
              <label className="form-label" htmlFor="su-password">Password *</label>
              <div style={{ position: 'relative' }}>
                <Lock size={15} style={{
                  position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
                  color: 'var(--text-muted)', pointerEvents: 'none',
                }} />
                <input
                  id="su-password" type="password" className="input-field" value={form.password} required minLength={6}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="At least 6 characters" style={{ paddingLeft: 36, height: 44 }} autoComplete="new-password"
                />
              </div>
            </div>

            <button
              type="submit" className="btn btn-gold" disabled={isLoading}
              style={{ height: 48, fontSize: '0.95rem', marginTop: 4, borderRadius: 8 }}
            >
              {isLoading ? (
                <>
                  <div style={{
                    width: 16, height: 16, borderRadius: '50%',
                    border: '2px solid rgba(0,0,0,0.2)', borderTopColor: '#0B0F19',
                    animation: 'spin 0.7s linear infinite',
                  }} />
                  Signing up…
                </>
              ) : (
                <>Create Account <UserPlus size={16} /></>
              )}
            </button>
          </form>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center', marginTop: 22 }}>
            <div style={{ flex: 1, height: 1, background: 'var(--surface-border)' }} />
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Already have an account?</span>
            <div style={{ flex: 1, height: 1, background: 'var(--surface-border)' }} />
          </div>

          <Link to="/customer-login" style={{
            display: 'block', textAlign: 'center', marginTop: 16,
            color: 'var(--primary)', fontSize: '0.9rem', fontWeight: 600, textDecoration: 'none',
          }}>
            Already have an account? Sign in
          </Link>

          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
};

export default SignUp;

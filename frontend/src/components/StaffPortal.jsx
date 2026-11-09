import { useState, useEffect, useRef } from 'react';

import { useNavigate } from 'react-router-dom';
import {
  Hotel, ChefHat, Truck, Monitor, BedDouble,
  FileBarChart, Star, ArrowRight, CheckCircle,
  Zap, Shield, Globe, Users, Lock
} from 'lucide-react';

/* ─── Feature data ─── */
const FEATURES = [
  {
    icon: <Monitor size={28} />,
    title: 'Point of Sale',
    desc: 'Fast, intuitive POS for dine-in, takeaway and room service orders with one-tap payment.',
    color: '#D4AF37',
  },
  {
    icon: <ChefHat size={28} />,
    title: 'Kitchen Display',
    desc: 'Real-time order queue for the kitchen team — auto-refreshing every 8 seconds.',
    color: '#FBBF24',
  },
  {
    icon: <BedDouble size={28} />,
    title: 'Hotel Rooms',
    desc: 'Room inventory, check-in/out management and reservation calendar.',
    color: '#60A5FA',
  },
  {
    icon: <Truck size={28} />,
    title: 'Delivery Ops',
    desc: 'Live dispatch board with Google Maps tracking and driver assignment.',
    color: '#34D399',
  },
  {
    icon: <FileBarChart size={28} />,
    title: 'Reports & Analytics',
    desc: 'Sales, inventory, payments and audit reports with CSV export.',
    color: '#F472B6',
  },
  {
    icon: <Shield size={28} />,
    title: 'Role-Based Access',
    desc: 'Admin, Manager, Cashier, Kitchen and Driver roles with scoped permissions.',
    color: '#A78BFA',
  },
];

const STATS = [
  { value: '5+', label: 'Staff Roles' },
  { value: '8s', label: 'Kitchen Refresh' },
  { value: '100%', label: 'Real-Time' },
  { value: '∞', label: 'Orders/day' },
];

/* ─── Animated counter ─── */
function AnimatedStat({ value, label }) {
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{
        fontFamily: "'Playfair Display SC', Georgia, serif",
        fontSize: 'clamp(2rem, 5vw, 3rem)',
        fontWeight: 700,
        color: 'var(--gold)',
        lineHeight: 1,
        marginBottom: 6,
      }}>
        {value}
      </div>
      <div style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', fontWeight: 500 }}>{label}</div>
    </div>
  );
}

/* ─── Feature card with mouse-tracking glow ─── */
function FeatureCard({ feature, delay }) {
  const cardRef = useRef(null);

  const handleMouseMove = (e) => {
    const rect = cardRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    cardRef.current.style.setProperty('--mx', `${x}%`);
    cardRef.current.style.setProperty('--my', `${y}%`);
  };

  return (
    <div
      ref={cardRef}
      className="feature-card animate-slide-up"
      style={{ animationDelay: `${delay}ms` }}
      onMouseMove={handleMouseMove}
    >
      {/* Icon */}
      <div style={{
        width: 56, height: 56,
        borderRadius: 14,
        background: `${feature.color}18`,
        border: `1px solid ${feature.color}30`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: feature.color,
        marginBottom: 18,
      }}>
        {feature.icon}
      </div>
      <h3 style={{
        fontFamily: "'Playfair Display SC', serif",
        fontSize: '1.05rem',
        fontWeight: 700,
        marginBottom: 10,
        color: 'var(--text-primary)',
      }}>
        {feature.title}
      </h3>
      <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: 1.7 }}>
        {feature.desc}
      </p>
    </div>
  );
}

/* ─── Main Component — Staff Portal ─── */
const StaffPortal = () => {
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div style={{ minHeight: '100dvh', overflowX: 'hidden' }} className="landing-hero-bg">


      {/* ── Navbar ── */}
      <header style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100,
        padding: '0 32px',
        height: 64,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        background: scrolled ? 'rgba(8,12,23,0.92)' : 'transparent',
        backdropFilter: scrolled ? 'blur(16px)' : 'none',
        borderBottom: scrolled ? '1px solid var(--surface-border)' : '1px solid transparent',
        transition: 'all 0.3s ease',
      }}>
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 8,
            background: 'linear-gradient(135deg, #D4AF37, #C09B20)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 2px 12px rgba(212,175,55,0.4)',
          }}>
            <Hotel size={20} color="#0B0F19" />
          </div>
          <span style={{
            fontFamily: "'Playfair Display SC', serif",
            fontSize: '1.1rem', fontWeight: 700,
            color: 'var(--text-primary)',
          }}>
            Hospitality<span style={{ color: 'var(--gold)' }}>Hub</span>
          </span>
          {/* Staff badge */}
          <div style={{
            background: 'rgba(167,139,250,0.15)',
            border: '1px solid rgba(167,139,250,0.35)',
            borderRadius: 999, padding: '2px 10px',
            fontSize: '0.65rem', fontWeight: 700, letterSpacing: '0.07em',
            color: '#A78BFA', textTransform: 'uppercase',
          }}>
            Staff Portal
          </div>
        </div>

        {/* CTA */}
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button
            id="staff-nav-customer"
            className="btn btn-ghost"
            onClick={() => navigate('/')}
            style={{ padding: '8px 14px', fontSize: '0.8rem', color: 'var(--text-muted)' }}
          >
            ← Customer Site
          </button>
          <button
            id="staff-nav-login"
            className="btn btn-gold"
            onClick={() => navigate('/staff/login')}
            style={{ padding: '8px 20px', fontSize: '0.875rem' }}
          >
            <Lock size={14} /> Staff Login <ArrowRight size={15} />
          </button>
        </div>
      </header>

      {/* ── HERO ── */}
      <section style={{
        minHeight: '100dvh',
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        textAlign: 'center',
        padding: '120px 24px 80px',
        position: 'relative',
      }}>
        {/* Background orbs */}
        <div style={{
          position: 'absolute', top: '15%', left: '5%',
          width: 400, height: 400, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(167,139,250,0.08) 0%, transparent 70%)',
          pointerEvents: 'none',
        }} />
        <div style={{
          position: 'absolute', bottom: '20%', right: '5%',
          width: 300, height: 300, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(212,175,55,0.07) 0%, transparent 70%)',
          pointerEvents: 'none',
        }} />

        {/* Badge */}
        <div className="animate-fade-in" style={{
          display: 'inline-flex', alignItems: 'center', gap: 8,
          background: 'rgba(167,139,250,0.1)',
          border: '1px solid rgba(167,139,250,0.3)',
          borderRadius: 999,
          padding: '6px 16px',
          marginBottom: 28,
        }}>
          <Shield size={13} color="#A78BFA" />
          <span style={{ fontSize: '0.8rem', color: '#A78BFA', fontWeight: 600, letterSpacing: '0.04em' }}>
            STAFF & MANAGEMENT PORTAL
          </span>
        </div>

        {/* Title */}
        <h1 className="animate-slide-up delay-50" style={{
          fontFamily: "'Playfair Display SC', serif",
          fontSize: 'clamp(2.5rem, 7vw, 5.5rem)',
          lineHeight: 1.1,
          marginBottom: 24,
          maxWidth: 900,
        }}>
          Manage Your
          <span className="hero-title-gradient" style={{ display: 'block' }}>
            Hospitality Empire
          </span>
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.5em', fontWeight: 400 }}>
            Hotel • Restaurant • Café • Bar
          </span>
        </h1>

        {/* Subtitle */}
        <p className="animate-slide-up delay-100" style={{
          fontSize: 'clamp(1rem, 2vw, 1.2rem)',
          color: 'var(--text-secondary)',
          maxWidth: 600,
          lineHeight: 1.8,
          marginBottom: 40,
        }}>
          Your all-in-one platform for POS, kitchen display, hotel rooms, delivery dispatch and full business analytics.
        </p>

        {/* CTAs — Staff only */}
        <div className="animate-slide-up delay-150" style={{ display: 'flex', gap: 14, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button
            id="staff-hero-login"
            className="btn btn-gold"
            onClick={() => navigate('/staff/login')}
            style={{ padding: '14px 36px', fontSize: '1rem', borderRadius: 8 }}
          >
            <Lock size={17} /> Sign In to Dashboard <ArrowRight size={18} />
          </button>
        </div>

        {/* Check items */}
        <div className="animate-fade-in delay-200" style={{
          display: 'flex', gap: 24, flexWrap: 'wrap', justifyContent: 'center',
          marginTop: 36,
        }}>
          {['Role-based access', 'Real-time sync', 'Secure & encrypted'].map((item) => (
            <div key={item} style={{ display: 'flex', alignItems: 'center', gap: 7, color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
              <CheckCircle size={15} color="var(--gold)" />
              {item}
            </div>
          ))}
        </div>
      </section>

      {/* ── STATS BAR ── */}
      <section style={{
        padding: '40px 32px',
        background: 'var(--surface)',
        borderTop: '1px solid var(--surface-border)',
        borderBottom: '1px solid var(--surface-border)',
      }}>
        <div style={{
          maxWidth: 900, margin: '0 auto',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: 32,
        }}>
          {STATS.map((s) => <AnimatedStat key={s.label} {...s} />)}
        </div>
      </section>

      {/* ── FEATURES ── */}
      <section style={{ padding: '100px 32px', maxWidth: 1200, margin: '0 auto' }}>
        {/* Section header */}
        <div style={{ textAlign: 'center', marginBottom: 60 }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            background: 'var(--gold-muted)', border: '1px solid var(--gold-border)',
            borderRadius: 999, padding: '5px 14px', marginBottom: 18,
          }}>
            <Zap size={12} color="var(--gold)" />
            <span style={{ fontSize: '0.75rem', color: 'var(--gold)', fontWeight: 700, letterSpacing: '0.06em' }}>EVERYTHING YOU NEED</span>
          </div>
          <h2 style={{
            fontFamily: "'Playfair Display SC', serif",
            fontSize: 'clamp(1.8rem, 4vw, 2.8rem)',
            marginBottom: 16,
          }}>
            Powerful Features,<br />
            <span style={{ color: 'var(--gold)' }}>Simple Interface</span>
          </h2>
          <p style={{ color: 'var(--text-secondary)', maxWidth: 520, margin: '0 auto', lineHeight: 1.8 }}>
            Every tool your hospitality business needs — built for speed, reliability and ease of use.
          </p>
        </div>

        {/* Grid */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
          gap: 20,
        }}>
          {FEATURES.map((f, i) => (
            <FeatureCard key={f.title} feature={f} delay={i * 60} />
          ))}
        </div>
      </section>

      {/* ── ROLES ── */}
      <section style={{ padding: '60px 32px', background: 'var(--surface)', borderTop: '1px solid var(--surface-border)' }}>
        <div style={{ maxWidth: 860, margin: '0 auto', textAlign: 'center' }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            background: 'rgba(167,139,250,0.1)', border: '1px solid rgba(167,139,250,0.3)',
            borderRadius: 999, padding: '5px 14px', marginBottom: 18,
          }}>
            <Users size={12} color="#A78BFA" />
            <span style={{ fontSize: '0.75rem', color: '#A78BFA', fontWeight: 700, letterSpacing: '0.06em' }}>STAFF ROLES</span>
          </div>
          <h2 style={{ fontFamily: "'Playfair Display SC', serif", fontSize: 'clamp(1.6rem,3vw,2.4rem)', marginBottom: 12 }}>
            Right Access, Right People
          </h2>
          <p style={{ color: 'var(--text-secondary)', lineHeight: 1.8, marginBottom: 36, maxWidth: 500, margin: '0 auto 36px' }}>
            Each staff member sees only what they need. Scoped permissions prevent accidental changes.
          </p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
            {[
              { label: 'Administrator', color: '#A78BFA' },
              { label: 'Manager', color: '#60A5FA' },
              { label: 'Cashier', color: '#D4AF37' },
              { label: 'Kitchen', color: '#34D399' },
              { label: 'Driver', color: '#F472B6' },
            ].map(r => (
              <div key={r.label} style={{
                background: `${r.color}14`, border: `1px solid ${r.color}35`,
                borderRadius: 999, padding: '8px 20px',
                fontSize: '0.85rem', fontWeight: 600, color: r.color,
              }}>
                {r.label}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FINAL CTA ── */}
      <section style={{
        padding: '100px 32px',
        textAlign: 'center',
        position: 'relative',
        overflow: 'hidden',
      }}>
        <div style={{
          position: 'absolute', inset: 0,
          background: 'radial-gradient(ellipse 60% 60% at 50% 50%, rgba(212,175,55,0.10) 0%, transparent 70%)',
          pointerEvents: 'none',
        }} />
        <div style={{ position: 'relative', zIndex: 1 }}>
          <h2 style={{
            fontFamily: "'Playfair Display SC', serif",
            fontSize: 'clamp(1.8rem, 4vw, 3rem)',
            marginBottom: 20,
          }}>
            Ready to <span style={{ color: 'var(--gold)' }}>Open<br />the Dashboard</span>?
          </h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 36, maxWidth: 460, margin: '0 auto 36px' }}>
            Sign in with your staff credentials to start managing hotel, restaurant, kitchen and delivery operations.
          </p>
          <button
            id="staff-final-login"
            className="btn btn-gold"
            onClick={() => navigate('/staff/login')}
            style={{ padding: '16px 44px', fontSize: '1.05rem', borderRadius: 10, boxShadow: '0 8px 32px rgba(212,175,55,0.35)' }}
          >
            <Lock size={17} /> Open Dashboard <ArrowRight size={18} />
          </button>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer style={{
        borderTop: '1px solid var(--surface-border)',
        padding: '24px 32px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12,
        background: 'var(--surface)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{
            width: 28, height: 28, borderRadius: 6,
            background: 'linear-gradient(135deg, #D4AF37, #C09B20)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Hotel size={15} color="#0B0F19" />
          </div>
          <span style={{ fontFamily: "'Playfair Display SC', serif", fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            HospitalityHub — Staff Portal
          </span>
        </div>
        <button
          onClick={() => navigate('/')}
          style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 5 }}
        >
          ← Back to Customer Site
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', fontSize: '0.8rem' }}>
          <Globe size={12} />
          Hotel • Restaurant • Café • Bar • Club
        </div>
        <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
          © {new Date().getFullYear()} HospitalityHub
        </div>
      </footer>
    </div>
  );
};

export default StaffPortal;

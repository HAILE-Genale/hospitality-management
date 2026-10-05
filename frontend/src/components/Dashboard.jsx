import { useEffect, useState } from 'react';
import StatCard from './StatCard';
import SalesChart from './SalesChart';
import { CheckCircle2, Clock } from 'lucide-react';
import { API_BASE } from '../api';

const Dashboard = ({ user }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const apiGet = async () => {
    const res = await fetch(`${API_BASE}?action=dashboard`, { credentials: 'same-origin' });
    const d = await res.json();
    if (!res.ok) throw new Error(d.error || 'Failed to load dashboard');
    return d;
  };

  useEffect(() => {
    (async () => {
      try {
        const d = await apiGet();
        setData(d);
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fmt = (n) => Number(n || 0).toLocaleString();

  if (error) {
    return (
      <div style={{ height: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--danger)' }}>
        <p>Error loading dashboard: {error}</p>
      </div>
    );
  }
  if (loading) {
    return (
      <div style={{ height: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: '40px', height: '40px', borderRadius: '50%', border: '3px solid var(--surface-border)', borderTopColor: 'var(--secondary)', animation: 'spin 1s linear infinite' }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  const simpleRole = ['cashier', 'kitchen', 'driver'].includes(user?.role);
  const stats = [
    { title: 'Today sales', value: `${fmt(data?.today_sales)} ${data?.currency || 'ETB'}` },
    { title: 'Orders today', value: fmt(data?.orders_today) },
    { title: 'Rooms', value: `${data?.rooms}` },
    { title: 'Pending delivery', value: fmt(data?.pending_delivery) },
    { title: 'Kitchen active', value: fmt(data?.pending_kitchen) },
  ].filter((s, i) => !(simpleRole && i > 0));

  const recent = data?.recent || [];

  const done = (o) => ['served', 'delivered'].includes(o.status);

  return (
    <div className="dashboard-grid">
      {/* Greeting */}
      <div style={{ gridColumn: 'span 12', marginBottom: '4px' }}>
        <h2 style={{ fontSize: '1.6rem', fontWeight: 700, letterSpacing: '-0.02em' }}>
          Welcome back, <span style={{ color: 'var(--gold)' }}>{user?.name?.split(' ')[0] || 'there'}</span>
        </h2>
        <p className="text-muted" style={{ marginTop: 4 }}>Here&apos;s what&apos;s happening at your establishment today.</p>
      </div>

      {/* Stats */}
      {stats.map((s, i) => (
        <div key={s.title} style={{ gridColumn: simpleRole ? 'span 12' : 'span 3' }}>
          <StatCard title={s.title} value={s.value} index={i} />
        </div>
      ))}

      {/* Sales chart */}
      <div className="chart-container" style={{ gridColumn: 'span 12', minHeight: 360 }}>
        <SalesChart salesData={data?.sales || []} />
      </div>

      {/* Recent orders */}
      <div className="glass-panel" style={{ gridColumn: 'span 12', padding: '24px' }}>
        <h3 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '16px', letterSpacing: '-0.025em' }}>
          Recent orders
        </h3>
        {recent.length === 0 ? (
          <p className="text-muted">No orders yet today.</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
            {recent.map((o) => (
              <div key={o.id} style={{ background: 'rgba(0,0,0,0.2)', padding: '12px 14px', borderRadius: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: '600' }}>{o.order_no}</span>
                  {done(o)
                    ? <span style={{ color: 'var(--success)', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem' }}><CheckCircle2 size={14} /> {o.status}</span>
                    : <span style={{ color: 'var(--warning)', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem' }}><Clock size={14} /> {o.status}</span>}
                </div>
                <div className="text-muted text-sm" style={{ marginTop: '4px' }}>
                  {o.order_type} • {fmt(o.total)} {o.currency || 'ETB'}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <style>{`
        @media (max-width: 992px) {
          .chart-container { grid-column: span 12 !important; }
        }
      `}</style>
    </div>
  );
};

export default Dashboard;

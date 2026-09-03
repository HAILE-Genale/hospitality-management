import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { CheckCircle2, XCircle, Home, Printer, Utensils, BedDouble } from 'lucide-react';
import { API_BASE } from '../api';

const Verify = () => {
  const { type, no } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_BASE}?action=verify&type=${encodeURIComponent(type)}&no=${encodeURIComponent(no)}`, { cache: 'no-store' })
      .then(r => r.json().then(d => ({ ok: r.ok, d })))
      .then(({ ok, d }) => { if (!ok) throw new Error(d.error || 'Not found'); setData(d); })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, [type, no]);

  const statusLabel = {
    new: 'New', confirmed: 'Confirmed', preparing: 'Preparing', ready: 'Ready', served: 'Served',
    out_for_delivery: 'Out for Delivery', delivered: 'Delivered', cancelled: 'Cancelled',
    pending: 'Pending', checked_in: 'Checked In', checked_out: 'Checked Out',
  };

  const handlePrint = () => window.print();

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', background: 'var(--background)' }}>
      <div className="glass-card animate-slide-up" style={{ maxWidth: 520, width: '100%', padding: '36px' }}>
        <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)', fontSize: '0.85rem', textDecoration: 'none', marginBottom: 20 }}>
          <Home size={14} /> Back to home
        </Link>

        {loading && <div className="text-muted text-sm" style={{ textAlign: 'center', padding: '40px' }}>Verifying…</div>}

        {error && (
          <div style={{ textAlign: 'center', padding: '20px 0' }}>
            <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--danger-bg)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
              <XCircle size={30} color="var(--danger)" />
            </div>
            <h2 style={{ fontSize: '1.3rem', fontWeight: 700, margin: '0 0 8px' }}>Not Found</h2>
            <p className="text-muted text-sm" style={{ margin: 0 }}>{error}</p>
          </div>
        )}

        {data && data.record && (() => {
          const r = data.record;
          const isOrder = data.type === 'order';
          return (
            <div>
              <div style={{ textAlign: 'center', marginBottom: 24 }}>
                <div style={{
                  width: 64, height: 64, borderRadius: '50%', margin: '0 auto 14px',
                  background: 'linear-gradient(135deg,#22c55e,#16a34a)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <CheckCircle2 size={32} color="white" />
                </div>
                <h2 style={{ fontSize: '1.35rem', fontWeight: 700, margin: '0 0 4px' }}>
                  {isOrder ? 'Order Verified' : 'Reservation Verified'}
                </h2>
                <p className="text-muted text-sm">{r.order_no || r.reservation_no}</p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 24 }}>
                {isOrder ? <Utensils size={16} color="var(--primary)" /> : <BedDouble size={16} color="var(--primary)" />}
                <span style={{ fontSize: '1.1rem', fontWeight: 700, textTransform: 'capitalize' }}>{statusLabel[r.status] || r.status}</span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: 24 }}>
                <div className="glass-panel" style={{ padding: '14px' }}>
                  <div style={{ fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)', marginBottom: 4 }}>Customer</div>
                  <div style={{ fontWeight: 700 }}>{r.customer_name || '—'}</div>
                  <div className="text-muted text-xs">{r.customer_phone || ''}</div>
                </div>
                <div className="glass-panel" style={{ padding: '14px' }}>
                  <div style={{ fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)', marginBottom: 4 }}>Total</div>
                  <div style={{ fontWeight: 700 }}>{Number(r.total || 0).toLocaleString()} {(r.currency || 'ETB')}</div>
                  {r.payment && <div className="text-xs" style={{ textTransform: 'capitalize', color: r.payment.status === 'paid' ? 'var(--success)' : 'var(--warning)' }}>Payment: {r.payment.status}</div>}
                </div>
              </div>

              {isOrder && (
                <>
                  {r.items?.length > 0 && (
                    <div className="glass-panel" style={{ padding: '16px', marginBottom: 20 }}>
                      <div style={{ fontSize: '0.75rem', fontWeight: 700, marginBottom: 10 }}>ORDER ITEMS</div>
                      {r.items.map((it, i) => (
                        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--surface-border)', fontSize: '0.9rem' }}>
                          <span>{it.quantity} × {it.name}</span>
                          <span style={{ fontWeight: 600 }}>{Number(it.unit_price * it.quantity).toLocaleString()} ETB</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {r.delivery_status && (
                    <div className="text-muted text-sm" style={{ textAlign: 'center', marginBottom: 8 }}>Delivery: {r.delivery_status.replace(/_/g, ' ')}</div>
                  )}
                </>
              )}

              {!isOrder && (
                <div className="glass-panel" style={{ padding: '16px', marginBottom: 20 }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, marginBottom: 10 }}>RESERVATION</div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span className="text-muted text-xs">Room</span><span style={{ fontWeight: 600 }}>{r.room_no} · {r.room_type}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span className="text-muted text-xs">Check-in</span><span style={{ fontWeight: 600 }}>{r.check_in}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span className="text-muted text-xs">Check-out</span><span style={{ fontWeight: 600 }}>{r.check_out}</span>
                  </div>
                </div>
              )}

              <button className="btn btn-primary" style={{ width: '100%', height: 46 }} onClick={handlePrint}>
                <Printer size={16} /> Print Verification
              </button>
            </div>
          );
        })()}
      </div>
    </div>
  );
};

export default Verify;

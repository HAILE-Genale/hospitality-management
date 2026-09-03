import { useEffect, useState, useCallback } from 'react';
import { Clock, Check, ChefHat, RefreshCw, Flame } from 'lucide-react';
import { API_BASE } from '../api';

const POLL_MS = 8000;

const STATUS_CONFIG = {
  new:       { color: '#D4AF37', bg: 'rgba(212,175,55,0.1)',  label: 'New',       icon: <Flame size={14} /> },
  preparing: { color: '#FBBF24', bg: 'rgba(251,191,36,0.1)', label: 'Preparing', icon: <ChefHat size={14} /> },
  ready:     { color: '#34D399', bg: 'rgba(52,211,153,0.1)', label: 'Ready',     icon: <Check size={14} /> },
};

const OrderCard = ({ order, onStatusChange }) => {
  const cfg   = STATUS_CONFIG[order.status] || STATUS_CONFIG.new;
  let timeStr = '';
  if (order.created_at) {
    const dt = new Date(order.created_at);
    if (!isNaN(dt.getTime())) {
      timeStr = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
  }

  return (
    <div
      className="animate-slide-up"
      style={{
        flexShrink: 0,
        background: 'var(--surface)',
        border: `1px solid var(--surface-border)`,
        borderLeft: `3px solid ${cfg.color}`,
        borderRadius: 10,
        padding: 0,
        overflow: 'hidden',
        boxShadow: 'var(--shadow-sm)',
        transition: 'transform 0.15s ease, box-shadow 0.15s ease',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'translateY(-2px)';
        e.currentTarget.style.boxShadow = 'var(--shadow-md)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'translateY(0)';
        e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
      }}
    >
      {/* Card Header */}
      <div style={{
        padding: '12px 14px',
        background: 'var(--surface-2)',
        borderBottom: '1px solid var(--surface-border)',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      }}>
        <div>
          <div style={{ fontFamily: "'Playfair Display SC', serif", fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            {order.order_no}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2, textTransform: 'capitalize' }}>
            {order.order_type?.replace('_', ' ')}
            {order.table_name ? ` · ${order.table_name}` : ''}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 4,
            padding: '2px 8px', borderRadius: 999,
            background: cfg.bg, color: cfg.color,
            fontSize: '0.7rem', fontWeight: 700,
          }}>
            {cfg.icon} {cfg.label}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            <Clock size={11} /> {timeStr}
          </div>
        </div>
      </div>

      {/* Items */}
      <div style={{ padding: '12px 14px' }}>
        <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 7 }}>
          {(order.items || []).map((item, i) => (
            <li key={i} style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              fontSize: '0.85rem',
            }}>
              <span style={{ color: 'var(--text-primary)' }}>{item.name}</span>
              <span style={{
                fontWeight: 700, fontSize: '0.8rem',
                background: 'var(--gold-muted)',
                color: 'var(--gold)',
                padding: '1px 8px', borderRadius: 999,
                border: '1px solid var(--gold-border)',
              }}>
                ×{Number(item.quantity)}
              </span>
            </li>
          ))}
        </ul>

        {order.notes && (
          <div style={{
            marginTop: 10, padding: '8px 10px',
            background: 'rgba(251,191,36,0.08)',
            borderRadius: 6, border: '1px solid rgba(251,191,36,0.2)',
            fontSize: '0.78rem', color: 'var(--warning)',
          }}>
            ⚠ {order.notes}
          </div>
        )}
      </div>

      {/* Action Button */}
      <div style={{ padding: '0 14px 14px' }}>
        {order.status === 'new' && (
          <button
            onClick={() => onStatusChange(order.order_id, 'preparing')}
            className="btn btn-gold"
            style={{ width: '100%', height: 38, fontSize: '0.825rem' }}
          >
            <ChefHat size={15} /> Start Preparing
          </button>
        )}
        {order.status === 'preparing' && (
          <button
            onClick={() => onStatusChange(order.order_id, 'ready')}
            className="btn btn-success"
            style={{ width: '100%', height: 38, fontSize: '0.825rem' }}
          >
            <Check size={15} /> Mark as Ready
          </button>
        )}
        {order.status === 'ready' && (
          <button
            onClick={() => onStatusChange(order.order_id, 'served')}
            className="btn btn-secondary"
            style={{ width: '100%', height: 38, fontSize: '0.825rem', borderColor: 'var(--success)', color: 'var(--success)' }}
          >
            <Check size={15} /> Clear (Served)
          </button>
        )}
      </div>
    </div>
  );
};

const Kitchen = () => {
  const [orders, setOrders]       = useState([]);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [loading, setLoading]     = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await fetch(`${API_BASE}?action=kitchen`, { credentials: 'same-origin', cache: 'no-store' }).then(res => res.json());
      setOrders(Array.isArray(data) ? data : []); 
      setLastUpdate(new Date()); 
    } catch (e) {
      console.error('Kitchen fetch error:', e);
    } finally { 
      setLoading(false); 
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, POLL_MS);
    return () => clearInterval(t);
  }, [load]);

  const handleStatusChange = async (orderId, newStatus) => {
    await fetch(`${API_BASE}?action=order_status`, {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order_id: orderId, status: newStatus }),
    });
    load();
  };

  const columns = [
    { id: 'new',       title: 'New Orders',     ...STATUS_CONFIG.new },
    { id: 'preparing', title: 'Preparing',       ...STATUS_CONFIG.preparing },
    { id: 'ready',     title: 'Ready to Serve',  ...STATUS_CONFIG.ready },
  ];

  return (
    <div className="animate-fade-in" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>

      {/* Header */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        marginBottom: 20, flexWrap: 'wrap', gap: 12,
      }}>
        <div>
          <h2 style={{
            fontFamily: "'Playfair Display SC', serif",
            fontSize: '1.5rem', margin: 0,
          }}>
            Kitchen Display
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: 4 }}>
            Auto-refreshing every 8 seconds
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {lastUpdate && (
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Updated {lastUpdate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
          )}
          <button
            className="btn btn-secondary"
            onClick={load}
            style={{ padding: '7px 14px', fontSize: '0.8rem', gap: 6 }}
          >
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {/* Summary badges */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
        {columns.map((col) => {
          const count = orders.filter((o) => o.status === col.id).length;
          return (
            <div key={col.id} style={{
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '6px 14px',
              background: col.bg, border: `1px solid ${col.color}30`,
              borderRadius: 999,
            }}>
              <span style={{ color: col.color }}>{col.icon}</span>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: col.color }}>{col.title}</span>
              <span style={{
                background: col.color, color: '#0B0F19',
                borderRadius: 999, padding: '0 7px',
                fontSize: '0.7rem', fontWeight: 700,
              }}>{count}</span>
            </div>
          );
        })}
      </div>

      {/* Columns */}
      <div style={{
        flexGrow: 1, display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: 16, overflow: 'hidden',
      }}>
        {columns.map((col) => {
          const colOrders = orders.filter((o) => o.status === col.id);
          return (
            <div key={col.id} style={{
              background: 'var(--surface)',
              border: '1px solid var(--surface-border)',
              borderRadius: 12,
              display: 'flex', flexDirection: 'column',
              overflow: 'hidden',
            }}>
              {/* Column header */}
              <div style={{
                padding: '12px 16px',
                borderBottom: '1px solid var(--surface-border)',
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                background: 'var(--surface-2)',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{
                    width: 8, height: 8, borderRadius: '50%',
                    background: col.color, display: 'inline-block',
                    boxShadow: `0 0 6px ${col.color}`,
                  }} />
                  <h3 style={{ fontSize: '0.9rem', fontWeight: 700, margin: 0 }}>{col.title}</h3>
                </div>
                <span style={{
                  background: col.bg,
                  color: col.color,
                  border: `1px solid ${col.color}40`,
                  padding: '2px 10px', borderRadius: 999,
                  fontSize: '0.75rem', fontWeight: 700,
                }}>
                  {colOrders.length}
                </span>
              </div>

              {/* Orders */}
              <div style={{ flexGrow: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                {loading && colOrders.length === 0 && (
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem', textAlign: 'center', padding: 24 }}>
                    Loading…
                  </div>
                )}
                {!loading && colOrders.length === 0 && (
                  <div style={{
                    flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: 'var(--text-muted)', fontSize: '0.8rem', textAlign: 'center',
                    padding: 24,
                  }}>
                    No orders
                  </div>
                )}
                {colOrders.map((order) => (
                  <OrderCard key={order.id || order.order_id} order={order} onStatusChange={handleStatusChange} />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Kitchen;

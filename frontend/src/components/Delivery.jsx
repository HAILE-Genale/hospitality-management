import { useEffect, useState, useCallback } from 'react';
import { Truck, MapPin, User, Phone, Clock, Navigation, Send, CheckCircle2, RefreshCw, AlertCircle } from 'lucide-react';
import { QRCodeCanvas as QRCode } from 'qrcode.react';
import { API_BASE } from '../api';

const BRANCH = { lat: 9.03, lng: 38.74, label: 'Main Branch — Addis Ababa' };

const STATUS_ORDER = ['pending', 'assigned', 'out_for_delivery', 'delivered', 'failed'];
const STATUS_LABEL = {
  pending:          'Pending',
  assigned:         'Assigned',
  out_for_delivery: 'Out',
  delivered:        'Delivered',
  failed:           'Failed',
};
const STATUS_COLOR = {
  pending:          '#FBBF24',
  assigned:         '#60A5FA',
  out_for_delivery: '#D4AF37',
  delivered:        '#34D399',
  failed:           '#F87171',
};

const Delivery = ({ user }) => {
  const [orders, setOrders]   = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const selected = orders.find((o) => o.delivery_id === selectedId) || null;
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [qrToken, setQrToken] = useState(null); // QR token for selected delivery

  const isManager = user?.role === 'admin' || user?.role === 'manager';

  const load = useCallback(async () => {
    try {
      const [o, d] = await Promise.all([
        fetch(`${API_BASE}?action=delivery&branch_id=1`, { credentials: 'same-origin', cache: 'no-store' }).then((r) => r.json()),
        fetch(`${API_BASE}?action=delivery_drivers&branch_id=1`, { credentials: 'same-origin', cache: 'no-store' }).then((r) => r.json()),
      ]);
      setOrders(Array.isArray(o) ? o : []);
      setDrivers(Array.isArray(d) ? d : []);
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const interval = setInterval(load, 10000);
    return () => clearInterval(interval);
  }, [load]);

  const post = (action, body) =>
    fetch(`${API_BASE}?action=${action}`, {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
      .then((r) => r.json())
      .then((d) => { if (!d.success) throw new Error(d.error || 'Failed'); })
      .then(load)
      .catch((e) => setError(e.message));

  const assign  = (deliveryId, driverId) => post('delivery_assign', { delivery_id: deliveryId, driver_id: Number(driverId) });
  const autoAssign = (deliveryId) => post('delivery_autoassign', { delivery_id: deliveryId });
  const advance = (deliveryId, status)   => post('delivery_status', { delivery_id: deliveryId, status });
  const fetchQrToken = async (deliveryId) => {
    try {
      const res = await fetch(`${API_BASE}?action=delivery_qr&delivery_id=${deliveryId}`, {
        method: 'POST',
        credentials: 'same-origin',
      }).then(r => r.json());
      if (res.token) { setQrToken(res.token); setError(''); }
      else throw new Error(res.error || 'QR unavailable');
    } catch (e) {
      setQrToken(null);
      setError(e.message);
    }
  };

  const suggestedDriver = drivers
    .filter((d) => d.status === 'available')
    .sort((a, b) => (a.workload ?? 0) - (b.workload ?? 0))[0];

  const activeCount = orders.filter((o) => !['delivered', 'failed'].includes(o.delivery_status)).length;
  const doneCount   = orders.filter((o) => o.delivery_status === 'delivered').length;
  const availDrivers = drivers.filter((d) => d.status === 'available').length;

  const mapFocus  = selected?.latitude ? { lat: Number(selected.latitude), lng: Number(selected.longitude) } : BRANCH;
  const embedUrl  = `https://maps.google.com/maps?q=${mapFocus.lat},${mapFocus.lng}&z=16&output=embed`;

  // Driver live location links (Google Maps share links) cannot be iframed without breaking
  // the live tracking functionality. We force them to open in a new tab instead.
  const driverMapEmbed = null;

  const statsData = [
    { label: 'Active', value: activeCount, color: '#FBBF24', bg: 'rgba(251,191,36,0.1)' },
    { label: 'Delivered', value: doneCount,   color: '#34D399', bg: 'rgba(52,211,153,0.1)' },
    { label: 'Drivers Available', value: `${availDrivers}/${drivers.length}`, color: '#60A5FA', bg: 'rgba(96,165,250,0.1)' },
  ];

  return (
    <div className="animate-fade-in" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 style={{ fontFamily: "'Playfair Display SC', serif", fontSize: '1.5rem', margin: 0 }}>
            Delivery Operations
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: 4 }}>
            Live dispatch board with Google Maps tracking
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {error && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 6,
              background: 'var(--danger-bg)', border: '1px solid var(--danger)',
              color: 'var(--danger)', padding: '6px 12px', borderRadius: 8, fontSize: '0.8rem',
            }}>
              <AlertCircle size={13} /> {error}
            </div>
          )}
          <button className="btn btn-secondary" onClick={load} style={{ padding: '7px 14px', fontSize: '0.8rem', gap: 6 }}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 16 }}>
        {statsData.map((s) => (
          <div key={s.label} style={{
            background: s.bg, border: `1px solid ${s.color}30`,
            borderRadius: 10, padding: '14px 16px',
            display: 'flex', alignItems: 'center', gap: 12,
          }}>
            <div style={{
              width: 40, height: 40, borderRadius: 10,
              background: `${s.color}20`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '1.25rem', fontWeight: 700, color: s.color,
              fontFamily: "'Playfair Display SC', serif",
            }}>
              {String(s.value).charAt(0)}
            </div>
            <div>
              <div style={{ fontSize: '1.35rem', fontWeight: 700, color: s.color, lineHeight: 1, fontFamily: "'Playfair Display SC', serif" }}>
                {s.value}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Main Body */}
      <div style={{ flexGrow: 1, display: 'flex', gap: 16, minHeight: 0 }}>

        {/* Order List */}
        <div style={{
          width: 380, flexShrink: 0,
          background: 'var(--surface)', border: '1px solid var(--surface-border)',
          borderRadius: 12, display: 'flex', flexDirection: 'column', overflow: 'hidden',
        }}>
          <div style={{
            padding: '12px 16px',
            borderBottom: '1px solid var(--surface-border)',
            background: 'var(--surface-2)',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          }}>
            <h3 style={{ fontSize: '0.9rem', fontWeight: 700, margin: 0, fontFamily: "'Playfair Display SC', serif" }}>
              Delivery Orders
            </h3>
            <span className="badge badge-gold">{orders.length}</span>
          </div>

          <div style={{ flexGrow: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {loading && <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem', padding: 12 }}>Loading…</div>}
            {!loading && orders.length === 0 && (
              <div style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>
                <Truck size={32} style={{ opacity: 0.3, marginBottom: 8 }} />
                <p style={{ fontSize: '0.8rem' }}>No delivery orders</p>
              </div>
            )}

            {orders.map((o) => {
              const idx   = STATUS_ORDER.indexOf(o.delivery_status);
              const stage = Math.max(0, Math.min(2, idx >= 2 ? 2 : idx));
              const sel   = selected?.delivery_id === o.delivery_id;
              const sColor = STATUS_COLOR[o.delivery_status] || '#888';

              return (
                <div
                  key={o.delivery_id}
                  onClick={() => setSelectedId(o.delivery_id)}
                  style={{
                    flexShrink: 0,
                    padding: 12, borderRadius: 10, cursor: 'pointer',
                    background: sel ? 'var(--gold-muted)' : 'var(--surface-2)',
                    border: `1px solid ${sel ? 'var(--gold-border)' : 'var(--surface-border)'}`,
                    transition: 'all 0.18s ease',
                  }}
                  onMouseEnter={(e) => { if (!sel) e.currentTarget.style.borderColor = 'var(--gold-border)'; }}
                  onMouseLeave={(e) => { if (!sel) e.currentTarget.style.borderColor = 'var(--surface-border)'; }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <span style={{ fontWeight: 700, fontSize: '0.875rem', color: sel ? 'var(--gold)' : 'var(--text-primary)' }}>
                      {o.order_no}
                    </span>
                    <span style={{
                      fontSize: '0.68rem', fontWeight: 700,
                      background: `${sColor}18`, color: sColor,
                      border: `1px solid ${sColor}30`,
                      padding: '2px 8px', borderRadius: 999,
                    }}>
                      {STATUS_LABEL[o.delivery_status] || o.delivery_status}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, color: 'var(--text-muted)', fontSize: '0.78rem', marginBottom: 4 }}>
                    <MapPin size={12} /> {o.address || '—'}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                    <User size={12} /> {o.customer_name || '—'}
                    {o.phone && <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 3 }}><Phone size={11} />{o.phone}</span>}
                  </div>

                  {/* Progress bar */}
                  <div style={{ display: 'flex', gap: 3, marginTop: 8 }}>
                    {[0,1,2].map((i) => (
                      <div key={i} style={{
                        flex: 1, height: 3, borderRadius: 2,
                        background: i <= stage ? 'var(--gold)' : 'var(--surface-border)',
                        transition: 'background 0.3s',
                      }} />
                    ))}
                  </div>

                  {o.driver_name && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 6, fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      <Truck size={12} /> {o.driver_name}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Map + Actions */}
        <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>

          {/* Map */}
          <div style={{
            flexGrow: 1, flexShrink: 0, minHeight: 400,
            background: 'var(--surface)', border: '1px solid var(--surface-border)',
            borderRadius: 12, overflow: 'hidden',
            display: 'flex', flexDirection: 'column',
          }}>
            <div style={{
              padding: '12px 16px',
              borderBottom: '1px solid var(--surface-border)',
              background: 'var(--surface-2)',
              display: 'flex', alignItems: 'center', gap: 8,
            }}>
              <Navigation size={15} color="var(--gold)" />
              <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>Live Map</span>
              <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginLeft: 'auto', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {driverMapEmbed
                  ? `${selected.driver_name || 'Driver'}'s live location`
                  : (selected ? (selected.customer_name || selected.order_no) : BRANCH.label)}
              </span>
            </div>
              <iframe
              title="Live delivery map"
              src={driverMapEmbed || embedUrl}
              style={{
                flexGrow: 1, border: 0, width: '100%',
              }}
              loading="lazy"
              allowFullScreen
            />
          </div>

          {/* Action Panel */}
          <div style={{
            background: 'var(--surface)', border: '1px solid var(--surface-border)',
            borderRadius: 12, padding: 16,
            flexShrink: 0,
          }}>
            {!selected ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                <Truck size={16} style={{ opacity: 0.4 }} />
                Select a delivery order to manage it
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                  <div>
                    <span style={{ fontWeight: 700, fontSize: '1rem', fontFamily: "'Playfair Display SC', serif", color: 'var(--gold)' }}>
                      {selected.order_no}
                    </span>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginLeft: 8 }}>
                      {STATUS_LABEL[selected.delivery_status]} · {Number(selected.total || 0).toFixed(0)} ETB
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    <Clock size={12} />
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end' }}>
                  {/* Assign / reassign driver */}
                  {isManager && ['pending', 'assigned', 'picked_up', 'out_for_delivery'].includes(selected.delivery_status) && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 220 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        <Send size={12} /> {selected.driver_id ? 'Reassign driver' : 'Assign driver'}
                        {suggestedDriver && (
                          <span className="badge" style={{ background: '#34D39920', color: '#34D399', border: '1px solid #34D39940', fontSize: '0.68rem' }}>
                            Next: {suggestedDriver.name} ({suggestedDriver.workload ?? 0})
                          </span>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <select
                          className="input-field"
                          onChange={(e) => { if (e.target.value) assign(selected.delivery_id, e.target.value); }}
                          value={selected.driver_id ? String(selected.driver_id) : ''}
                          disabled={drivers.length === 0}
                          style={{ height: 38, flex: 1 }}
                        >
                          <option value="">{drivers.length === 0 ? '— No drivers available —' : (selected.driver_id ? '— Reassign to… —' : '— Select driver —')}</option>
                          {drivers.map((d) => (
                            <option key={d.id} value={String(d.id)}>{d.name} ({d.status}{d.status === 'available' ? ` · ${d.workload ?? 0} active` : ''})</option>
                          ))}
                        </select>
                        <button
                          className="btn btn-secondary"
                          style={{ height: 38, fontSize: '0.78rem', whiteSpace: 'nowrap' }}
                          onClick={() => autoAssign(selected.delivery_id)}
                          title="Assign to the driver with the lowest workload"
                        >
                          Auto
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Status actions */}
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    {['assigned'].includes(selected.delivery_status) && (
                      <button className="btn btn-gold" style={{ height: 38, fontSize: '0.8rem' }}
                        onClick={() => advance(selected.delivery_id, 'out')}>
                        <Navigation size={14} /> Out for Delivery
                      </button>
                    )}
                    {['assigned','out_for_delivery'].includes(selected.delivery_status) && (
                      <button className="btn btn-success" style={{ height: 38, fontSize: '0.8rem' }}
                        onClick={() => advance(selected.delivery_id, 'delivered')}>
                        <CheckCircle2 size={14} /> Mark Delivered
                      </button>
                    )}
                    {['pending','assigned','out_for_delivery'].includes(selected.delivery_status) && (
                      <button className="btn btn-danger" style={{ height: 38, fontSize: '0.8rem' }}
                        onClick={() => advance(selected.delivery_id, 'failed')}>
                        Failed
                      </button>
                    )}
                    {/* QR Code generation button */}
                    {selected && (
                      <button className="btn btn-secondary" style={{ height: 38, fontSize: '0.8rem' }}
                        onClick={() => fetchQrToken(selected.delivery_id)}>
                        Show QR
                      </button>
                    )}
                  </div>
                </div>

                {selected.driver_id && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: '0.85rem', color: 'var(--text-secondary)', background: 'var(--surface-2)', border: '1px solid var(--surface-border)', borderRadius: 8, padding: '12px 16px', flexWrap: 'wrap' }}>
                    <MapPin size={18} color="var(--gold)" />
                    <span style={{ flex: 1, minWidth: 180 }}>
                      {selected.driver_map_url
                        ? `${selected.driver_name || 'Driver'} is sharing their live location.`
                        : `${selected.driver_name || 'Driver'} hasn't shared a live location yet.`}
                    </span>
                    {selected.driver_map_url && (
                      <a className="btn btn-gold" href={selected.driver_map_url} target="_blank" rel="noopener noreferrer" style={{ height: 38, fontSize: '0.85rem', padding: '0 16px', fontWeight: 600 }}>
                        <Navigation size={15} /> Track Driver Live
                      </a>
                    )}
                  </div>
                )}
                {/* QR Code display */}
                {qrToken && (
                  <div style={{ marginTop: 16, padding: 12, background: 'var(--surface-2)', borderRadius: 8, textAlign: 'center' }}>
                    <h4 style={{ marginBottom: 8, color: 'var(--text-primary)' }}>Delivery QR Code</h4>
                    <QRCode value={qrToken} size={180} level="H" includeMargin={true} />
                    <p style={{ marginTop: 8, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      Scan this QR to verify delivery.
                    </p>
                    <button className="btn btn-outline" style={{ marginTop: 8, fontSize: '0.75rem' }} onClick={() => setQrToken(null)}>
                      Close
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Delivery;

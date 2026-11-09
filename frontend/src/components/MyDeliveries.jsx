import { useEffect, useState, useCallback } from 'react';
import {
  Truck, MapPin, User, Navigation, CheckCircle2, RefreshCw,
  Link2, Save, Clock, AlertCircle, ExternalLink, ScanLine, X, Loader2, ShieldCheck,
} from 'lucide-react';
import { API_BASE } from '../api';
import QrCameraScanner from './QrCameraScanner';

const STATUS_LABEL = {
  pending:          'Pending',
  assigned:         'Assigned',
  picked_up:        'Picked Up',
  out_for_delivery: 'Out for Delivery',
  delivered:        'Delivered',
  failed:           'Failed',
};
const STATUS_COLOR = {
  pending:          '#FBBF24',
  assigned:         '#60A5FA',
  picked_up:        '#D4AF37',
  out_for_delivery: '#D4AF37',
  delivered:        '#34D399',
  failed:           '#F87171',
};

const fmt = (n) => Number(n || 0).toLocaleString('en-US');

const MyDeliveries = () => {
  const [profile, setProfile] = useState(null);
  const [orders, setOrders]   = useState([]);
  const [mapUrl, setMapUrl]   = useState('');
  const [saving, setSaving]   = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [msg, setMsgText]     = useState('');

  // QR verification flow state
  const [qrOpen, setQrOpen]     = useState(false);   // modal visibility
  const [qrMode, setQrMode]     = useState('scan');  // 'scan' | 'review' | 'done'
  const [qrError, setQrError]   = useState('');
  const [qrInfo, setQrInfo]     = useState(null);    // verified delivery details
  const [qrBusy, setQrBusy]     = useState(false);
  const [qrToken, setQrToken]   = useState('');      // scanned token (not shown in UI)

  const notify = (text, type = 'success') => {
    setMsgText({ text, type });
    setTimeout(() => setMsgText({ text: '', type: 'success' }), 3000);
  };

  const load = useCallback(async () => {
    setError('');
    try {
      const [p, o] = await Promise.all([
        fetch(`${API_BASE}?action=driver_me`, { credentials: 'same-origin', cache: 'no-store' }).then((r) => r.json()),
        fetch(`${API_BASE}?action=my_deliveries`, { credentials: 'same-origin', cache: 'no-store' }).then((r) => r.json()),
      ]);
      setProfile(p);
      setMapUrl(p?.map_url || '');
      setOrders(Array.isArray(o) ? o : []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const saveLocation = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}?action=driver_my_location`, {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ map_url: mapUrl }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Failed to save');
      notify('Live map link updated — managers can now see you');
      load();
    } catch (e) { notify(e.message, 'error'); }
    setSaving(false);
  };

  const advance = async (deliveryId, status) => {
    try {
      const res = await fetch(`${API_BASE}?action=delivery_status`, {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ delivery_id: deliveryId, status }),
      });
      const d = await res.json();
      if (!d.success) throw new Error(d.error || 'Failed');
      notify(status === 'delivered' ? 'Delivery completed!' : 'Status updated');
      load();
    } catch (e) { notify(e.message, 'error'); }
  };

  const closeQr = () => {
    setQrOpen(false);
    setQrMode('scan');
    setQrError('');
    setQrInfo(null);
    setQrToken('');
  };

  // Step 1 + 2: token scanned -> read-only backend verification.
  const verifyScanned = async (token) => {
    if (!token) return;
    setQrToken(token);
    setQrBusy(true);
    setQrError('');
    try {
      const res = await fetch(`${API_BASE}?action=delivery_verify`, {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const d = await res.json();
      if (!d.success) throw new Error(d.error || 'Invalid QR code');
      setQrInfo(d.delivery);
      setQrMode('review');
    } catch (e) {
      setQrError(e.message);
    } finally {
      setQrBusy(false);
    }
  };

  // Step 3: driver confirms the handoff — backend revalidates atomically and
  // invalidates the token, so a used/permanent QR cannot be replayed.
  const confirmScanned = async () => {
    if (!qrInfo) return;
    setQrBusy(true);
    setQrError('');
    try {
      const token = qrToken;
      const res = await fetch(`${API_BASE}?action=delivery_confirm`, {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const d = await res.json();
      if (!d.success) throw new Error(d.error || 'Could not confirm');
      setQrMode('done');
      notify(`Order ${d.delivery?.order_no || ''} marked delivered`);
      load();
    } catch (e) {
      setQrError(e.message);
    } finally {
      setQrBusy(false);
    }
  };

  return (
    <div className="animate-fade-in" style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 style={{ fontFamily: "'Playfair Display SC', serif", fontSize: '1.5rem', margin: 0 }}>
            My Deliveries
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: 4 }}>
            {profile
              ? `Welcome back, ${profile.name}. ${profile.workload ?? 0} active delivery(s).`
              : 'Your assigned deliveries.'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {msg && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 6,
              background: msg.type === 'error' ? 'var(--danger-bg)' : '#34D39920',
              border: `1px solid ${msg.type === 'error' ? 'var(--danger)' : '#34D39940'}`,
              color: msg.type === 'error' ? 'var(--danger)' : '#34D399',
              padding: '6px 12px', borderRadius: 8, fontSize: '0.8rem',
            }}>{msg.text}</div>
          )}
          <button className="btn btn-gold" onClick={() => { setQrOpen(true); setQrMode('scan'); setQrError(''); setQrInfo(null); setQrToken(''); }} style={{ padding: '7px 14px', fontSize: '0.8rem', gap: 6 }}>
            <ScanLine size={14} /> Scan QR
          </button>
          <button className="btn btn-secondary" onClick={load} style={{ padding: '7px 14px', fontSize: '0.8rem', gap: 6 }}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {error && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'var(--danger-bg)', border: '1px solid var(--danger)', color: 'var(--danger)', padding: '8px 12px', borderRadius: 8, fontSize: '0.8rem' }}>
          <AlertCircle size={13} /> {error}
        </div>
      )}

      {/* Live map share */}
      <form onSubmit={saveLocation} style={{
        background: 'var(--surface)', border: '1px solid var(--surface-border)',
        borderRadius: 12, padding: 16, display: 'flex', flexDirection: 'column', gap: 10,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: '0.9rem' }}>
          <Link2 size={16} color="var(--gold)" /> Share your live location
        </div>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.78rem', margin: 0 }}>
          Open <strong>Google Maps</strong> on your phone, tap the blue location dot, choose “Share” → copy the link,
          then paste it here. Managers see your live position on the dispatch board.
        </p>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            className="input-field"
            placeholder="Paste Google Maps share link (https://maps.app.goo.gl/…)"
            value={mapUrl}
            onChange={(e) => setMapUrl(e.target.value)}
            style={{ flex: 1 }}
          />
          <button type="submit" className="btn btn-gold" style={{ whiteSpace: 'nowrap', gap: 6 }} disabled={saving}>
            <Save size={14} /> {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
        {profile?.map_url && (
          <a href={profile.map_url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary)', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: 4 }}>
            <ExternalLink size={12} /> Current shared link
          </a>
        )}
      </form>

      {/* Deliveries */}
      <div style={{ flexGrow: 1, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 12, alignContent: 'start' }}>
        {loading && <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem', padding: 12 }}>Loading…</div>}
        {!loading && orders.length === 0 && (
          <div style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)', gridColumn: '1 / -1' }}>
            <Truck size={32} style={{ opacity: 0.3, marginBottom: 8 }} />
            <p style={{ fontSize: '0.85rem' }}>No deliveries assigned to you yet.</p>
          </div>
        )}

        {orders.map((o) => {
          const sColor = STATUS_COLOR[o.delivery_status] || '#888';
          const activeOrder = !['delivered', 'failed'].includes(o.delivery_status);
          return (
            <div key={o.delivery_id} className="animate-slide-up" style={{
              background: 'var(--surface)', border: '1px solid var(--surface-border)',
              borderLeft: `3px solid ${sColor}`, borderRadius: 12, padding: 16,
              display: 'flex', flexDirection: 'column', gap: 12, opacity: activeOrder ? 1 : 0.6,
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ fontWeight: 700, fontSize: '0.95rem', fontFamily: "'Playfair Display SC', serif" }}>{o.order_no}</div>
                <span style={{ fontSize: '0.68rem', fontWeight: 700, background: `${sColor}18`, color: sColor, border: `1px solid ${sColor}30`, padding: '2px 8px', borderRadius: 999 }}>
                  {STATUS_LABEL[o.delivery_status] || o.delivery_status}
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                {o.customer_name && <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><User size={13} /> {o.customer_name}{o.customer_phone ? ` · ${o.customer_phone}` : ''}</span>}
                {o.address && <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><MapPin size={13} /> {o.address}</span>}
                {o.total && <span style={{ fontWeight: 600, color: 'var(--gold)' }}>{fmt(o.total)} ETB</span>}
                {o.order_time && <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><Clock size={13} /> {new Date(o.order_time).toLocaleString()}</span>}
              </div>

              {activeOrder && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {['assigned'].includes(o.delivery_status) && (
                    <button className="btn btn-gold" style={{ height: 34, fontSize: '0.78rem', gap: 6 }} onClick={() => advance(o.delivery_id, 'out')}>
                      <Navigation size={13} /> Out for Delivery
                    </button>
                  )}
                  {['assigned', 'out_for_delivery'].includes(o.delivery_status) && (
                    <button className="btn btn-secondary" style={{ height: 34, fontSize: '0.78rem', gap: 6 }} onClick={() => { setQrOpen(true); setQrMode('scan'); setQrError(''); setQrInfo(null); setQrToken(''); }}>
                      <ScanLine size={13} /> Complete via QR
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* QR verification modal */}
      {qrOpen && (
        <div className="qr-modal-overlay" style={{
          position: 'fixed', inset: 0, zIndex: 1000,
          background: 'rgba(5,8,15,0.78)', backdropFilter: 'blur(6px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
        }}>
          <div className="animate-slide-up" style={{
            width: '100%', maxWidth: 460, maxHeight: '92vh', overflowY: 'auto',
            background: 'var(--surface)', border: '1px solid var(--surface-border)',
            borderRadius: 16, padding: 24, display: 'flex', flexDirection: 'column', gap: 14,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: '1rem' }}>
                <ScanLine size={18} color="var(--gold)" />
                {qrMode === 'review' ? 'Verify & Confirm Delivery' : qrMode === 'done' ? 'Delivery Completed' : 'Scan Delivery QR'}
              </div>
              <button onClick={closeQr} style={{ background: 'transparent', border: 0, cursor: 'pointer', color: 'var(--text-muted)', padding: 4 }}>
                <X size={18} />
              </button>
            </div>

            {qrMode === 'scan' && (
              <>
                <QrCameraScanner active={qrOpen} onResult={verifyScanned} onError={(m) => setQrError(m)} />
                <p style={{ color: 'var(--text-muted)', fontSize: '0.75rem', margin: 0 }}>
                  Point the camera at the customer&apos;s delivery QR. Hold steady until it scans.
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ flex: 1, height: 1, background: 'var(--surface-border)' }} />
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>or type it manually</span>
                  <div style={{ flex: 1, height: 1, background: 'var(--surface-border)' }} />
                </div>
                <form onSubmit={(e) => { e.preventDefault(); const v = new FormData(e.currentTarget).get('qr'); verifyScanned(String(v || '').trim()); }} style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="input-field"
                    name="qr"
                    placeholder="Paste the QR token"
                    disabled={qrBusy}
                    style={{ flex: 1, height: 38 }}
                  />
                  <button type="submit" className="btn btn-gold" style={{ height: 38, fontSize: '0.8rem', whiteSpace: 'nowrap' }} disabled={qrBusy}>
                    {qrBusy ? <Loader2 size={14} className="spin" /> : 'Verify'}
                  </button>
                </form>
              </>
            )}

            {qrError && (
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, background: 'var(--danger-bg)', border: '1px solid var(--danger)', color: 'var(--danger)', padding: '10px 12px', borderRadius: 10, fontSize: '0.8rem' }}>
                <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                <div>{qrError}</div>
              </div>
            )}

            {qrMode === 'review' && qrInfo && (
              <>
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem',
                  background: '#34D39912', border: '1px solid #34D39940', color: '#34D399',
                  padding: '8px 12px', borderRadius: 10,
                }}>
                  <ShieldCheck size={15} /> Verified — payment confirmed &amp; assigned to you
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, background: 'var(--surface-2)', border: '1px solid var(--surface-border)', borderRadius: 12, padding: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 700, fontFamily: "'Playfair Display SC', serif", fontSize: '1rem' }}>{qrInfo.order_no}</span>
                    <span style={{ fontWeight: 600, color: 'var(--gold)' }}>{fmt(qrInfo.total)} ETB</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    {qrInfo.customer_name && <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><User size={13} /> {qrInfo.customer_name}{qrInfo.customer_phone ? ` · ${qrInfo.customer_phone}` : ''}</span>}
                    {qrInfo.address && <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><MapPin size={13} /> {qrInfo.address}</span>}
                    {qrInfo.ordered_at && <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><Clock size={13} /> {new Date(qrInfo.ordered_at).toLocaleString()}</span>}
                  </div>
                </div>
                <button
                  className="btn btn-success"
                  style={{ width: '100%', height: 46, fontSize: '0.9rem', gap: 8 }}
                  onClick={confirmScanned}
                  disabled={qrBusy}
                >
                  {qrBusy ? <Loader2 size={16} className="spin" /> : <CheckCircle2 size={16} />} Confirm Delivered
                </button>
                <button className="btn btn-secondary" style={{ width: '100%', height: 40 }} onClick={() => { setQrMode('scan'); setQrError(''); setQrInfo(null); }}>
                  Rescan
                </button>
              </>
            )}

            {qrMode === 'done' && qrInfo && (
              <>
                <div style={{ textAlign: 'center', padding: '10px 0' }}>
                  <CheckCircle2 size={44} color="#34D399" />
                </div>
                <p style={{ textAlign: 'center', fontSize: '0.9rem', color: 'var(--text-secondary)', margin: 0 }}>
                  Order <strong style={{ color: 'var(--primary)' }}>{qrInfo.order_no}</strong> is marked delivered.
                  The QR is now invalid and cannot be reused.
                </p>
                <button className="btn btn-primary" style={{ width: '100%', height: 44 }} onClick={closeQr}>Done</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default MyDeliveries;

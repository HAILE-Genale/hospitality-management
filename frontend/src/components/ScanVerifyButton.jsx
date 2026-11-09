import { useCallback, useState } from 'react';
import {
  ScanLine, X, Loader2, ShieldCheck, CheckCircle2, AlertCircle,
  User, MapPin, Clock,
} from 'lucide-react';
import QrCameraScanner from './QrCameraScanner';
import { API_BASE } from '../api';

const fmt = (n) => Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

const STATUS_LABEL = {
  new: 'New', confirmed: 'Confirmed', preparing: 'Preparing', ready: 'Ready', served: 'Served',
  out_for_delivery: 'Out for Delivery', delivered: 'Delivered', cancelled: 'Cancelled',
  pending: 'Pending', paid: 'Paid', pending_payment: 'Pending Payment',
  checked_in: 'Checked In', checked_out: 'Checked Out', assigned: 'Assigned',
};

const parseScan = (raw) => {
  const value = String(raw || '').trim();
  try {
    const url = new URL(value, window.location.origin);
    const match = url.pathname.match(/\/verify\/(order|reservation)\/([^/?#]+)/i);
    if (match) return { type: match[1].toLowerCase(), no: decodeURIComponent(match[2]) };
    if (/\/menu\/?$/i.test(url.pathname)) return { type: 'menu', no: '' };
  } catch {
    /* not a URL - fall through */
  }
  if (/^ORD-/i.test(value)) return { type: 'order', no: value };
  if (/^RSV-/i.test(value)) return { type: 'reservation', no: value };
  return { type: 'delivery', no: value };
};

const ScanVerifyButton = () => {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState('scan');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState(null);
  const [kind, setKind] = useState('delivery');
  const [token, setToken] = useState('');

  const reset = () => {
    setMode('scan');
    setBusy(false);
    setError('');
    setInfo(null);
    setKind('delivery');
    setToken('');
  };

  const openScanner = () => {
    reset();
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    reset();
  };

  const verifyToken = useCallback(async (raw) => {
    const scan = parseScan(raw);
    if (!scan.no && scan.type !== 'menu') return;
    setToken(scan.no);
    setKind(scan.type);
    setBusy(true);
    setError('');
    try {
      if (scan.type === 'menu') {
        setMode('menu');
        return;
      }

      if (scan.type === 'order' || scan.type === 'reservation') {
        const res = await fetch(
          `${API_BASE}?action=verify&type=${encodeURIComponent(scan.type)}&no=${encodeURIComponent(scan.no)}`,
          { cache: 'no-store' },
        );
        const data = await res.json();
        if (!res.ok || !data.record) throw new Error(data.error || 'Not found');
        setInfo(data.record);
        setMode('record');
        return;
      }

      const res = await fetch(`${API_BASE}?action=delivery_verify`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: scan.no }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Invalid QR code');
      setInfo(data.delivery);
      setMode('review');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }, []);

  const confirm = async () => {
    if (!info) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}?action=delivery_confirm`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Could not confirm delivery');
      setInfo({ ...info, order_no: data.delivery?.order_no || info.order_no });
      setMode('done');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        className="btn btn-ghost"
        onClick={openScanner}
        title="Scan a delivery QR to verify"
        style={{ padding: '8px 10px', borderRadius: 8, gap: 6, fontSize: '0.8rem' }}
      >
        <ScanLine size={17} />
        <span className="scan-verify-label">Scan to verify</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Scan to verify delivery"
          style={{
            position: 'fixed', inset: 0, zIndex: 1000,
            background: 'rgba(5,8,15,0.78)', backdropFilter: 'blur(6px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
          }}
        >
          <div
            className="animate-slide-up"
            style={{
              width: '100%', maxWidth: 460, maxHeight: '92vh', overflowY: 'auto',
              background: 'var(--surface)', border: '1px solid var(--surface-border)',
              borderRadius: 16, padding: 24, display: 'flex', flexDirection: 'column', gap: 14,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: '1rem' }}>
                <ScanLine size={18} color="var(--gold)" />
                {mode === 'review' ? 'Verify & Confirm Delivery'
                  : mode === 'done' ? 'Delivery Completed'
                  : mode === 'record' ? `Verified ${kind === 'reservation' ? 'Reservation' : 'Order'}`
                  : mode === 'menu' ? 'Customer Menu QR'
                  : 'Scan QR to Verify'}
              </div>
              <button
                onClick={close}
                aria-label="Close scanner"
                style={{ background: 'transparent', border: 0, cursor: 'pointer', color: 'var(--text-muted)', padding: 4 }}
              >
                <X size={18} />
              </button>
            </div>

            {mode === 'scan' && (
              <>
                <QrCameraScanner active={open} onResult={verifyToken} onError={(m) => setError(m)} />
                <p style={{ color: 'var(--text-muted)', fontSize: '0.75rem', margin: 0 }}>
                  Scan any QR generated by the system — order, reservation, menu or delivery.
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ flex: 1, height: 1, background: 'var(--surface-border)' }} />
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>or enter it manually</span>
                  <div style={{ flex: 1, height: 1, background: 'var(--surface-border)' }} />
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    verifyToken(new FormData(e.currentTarget).get('qr'));
                  }}
                  style={{ display: 'flex', gap: 8 }}
                >
                  <input
                    className="input-field"
                    name="qr"
                    placeholder="Paste or type the QR content"
                    disabled={busy}
                    style={{ flex: 1, height: 38 }}
                  />
                  <button type="submit" className="btn btn-gold" style={{ height: 38, fontSize: '0.8rem', whiteSpace: 'nowrap' }} disabled={busy}>
                    {busy ? <Loader2 size={14} className="spin" /> : 'Verify'}
                  </button>
                </form>
              </>
            )}

            {error && (
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, background: 'var(--danger-bg)', border: '1px solid var(--danger)', color: 'var(--danger)', padding: '10px 12px', borderRadius: 10, fontSize: '0.8rem' }}>
                <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                <div>{error}</div>
              </div>
            )}

            {mode === 'review' && info && (
              <>
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem',
                  background: '#34D39912', border: '1px solid #34D39940', color: '#34D399',
                  padding: '8px 12px', borderRadius: 10,
                }}>
                  <ShieldCheck size={15} /> Verified — payment confirmed
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, background: 'var(--surface-2)', border: '1px solid var(--surface-border)', borderRadius: 12, padding: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 700, fontFamily: "'Playfair Display SC', serif", fontSize: '1rem' }}>{info.order_no}</span>
                    <span style={{ fontWeight: 600, color: 'var(--gold)' }}>{fmt(info.total)} ETB</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    {info.customer_name && (
                      <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <User size={13} /> {info.customer_name}{info.customer_phone ? ` · ${info.customer_phone}` : ''}
                      </span>
                    )}
                    {info.address && <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><MapPin size={13} /> {info.address}</span>}
                    {info.ordered_at && <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><Clock size={13} /> {new Date(info.ordered_at).toLocaleString()}</span>}
                  </div>
                </div>
                <button className="btn btn-success" style={{ width: '100%', height: 46, fontSize: '0.9rem', gap: 8 }} onClick={confirm} disabled={busy}>
                  {busy ? <Loader2 size={16} className="spin" /> : <CheckCircle2 size={16} />} Confirm Delivered
                </button>
                <button className="btn btn-secondary" style={{ width: '100%', height: 40 }} onClick={reset}>
                  Rescan
                </button>
              </>
            )}

            {mode === 'record' && info && (
              <>
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem',
                  background: '#34D39912', border: '1px solid #34D39940', color: '#34D399',
                  padding: '8px 12px', borderRadius: 10,
                }}>
                  <ShieldCheck size={15} /> Valid {kind} QR
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, background: 'var(--surface-2)', border: '1px solid var(--surface-border)', borderRadius: 12, padding: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 700, fontFamily: "'Playfair Display SC', serif", fontSize: '1rem' }}>
                      {info.order_no || info.reservation_no}
                    </span>
                    <span style={{ fontWeight: 600, color: 'var(--gold)' }}>{fmt(info.total)} {info.currency || 'ETB'}</span>
                  </div>
                  <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'capitalize' }}>
                    Status: {STATUS_LABEL[info.status] || info.status}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    {info.customer_name && (
                      <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <User size={13} /> {info.customer_name}{info.customer_phone ? ` · ${info.customer_phone}` : ''}
                      </span>
                    )}
                    {kind === 'reservation' && info.room_no && (
                      <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <MapPin size={13} /> Room {info.room_no}{info.room_type ? ` · ${info.room_type}` : ''}
                      </span>
                    )}
                    {kind === 'reservation' && info.check_in && (
                      <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <Clock size={13} /> {info.check_in} → {info.check_out}
                      </span>
                    )}
                    {kind === 'order' && info.delivery_status && (
                      <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <MapPin size={13} /> Delivery: {String(info.delivery_status).replace(/_/g, ' ')}
                      </span>
                    )}
                  </div>
                </div>
                <button className="btn btn-secondary" style={{ width: '100%', height: 40 }} onClick={reset}>
                  Scan another
                </button>
                <button className="btn btn-primary" style={{ width: '100%', height: 44 }} onClick={close}>Done</button>
              </>
            )}

            {mode === 'menu' && (
              <>
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem',
                  background: '#34D39912', border: '1px solid #34D39940', color: '#34D399',
                  padding: '8px 12px', borderRadius: 10,
                }}>
                  <ShieldCheck size={15} /> Valid customer menu QR
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0 }}>
                  This QR opens the live customer menu. It is not linked to a specific order or
                  reservation, so there is nothing to confirm here.
                </p>
                <button className="btn btn-secondary" style={{ width: '100%', height: 40 }} onClick={reset}>
                  Scan another
                </button>
                <button className="btn btn-primary" style={{ width: '100%', height: 44 }} onClick={close}>Done</button>
              </>
            )}

            {mode === 'done' && info && (
              <>
                <div style={{ textAlign: 'center', padding: '10px 0' }}>
                  <CheckCircle2 size={44} color="#34D399" />
                </div>
                <p style={{ textAlign: 'center', fontSize: '0.9rem', color: 'var(--text-secondary)', margin: 0 }}>
                  Order <strong style={{ color: 'var(--primary)' }}>{info.order_no}</strong> is marked delivered.
                  The QR is now invalid and cannot be reused.
                </p>
                <button className="btn btn-primary" style={{ width: '100%', height: 44 }} onClick={close}>Done</button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default ScanVerifyButton;

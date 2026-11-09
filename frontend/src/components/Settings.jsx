import { Store, Wallet, Shield, CreditCard, QrCode, Copy, Check, Printer, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../api';
import { clearPaymentConfigCache } from '../utils/usePaymentConfig';

const Settings = () => {
  const [branches, setBranches] = useState([]);
  const [copied, setCopied] = useState(false);
  const [menuUrl, setMenuUrl] = useState(`${window.location.origin}${import.meta.env.BASE_URL}menu`);
  const [payConfig, setPayConfig] = useState(null);
  const [health, setHealth] = useState(null);
  const [healthOpen, setHealthOpen] = useState(false);

  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=520x520&data=${encodeURIComponent(menuUrl)}`;

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(menuUrl); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ }
  };

  const printMenuQr = () => {
    const w = window.open('', '_blank', 'width=460,height=600');
    if (!w) return;
    w.document.write(`<!DOCTYPE html><html><head><title>Menu QR Code</title></head>
      <body style="font-family:Arial,sans-serif;text-align:center;padding:24px;background:#fff;color:#000">
        <h2 style="font-size:20px;margin:0 0 4px">Scan to View Menu</h2>
        <p style="color:#555;font-size:14px;margin:0 0 20px">Show available food &amp; prices right on your table</p>
        <div style="background:#fff;display:inline-block;padding:16px;border:1px solid #ddd;border-radius:8px">
          <img src="${qrSrc}" alt="Menu QR" style="width:320px;height:320px" />
        </div>
        <p style="font-size:14px;color:#555;margin-top:16px;word-break:break-all">${menuUrl}</p>
      </body></html>`);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 400);
  };

  useEffect(() => {
    api.get('branches').then((rows) => setBranches(rows)).catch(() => {});
    api.get('app_info')
      .then((info) => {
        const host = window.location.hostname;
        const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '::1';
        const origin = isLocal ? `http://${info?.lan_ip || host}` : window.location.origin;
        setMenuUrl(`${origin}${import.meta.env.BASE_URL}menu`);
      })
      .catch(() => {});
    // Real gateway state, straight from the server — no guessing in the UI.
    clearPaymentConfigCache();
    api.get('payment_config').then(setPayConfig).catch(() => {});
  }, []);

  const loadHealth = () => {
    setHealthOpen(true);
    if (health) return;
    api.get('payment_health').then(setHealth).catch(() => setHealth({ ok: false, summary: 'Could not read the environment report', checks: [] }));
  };

  return (
    <div className="animate-fade-in delay-100">
      <div style={{ marginBottom: '24px' }}>
        <h2 style={{ fontSize: '1.75rem', fontWeight: '700', margin: 0, letterSpacing: '-0.025em' }}>System Settings</h2>
        <p className="text-muted text-sm">Branches, gateways and account configuration.</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
        <div className="glass-card" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
            <QrCode size={20} color="var(--secondary)" />
            <h3 style={{ fontSize: '1.125rem', fontWeight: '600', margin: 0 }}>Customer Menu QR</h3>
          </div>
          <p className="text-muted text-sm" style={{ marginTop: 0 }}>
            Print this QR code and place it on tables so customers can scan and see the full menu (available &amp; unavailable items) with prices.
          </p>
          <p className="text-muted text-sm" style={{ marginTop: 0, color: 'var(--warning)' }}>
            Keep your phone on the same Wi-Fi / hotspot as this computer, then scan — it opens the live menu with food &amp; prices.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', margin: '20px 0' }}>
            <img src={qrSrc} alt="Menu QR code" style={{ background: '#fff', padding: '8px', borderRadius: '10px', maxWidth: '220px', width: '100%' }} />
          </div>
          <div style={{ background: 'rgba(0,0,0,0.2)', padding: '10px 12px', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ flexGrow: 1, fontSize: '0.8rem', color: 'var(--text-secondary)', wordBreak: 'break-all' }}>{menuUrl}</span>
            <button onClick={copyLink} style={{ background: 'transparent', border: '1px solid var(--primary)', color: 'var(--primary)', padding: '5px 10px', borderRadius: '6px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.8rem' }}>
              {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <button className="btn btn-primary" style={{ width: '100%', marginTop: '14px' }} onClick={printMenuQr}>
            <Printer size={16} /> Print Table QR
          </button>
        </div>

        <div className="glass-card" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
            <Store size={20} color="var(--secondary)" />
            <h3 style={{ fontSize: '1.125rem', fontWeight: '600', margin: 0 }}>Branches</h3>
          </div>
          {branches.length === 0 ? (
            <p className="text-muted text-sm">Loading branches…</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {branches.map((b) => (
                <div key={b.id} style={{ background: 'rgba(0,0,0,0.2)', padding: '12px 14px', borderRadius: '8px', display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontWeight: '600' }}>{b.name}</span>
                  <span className="text-muted text-sm">{b.currency}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
            <Wallet size={20} color="var(--secondary)" />
            <h3 style={{ fontSize: '1.125rem', fontWeight: '600', margin: 0 }}>Payment Gateways</h3>
            <button
              onClick={loadHealth}
              style={{
                marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: '6px',
                background: 'transparent', border: '1px solid var(--surface-border)', color: 'var(--secondary)',
                borderRadius: '8px', padding: '5px 10px', fontSize: '0.78rem', cursor: 'pointer',
              }}
            >
              <Shield size={13} /> Check environment
            </button>
          </div>

          {/* Status is read from the server, so it reflects what is actually in
              .env right now — no guessing, no rebuild needed after a key change. */}
          {(() => {
            const rows = payConfig?.gateways?.length
              ? payConfig.gateways.map((g) => ({
                  name: g.code === 'chapa' ? 'Chapa' : 'Cash',
                  online: !!g.online,
                  ready: !!g.ready,
                  mode: g.code === 'chapa' ? payConfig?.chapa?.mode : null,
                }))
              : [{ name: 'Cash', online: false, ready: true, mode: null }];

            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {rows.map((g) => (
                  <div key={g.name} style={{ background: 'rgba(0,0,0,0.2)', padding: '12px 14px', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span style={{ color: 'var(--secondary)' }}><CreditCard size={16} /></span>
                    <span style={{ fontWeight: '600' }}>{g.name}</span>
                    {g.mode === 'test' && (
                      <span style={{ fontSize: '0.68rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--warning)', background: 'rgba(251,191,36,0.12)', border: '1px solid rgba(251,191,36,0.35)', padding: '2px 7px', borderRadius: '100px' }}>
                        Sandbox
                      </span>
                    )}
                    <span style={{ marginLeft: 'auto', fontSize: '0.8rem', color: g.ready ? 'var(--success)' : g.online ? 'var(--warning)' : 'var(--text-muted)' }}>
                      {g.ready ? (g.online ? `Active${g.mode ? ` · ${g.mode} mode` : ''}` : 'Active') : g.online ? 'Not configured — see Check environment' : 'Unavailable'}
                    </span>
                  </div>
                ))}
                {payConfig && !payConfig.online_ready && (
                  <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Customers can only pay in cash until Chapa keys are added to <code>.env</code>.
                  </p>
                )}
              </div>
            );
          })()}

          {healthOpen && health && (
            <div style={{ marginTop: '14px', background: 'rgba(0,0,0,0.25)', border: '1px solid var(--surface-border)', borderRadius: '10px', padding: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '600', marginBottom: '10px' }}>
                {health.ok ? <CheckCircle2 size={16} color="var(--success)" /> : <AlertTriangle size={16} color="var(--warning)" />}
                {health.summary || 'Environment report'}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', fontSize: '0.82rem' }}>
                {(health.checks || []).map((c) => (
                  <div key={c.key} style={{ display: 'flex', gap: '9px', alignItems: 'flex-start' }}>
                    {c.status === 'ok'
                      ? <CheckCircle2 size={14} color="var(--success)" style={{ marginTop: 2, flexShrink: 0 }} />
                      : <AlertTriangle size={14} color={c.status === 'error' ? 'var(--danger)' : 'var(--warning)'} style={{ marginTop: 2, flexShrink: 0 }} />}
                    <span>
                      <strong>{c.label}</strong> — {c.detail}
                      {c.fix && <span style={{ display: 'block', color: 'var(--text-muted)' }}>{c.fix}</span>}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="glass-card" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
            <Shield size={20} color="var(--secondary)" />
            <h3 style={{ fontSize: '1.125rem', fontWeight: '600', margin: 0 }}>Roles &amp; Access</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {[
              { name: 'Administrator', desc: 'Full access to all modules and reports' },
              { name: 'Manager', desc: 'POS, rooms, kitchen, delivery & reports' },
              { name: 'Cashier', desc: 'POS and register operations' },
              { name: 'Kitchen', desc: 'Kitchen display only' },
              { name: 'Driver', desc: 'Delivery board with live map' },
            ].map((r) => (
              <div key={r.name} style={{ background: 'rgba(0,0,0,0.2)', padding: '12px 14px', borderRadius: '8px' }}>
                <div style={{ fontWeight: '600' }}>{r.name}</div>
                <div className="text-muted text-sm">{r.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;

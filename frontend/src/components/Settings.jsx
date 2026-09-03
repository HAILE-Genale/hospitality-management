import { Store, Wallet, Shield, CreditCard, QrCode, Copy, Check, Printer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../api';

const Settings = () => {
  const [branches, setBranches] = useState([]);
  const [copied, setCopied] = useState(false);

  const menuUrl = `${window.location.origin}${import.meta.env.BASE_URL}menu`;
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
  }, []);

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
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {[
              { name: 'Cash', status: 'Active', icon: <CreditCard size={16} /> },
              { name: 'Chapa', status: 'Needs credentials (CHAPA_SECRET)', icon: <CreditCard size={16} /> },
              { name: 'Telebirr', status: 'Needs credentials (TELEBIRR keys)', icon: <CreditCard size={16} /> },
            ].map((g) => (
              <div key={g.name} style={{ background: 'rgba(0,0,0,0.2)', padding: '12px 14px', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span style={{ color: 'var(--secondary)' }}>{g.icon}</span>
                <span style={{ fontWeight: '600' }}>{g.name}</span>
                <span style={{ marginLeft: 'auto', fontSize: '0.8rem', color: g.status === 'Active' ? 'var(--success)' : 'var(--warning)' }}>{g.status}</span>
              </div>
            ))}
          </div>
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

import { QRCodeCanvas } from 'qrcode.react';
import { Download } from 'lucide-react';

const QRPrintCard = ({ title, subtitle, value, url }) => {
  const handleDownload = () => {
    const canvas = document.getElementById(`qrc-${value}`);
    if (!canvas) return;
    const png = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = png;
    a.download = `${value || 'qr-code'}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="glass-card" style={{ padding: '24px', textAlign: 'center' }}>
      <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: '0 0 4px' }}>{title}</h3>
      {subtitle && <p className="text-muted text-sm" style={{ margin: '0 0 16px' }}>{subtitle}</p>}
      <div style={{
        display: 'inline-block', background: '#fff', padding: '12px', borderRadius: '10px',
        boxShadow: '0 2px 10px rgba(0,0,0,0.12)', marginBottom: '12px',
      }}>
        <QRCodeCanvas id={`qrc-${value}`} value={url} size={160} fgColor="#0B0F19" bgColor="#ffffff" level="M" />
      </div>
      <div style={{ fontWeight: 700, letterSpacing: '0.03em', marginBottom: '4px' }}>{value}</div>
      <button className="btn btn-primary" style={{ marginTop: '12px', width: '100%' }} onClick={handleDownload}>
        <Download size={16} /> Download QR Code
      </button>
    </div>
  );
};

export default QRPrintCard;

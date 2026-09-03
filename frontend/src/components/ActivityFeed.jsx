import { Clock, Download } from 'lucide-react';

const ActivityFeed = ({ logs }) => {
  const downloadCSV = () => {
    if (!logs || logs.length === 0) return;
    
    // Create CSV content
    const headers = ['User', 'Action', 'Target', 'Time'];
    const rows = logs.map(log => [
      `"${log.user}"`,
      `"${log.action}"`,
      `"${log.target}"`,
      `"${log.time}"`
    ]);
    
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    
    // Create a Blob and trigger download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'activity_report.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="glass-panel" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={{ padding: '20px', borderBottom: '1px solid var(--surface-border)', background: 'rgba(2, 6, 23, 0.4)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h3 style={{ fontSize: '1.25rem', fontWeight: '600', margin: 0 }}>Activity Report</h3>
          <p className="text-muted text-sm" style={{ marginTop: '4px', marginBottom: 0 }}>Real-time system audit logs</p>
        </div>
        <button 
          onClick={downloadCSV}
          disabled={logs.length === 0}
          style={{ 
            display: 'flex', alignItems: 'center', gap: '8px', 
            background: 'rgba(212, 175, 55, 0.1)', border: '1px solid var(--surface-border)', 
            color: 'var(--secondary)', padding: '8px 12px', borderRadius: '8px', 
            cursor: logs.length === 0 ? 'not-allowed' : 'pointer', fontWeight: '600', fontSize: '0.875rem',
            opacity: logs.length === 0 ? 0.5 : 1, transition: 'all 0.2s'
          }}
          onMouseOver={(e) => { if (logs.length > 0) e.currentTarget.style.background = 'rgba(212, 175, 55, 0.2)' }}
          onMouseOut={(e) => { if (logs.length > 0) e.currentTarget.style.background = 'rgba(212, 175, 55, 0.1)' }}
        >
          <Download size={16} /> Export CSV
        </button>
      </div>
      
      <div style={{ flexGrow: 1, overflowY: 'auto', padding: '20px' }}>
        {logs.length === 0 ? (
          <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)' }}>
            No recent activity
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {logs.map((log, i) => (
              <div key={i} style={{ display: 'flex', gap: '16px' }}>
                <div style={{ 
                  width: '40px', 
                  height: '40px', 
                  borderRadius: '50%', 
                  background: 'rgba(37, 99, 235, 0.1)', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  flexShrink: 0,
                  border: '1px solid rgba(37, 99, 235, 0.3)'
                }}>
                  {log.icon || <Clock size={18} color="var(--primary)" />}
                </div>
                <div style={{ flexGrow: 1 }}>
                  <div style={{ fontSize: '0.9rem', marginBottom: '4px' }}>
                    <span style={{ fontWeight: '600', color: 'var(--text-primary)' }}>{log.user}</span> {log.action} <span style={{ fontWeight: '600', color: 'var(--secondary)' }}>{log.target}</span>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    {log.time}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ActivityFeed;

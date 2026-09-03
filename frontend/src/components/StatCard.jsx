import { TrendingUp, Users, Home, Package } from 'lucide-react';

const icons = {
  'Today sales': <TrendingUp size={24} color="var(--success)" />,
  'Orders today': <Package size={24} color="var(--info)" />,
  'Rooms': <Home size={24} color="var(--secondary)" />,
  'Pending delivery': <Users size={24} color="var(--warning)" />
};

const StatCard = ({ title, value, index }) => {
  const icon = icons[title] || <TrendingUp size={24} color="var(--primary)" />;
  const delayClass = `delay-${(index % 3 + 1) * 100}`;

  return (
    <div className={`glass-card animate-slide-up ${delayClass}`} style={{ padding: '24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <div>
        <p className="text-muted text-sm" style={{ marginBottom: '8px', fontWeight: '500', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{title}</p>
        <h3 style={{ fontSize: '2rem', fontWeight: '700', margin: 0 }}>{value}</h3>
      </div>
      <div style={{ 
        width: '48px', 
        height: '48px', 
        borderRadius: '12px', 
        background: 'rgba(255, 255, 255, 0.05)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: 'inset 0 2px 4px rgba(255,255,255,0.05)'
      }}>
        {icon}
      </div>
    </div>
  );
};

export default StatCard;

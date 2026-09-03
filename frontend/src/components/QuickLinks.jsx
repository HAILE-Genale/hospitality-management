import { Monitor, Smartphone, ChefHat, Bed, Truck } from 'lucide-react';

const links = [
  { name: 'POS', url: 'pos.php', icon: <Monitor size={20} />, color: 'var(--primary)' },
  { name: 'Digital Menu', url: 'menu.php?branch=1', icon: <Smartphone size={20} />, color: 'var(--success)' },
  { name: 'Kitchen Display', url: 'kitchen.php', icon: <ChefHat size={20} />, color: 'var(--warning)' },
  { name: 'Hotel Reservations', url: 'rooms.php', icon: <Bed size={20} />, color: 'var(--info)' },
  { name: 'Delivery', url: 'delivery.php', icon: <Truck size={20} />, color: 'var(--secondary)' },
];

const QuickLinks = () => {
  return (
    <div className="glass-panel animate-fade-in delay-300" style={{ padding: '24px', height: '100%' }}>
      <h3 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '20px', letterSpacing: '-0.025em' }}>Quick links</h3>
      
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {links.map((link, i) => (
          <a
            key={i}
            href={`${import.meta.env.BASE_URL}${link.url}`}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
              padding: '16px',
              borderRadius: '12px',
              textDecoration: 'none',
              color: 'var(--text-primary)',
              background: 'rgba(15, 23, 42, 0.4)',
              border: '1px solid rgba(255,255,255,0.05)',
              transition: 'all 0.3s ease',
              position: 'relative',
              overflow: 'hidden'
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.background = 'rgba(30, 41, 59, 0.8)';
              e.currentTarget.style.transform = 'translateX(4px)';
              e.currentTarget.style.borderColor = link.color;
              e.currentTarget.style.boxShadow = `0 4px 12px ${link.color}20`;
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.background = 'rgba(15, 23, 42, 0.4)';
              e.currentTarget.style.transform = 'translateX(0)';
              e.currentTarget.style.borderColor = 'rgba(255,255,255,0.05)';
              e.currentTarget.style.boxShadow = 'none';
            }}
          >
            <div style={{ 
              color: link.color,
              background: `${link.color}15`,
              padding: '10px',
              borderRadius: '10px',
              display: 'flex'
            }}>
              {link.icon}
            </div>
            <span style={{ fontWeight: '500' }}>{link.name}</span>
            <div style={{ flexGrow: 1 }} />
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.5 }}>
              <path d="m9 18 6-6-6-6"/>
            </svg>
          </a>
        ))}
      </div>
    </div>
  );
};

export default QuickLinks;

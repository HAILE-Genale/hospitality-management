import { Utensils, Clock, BedDouble, Phone, Star } from 'lucide-react';
import '../styles/WhyUs.css';

/**
 * WhyUs Component
 * 
 * Displays four key reasons to choose our service with icons and descriptions.
 * Features a clean grid layout with animated entrance.
 * 
 * @component
 * @returns {JSX.Element}
 * 
 * @example
 * <WhyUs />
 */
function WhyUs() {
  const features = [
    {
      icon: <Utensils size={22} />,
      color: '#D4AF37',
      title: 'Fresh Every Time',
      desc: 'Made to order — no pre-packaged shortcuts. Real ingredients, real flavour.',
    },
    {
      icon: <Clock size={22} />,
      color: '#60A5FA',
      title: 'Lightning Fast',
      desc: 'Average order ready in 15 min. Delivery tracked in real-time.',
    },
    {
      icon: <BedDouble size={22} />,
      color: '#34D399',
      title: 'Luxury Rooms',
      desc: 'Modern, clean rooms with instant online booking and best-rate guarantee.',
    },
    {
      icon: <Phone size={22} />,
      color: '#F472B6',
      title: '24/7 Support',
      desc: 'Need help? Our team is always on call — reach us anytime.',
    },
  ];

  return (
    <section className="why-us-section">
      <div className="why-us-container">
        {/* Header */}
        <div className="why-us-header">
          <div className="why-us-badge">
            <Star size={12} color="#D4AF37" fill="#D4AF37" />
            <span>WHY CHOOSE US</span>
          </div>
          <h2 className="why-us-title">
            Everything You Need,{' '}
            <span className="why-us-accent">In One Place</span>
          </h2>
        </div>

        {/* Features grid */}
        <div className="why-us-grid">
          {features.map((feature) => (
            <div key={feature.title} className="feature-card">
              {/* Icon container */}
              <div
                className="feature-icon-box"
                style={{
                  background: `${feature.color}18`,
                  borderColor: `${feature.color}30`,
                }}
              >
                <span style={{ color: feature.color }}>{feature.icon}</span>
              </div>
              {/* Content */}
              <h3 className="feature-title">{feature.title}</h3>
              <p className="feature-desc">{feature.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default WhyUs;

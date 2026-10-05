import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import '../styles/ServiceCard.css';

/**
 * ServiceCard Component
 * 
 * Reusable card for displaying a service (Food, Rooms, Delivery).
 * Features hover animations, image zoom, and gradient overlay.
 * 
 * @component
 * @param {Object} props
 * @param {string} props.img - Image URL for the card
 * @param {React.ReactNode} props.icon - Icon component to display
 * @param {string} props.title - Service title
 * @param {string} props.desc - Service description
 * @param {string} props.btnLabel - Call-to-action button label
 * @param {Function} props.onClick - Callback when button is clicked
 * @param {number} [props.delay=0] - Animation delay in milliseconds
 * 
 * @example
 * <ServiceCard
 *   img="/images/food.png"
 *   icon={<Utensils size={16} />}
 *   title="Restaurant & Food"
 *   desc="Order fresh, chef-crafted dishes delivered to your door."
 *   btnLabel="Order Now"
 *   onClick={() => navigate('/menu')}
 *   delay={0}
 * />
 */
function ServiceCard({ img, icon, title, desc, btnLabel, onClick, delay = 0 }) {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      className="service-card animate-slide-up"
      style={{ animationDelay: `${delay}ms` }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Image container with gradient overlay */}
      <div className="service-card-image">
        <img
          src={img}
          alt={title}
          className={`service-card-img ${hovered ? 'hovered' : ''}`}
        />
        {/* Gradient overlay */}
        <div className="service-card-overlay" />

        {/* Icon badge */}
        <div className="service-card-badge">
          <span className="service-card-icon">{icon}</span>
          <span className="service-card-badge-text">{title}</span>
        </div>
      </div>

      {/* Card body */}
      <div className="service-card-body">
        <p className="service-card-desc">{desc}</p>
        <button
          className="btn btn-gold btn-full"
          onClick={onClick}
        >
          {btnLabel} <ArrowRight size={15} />
        </button>
      </div>
    </div>
  );
}

export default ServiceCard;

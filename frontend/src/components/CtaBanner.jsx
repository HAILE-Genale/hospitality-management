import { Utensils, BedDouble } from 'lucide-react';
import '../styles/CtaBanner.css';

/**
 * CtaBanner Component
 * 
 * Large call-to-action banner with headline, description, and buttons.
 * Positioned between features and footer. Uses radial gradient background.
 * 
 * @component
 * @param {Object} props
 * @param {Function} props.onOrderFood - Callback for food order button
 * @param {Function} props.onBookRoom - Callback for room booking button
 * @returns {JSX.Element}
 * 
 * @example
 * <CtaBanner 
 *   onOrderFood={() => navigate('/menu')}
 *   onBookRoom={() => navigate('/menu?view=rooms')}
 * />
 */
function CtaBanner({ onOrderFood, onBookRoom }) {
  return (
    <section className="cta-banner">
      <div className="cta-banner-glow" />
      <div className="cta-banner-content">
        <h2 className="cta-banner-title">
          Ready to <span className="cta-accent">Order</span>?
        </h2>
        <p className="cta-banner-subtitle">
          No account needed — order food, book a room or track your delivery in seconds.
        </p>
        <div className="cta-banner-buttons">
          <button
            id="final-cta-menu"
            className="btn btn-gold btn-lg"
            onClick={onOrderFood}
          >
            <Utensils size={17} /> Browse Menu
          </button>
          <button
            id="final-cta-room"
            className="btn btn-secondary btn-lg"
            onClick={onBookRoom}
          >
            <BedDouble size={17} /> Book a Room
          </button>
        </div>
      </div>
    </section>
  );
}

export default CtaBanner;

import { Utensils, ArrowRight } from 'lucide-react';
import '../styles/CustomerNavbar.css';

/**
 * CustomerNavbar Component
 * 
 * Fixed navigation bar at top of page. Becomes more opaque and
 * adds border when user scrolls. Always displays primary CTA.
 * 
 * @component
 * @param {Object} props
 * @param {Function} props.onOrderFood - Callback when "Order Food" CTA is clicked
 * @param {boolean} props.scrolled - Whether page has been scrolled
 * 
 * @example
 * <CustomerNavbar 
 *   onOrderFood={() => navigate('/menu')}
 *   scrolled={window.scrollY > 50}
 * />
 */
function CustomerNavbar({ onOrderFood, scrolled }) {
  return (
    <header className={`navbar ${scrolled ? 'scrolled' : ''}`}>
      {/* Logo section */}
      <div className="navbar-logo">
        <div className="navbar-logo-icon">
          <Utensils size={17} color="#0B0F19" />
        </div>
        <span className="navbar-logo-text">
          Hospitality<span className="navbar-logo-accent">Hub</span>
        </span>
      </div>

      {/* CTA Button */}
      <div className="navbar-actions">
        <button
          id="nav-order-food"
          className="btn btn-gold"
          onClick={onOrderFood}
        >
          Order Food <ArrowRight size={14} />
        </button>
      </div>
    </header>
  );
}

export default CustomerNavbar;

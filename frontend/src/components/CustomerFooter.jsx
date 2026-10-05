import { Utensils, MapPin } from 'lucide-react';
import '../styles/CustomerFooter.css';

/**
 * CustomerFooter Component
 * 
 * Simple footer with logo, branding, and location/category info.
 * Minimal design, no excessive links or clutter.
 * 
 * @component
 * @returns {JSX.Element}
 * 
 * @example
 * <CustomerFooter />
 */
function CustomerFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="customer-footer">
      {/* Brand section */}
      <div className="footer-brand">
        <div className="footer-logo-icon">
          <Utensils size={15} color="#0B0F19" />
        </div>
        <span className="footer-brand-text">HospitalityHub</span>
      </div>

      {/* Location and copyright */}
      <div className="footer-info">
        <div className="footer-location">
          <MapPin size={12} />
          <span>Hotel • Restaurant • Café • Bar</span>
        </div>
        <span className="footer-copyright">© {currentYear}</span>
      </div>
    </footer>
  );
}

export default CustomerFooter;

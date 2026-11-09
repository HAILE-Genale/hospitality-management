import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import InstallPWA from './InstallPWA';
import CustomerNavbar from './CustomerNavbar';
import HeroSection from './HeroSection';
import TrustBar from './TrustBar';
import ServicesSection from './ServicesSection';
import WhyUs from './WhyUs';
import CtaBanner from './CtaBanner';
import CustomerFooter from './CustomerFooter';
import '../styles/Components.css';

/**
 * CustomerHome Component
 * 
 * Main landing page orchestrating all major sections:
 * - Navigation bar with scroll detection
 * - Hero section with parallax
 * - Trust metrics
 * - Services grid
 * - Why us features
 * - CTA banner
 * - Footer
 * 
 * Clean composition with all business logic extracted to sub-components.
 * 
 * @component
 * @returns {JSX.Element}
 * 
 * @example
 * <CustomerHome />
 */
function CustomerHome() {
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);

  /**
   * Track scroll position for navbar styling
   * Updates navbar styling when user scrolls past 50px threshold
   */
  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  /**
   * Navigation handlers
   * Route users to appropriate sections
   */
  const handleOrderFood = () => navigate('/menu');
  const handleBookRoom = () => navigate('/menu?view=rooms');
  const handleTrackOrder = () => navigate('/menu?view=track');

  return (
    <div className="customer-home">
      {/* PWA install prompt */}
      <InstallPWA />

      {/* Fixed navigation */}
      <CustomerNavbar onOrderFood={handleOrderFood} scrolled={scrolled} />

      {/* Hero section */}
      <HeroSection
        onOrderFood={handleOrderFood}
        onBookRoom={handleBookRoom}
        onTrack={handleTrackOrder}
      />

      {/* Social proof metrics */}
      <TrustBar />

      {/* Services showcase */}
      <ServicesSection
        onOrderFood={handleOrderFood}
        onBookRoom={handleBookRoom}
      />

      {/* Feature highlights */}
      <WhyUs />

      {/* Final CTA */}
      <CtaBanner
        onOrderFood={handleOrderFood}
        onBookRoom={handleBookRoom}
      />

      {/* Footer */}
      <CustomerFooter />
    </div>
  );
}

export default CustomerHome;

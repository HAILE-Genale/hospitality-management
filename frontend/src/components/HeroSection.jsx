import { useState, useEffect } from 'react';
import { Utensils, BedDouble, Search, ChevronDown, Star, ArrowRight } from 'lucide-react';
import '../styles/HeroSection.css';

const IMG_FOOD = `${import.meta.env.BASE_URL}images/food_hero.png`;

/**
 * HeroSection Component
 * 
 * Main landing hero with parallax background image, value proposition,
 * and three primary action buttons (Order, Book, Track).
 * 
 * @component
 * @param {Object} props
 * @param {Function} props.onOrderFood - Callback when "Order Food" is clicked
 * @param {Function} props.onBookRoom - Callback when "Book a Room" is clicked
 * @param {Function} props.onTrack - Callback when "Track Order" is clicked
 * 
 * @example
 * <HeroSection 
 *   onOrderFood={() => navigate('/menu')}
 *   onBookRoom={() => navigate('/menu?view=rooms')}
 *   onTrack={() => navigate('/menu?view=track')}
 * />
 */
function HeroSection({ onOrderFood, onBookRoom, onTrack }) {
  const [offset, setOffset] = useState(0);
  const [loaded, setLoaded] = useState(false);

  /**
   * Handle scroll parallax effect
   * Moves background image at 30% of scroll speed for depth
   */
  useEffect(() => {
    const handleScroll = () => setOffset(window.scrollY * 0.3);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <section className="hero-section">
      {/* Parallax background image */}
      <img
        src={IMG_FOOD}
        alt="Delicious food"
        className="hero-background"
        onLoad={() => setLoaded(true)}
        style={{
          transform: `translateY(${offset}px)`,
          opacity: loaded ? 1 : 0,
        }}
      />

      {/* Dark gradient overlay for text contrast */}
      <div className="hero-overlay" />

      {/* Gold accent line at top */}
      <div className="hero-accent-line" />

      {/* Hero content */}
      <div className="hero-content">
        {/* Premium badge */}
        <div className="hero-badge animate-fade-in">
          <Star size={13} fill="#D4AF37" color="#D4AF37" />
          <span>PREMIUM HOSPITALITY EXPERIENCE</span>
        </div>

        {/* Main headline */}
        <h1 className="hero-title animate-slide-up">
          Dine, Stay &amp;{' '}
          <span className="hero-title-accent">Experience</span>
        </h1>

        {/* Subheading */}
        <p className="hero-subtitle animate-slide-up delay-50">
          Order fresh food, book luxury rooms and track your delivery — all in one place.
        </p>

        {/* Action buttons */}
        <div className="hero-buttons animate-slide-up delay-100">
          <button
            id="cta-order-food"
            className="btn btn-gold btn-lg"
            onClick={onOrderFood}
          >
            <Utensils size={18} /> Order Food
          </button>
          <button
            id="cta-book-room"
            className="btn btn-secondary btn-lg"
            onClick={onBookRoom}
          >
            <BedDouble size={18} /> Book a Room
          </button>
          <button
            id="cta-track"
            className="btn btn-ghost btn-lg"
            onClick={onTrack}
          >
            <Search size={18} /> Track Order
          </button>
        </div>

        {/* Scroll indicator */}
        <div className="hero-scroll-indicator">
          <span>Scroll</span>
          <ChevronDown size={16} />
        </div>
      </div>
    </section>
  );
}

export default HeroSection;

import { Utensils, BedDouble, Truck, CheckCircle } from 'lucide-react';
import ServiceCard from './ServiceCard';
import '../styles/ServicesSection.css';

const IMG_FOOD = `${import.meta.env.BASE_URL}images/food_hero.png`;
const IMG_ROOM = `${import.meta.env.BASE_URL}images/hotel_room.png`;
const IMG_DELIVERY = `${import.meta.env.BASE_URL}images/delivery_hero.png`;

/**
 * ServicesSection Component
 * 
 * Displays three main services (Food, Rooms, Delivery) in a grid layout.
 * Each service has an image, description, and CTA button.
 * 
 * @component
 * @param {Object} props
 * @param {Function} props.onOrderFood - Callback for food order button
 * @param {Function} props.onBookRoom - Callback for room booking button
 * @returns {JSX.Element}
 * 
 * @example
 * <ServicesSection 
 *   onOrderFood={() => navigate('/menu')}
 *   onBookRoom={() => navigate('/menu?view=rooms')}
 * />
 */
function ServicesSection({ onOrderFood, onBookRoom }) {
  const services = [
    {
      img: IMG_FOOD,
      icon: <Utensils size={16} />,
      title: 'Restaurant & Food',
      desc: 'Explore our menu of authentic, chef-crafted dishes. Dine in or order for delivery straight to your door.',
      btnLabel: 'Order Food Now',
      onClick: onOrderFood,
      delay: 0,
    },
    {
      img: IMG_ROOM,
      icon: <BedDouble size={16} />,
      title: 'Hotel Rooms',
      desc: 'Comfortable, luxurious rooms for every budget. Instant booking, best-rate guarantee, no hidden fees.',
      btnLabel: 'Book a Room',
      onClick: onBookRoom,
      delay: 80,
    },
    {
      img: IMG_DELIVERY,
      icon: <Truck size={16} />,
      title: 'Fast Delivery',
      desc: 'Hot food delivered fast. Real-time tracking so you always know exactly when your order arrives.',
      btnLabel: 'Order Delivery',
      onClick: onOrderFood,
      delay: 160,
    },
  ];

  return (
    <section className="services-section">
      <div className="services-container">
        {/* Section header */}
        <div className="services-header">
          <div className="services-badge">
            <CheckCircle size={12} color="#D4AF37" />
            <span>OUR SERVICES</span>
          </div>
          <h2 className="services-title">
            What Would You Like?
          </h2>
          <p className="services-subtitle">
            From hot meals to cozy rooms and quick delivery — we've got you covered.
          </p>
        </div>

        {/* Services grid */}
        <div className="services-grid">
          {services.map((service) => (
            <ServiceCard
              key={service.title}
              img={service.img}
              icon={service.icon}
              title={service.title}
              desc={service.desc}
              btnLabel={service.btnLabel}
              onClick={service.onClick}
              delay={service.delay}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

export default ServicesSection;

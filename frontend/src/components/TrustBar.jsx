import '../styles/TrustBar.css';

/**
 * TrustBar Component
 * 
 * Displays social proof metrics (guests, items, delivery time, rating).
 * Minimal design emphasizing numbers with subtle styling.
 * 
 * @component
 * @returns {JSX.Element}
 * 
 * @example
 * <TrustBar />
 */
function TrustBar() {
  const metrics = [
    { value: '500+', label: 'Happy Guests' },
    { value: '50+', label: 'Menu Items' },
    { value: '15 min', label: 'Avg. Delivery' },
    { value: '4.9★', label: 'Guest Rating' },
  ];

  return (
    <section className="trust-bar">
      <div className="trust-bar-container">
        {metrics.map((metric) => (
          <div key={metric.label} className="trust-metric">
            <div className="trust-metric-value">{metric.value}</div>
            <div className="trust-metric-label">{metric.label}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default TrustBar;

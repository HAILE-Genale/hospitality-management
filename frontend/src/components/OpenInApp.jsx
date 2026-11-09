import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

/**
 * OpenInApp – displayed only when the PWA is already installed (standalone mode).
 * Shows a subtle button that, when clicked, navigates to the app's main route.
 * If the app is not installed, nothing is rendered.
 */
export default function OpenInApp({ targetPath = '/' }) {
  const [isInstalled, setIsInstalled] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const checkStandalone = () => {
      const mq = window.matchMedia('(display-mode: standalone)');
      setIsInstalled(mq.matches);
    };
    checkStandalone();
    const handler = (e) => setIsInstalled(e.matches);
    window.matchMedia('(display-mode: standalone)').addEventListener('change', handler);
    return () => window.matchMedia('(display-mode: standalone)').removeEventListener('change', handler);
  }, []);

  if (!isInstalled) return null;

  const handleOpen = () => {
    // Navigate to the supplied targetPath (default is root of the app).
    navigate(targetPath);
  };

  return (
    <div style={{
      position: 'fixed',
      bottom: 24,
      right: 24,
      zIndex: 9999,
    }}>
      <button
        onClick={handleOpen}
        style={{
          background: '#D4AF37',
          color: '#080C17',
          border: 'none',
          borderRadius: 8,
          padding: '8px 16px',
          fontSize: '0.9rem',
          fontWeight: 600,
          boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
          cursor: 'pointer',
        }}
      >
        Open in app
      </button>
    </div>
  );
}

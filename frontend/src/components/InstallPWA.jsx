import { useState, useEffect, useRef } from 'react';

/**
 * InstallPWA – Fixed star button in the top-right corner (mirrors the
 * browser bookmark star). Always visible; behaviour depends on install state:
 *
 *   • installable  → triggers the native install prompt
 *   • already installed → shows a tooltip confirming it's installed
 *   • not supported / standalone → shows a "Open app" nudge
 */
export default function InstallPWA() {
  const [deferredPrompt, setDeferredPrompt]   = useState(null);
  const [isInstalled,    setIsInstalled]       = useState(false);
  const [tooltipMsg,     setTooltipMsg]        = useState('Install App');
  const [showTooltip,    setShowTooltip]       = useState(false);
  const [hovered,        setHovered]           = useState(false);
  const [pulsing,        setPulsing]           = useState(false);
  const tooltipTimer = useRef(null);

  /* ── Detect already-installed (standalone mode) ── */
  useEffect(() => {
    const mq = window.matchMedia('(display-mode: standalone)');
    if (mq.matches) {
      setIsInstalled(true);
      setTooltipMsg('App installed ✓');
    }
    const onChange = (e) => {
      setIsInstalled(e.matches);
      setTooltipMsg(e.matches ? 'App installed ✓' : 'Install App');
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  /* ── Capture install prompt ── */
  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setTooltipMsg('Install App');
      setPulsing(true);
      setTimeout(() => setPulsing(false), 2000);
    };
    window.addEventListener('beforeinstallprompt', handler);

    const onInstalled = () => {
      setDeferredPrompt(null);
      setIsInstalled(true);
      setTooltipMsg('App installed ✓');
      flashTooltip('Installed! 🎉');
    };
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const flashTooltip = (msg) => {
    setTooltipMsg(msg);
    setShowTooltip(true);
    clearTimeout(tooltipTimer.current);
    tooltipTimer.current = setTimeout(() => setShowTooltip(false), 3000);
  };

  const handleClick = async () => {
    if (deferredPrompt) {
      /* Installable — trigger native prompt */
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      } else {
        flashTooltip('Dismissed — try again anytime');
      }
    } else if (isInstalled) {
      flashTooltip('Already installed ✓');
    } else {
      /* Not installable yet (e.g. not served over HTTPS, or already installed
         and Chrome cleared the prompt) — guide the user to the browser button */
      flashTooltip('Use browser menu → "Install app"');
    }
  };

  /* Gold when installable/pulse, muted when installed, grey otherwise */
  const color = deferredPrompt
    ? '#D4AF37'
    : isInstalled
    ? '#34D399'
    : 'rgba(212,175,55,0.45)';

  return (
    <div
      style={{
        position: 'fixed',
        top: 14,
        right: 52,
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        gap: 8,
      }}
    >
      {/* Tooltip */}
      <span
        style={{
          background: 'rgba(8,12,23,0.93)',
          border: `1px solid ${color}44`,
          color,
          fontSize: '0.72rem',
          fontWeight: 600,
          letterSpacing: '0.04em',
          padding: '4px 12px',
          borderRadius: 999,
          whiteSpace: 'nowrap',
          backdropFilter: 'blur(10px)',
          opacity: hovered || showTooltip ? 1 : 0,
          transform: hovered || showTooltip ? 'translateX(0)' : 'translateX(6px)',
          transition: 'opacity 0.2s ease, transform 0.2s ease',
          pointerEvents: 'none',
        }}
      >
        {tooltipMsg}
      </span>

      {/* Star button */}
      <button
        id="pwa-install-btn"
        title={tooltipMsg}
        aria-label={tooltipMsg}
        onClick={handleClick}
        onMouseEnter={() => { setHovered(true); }}
        onMouseLeave={() => { setHovered(false); }}
        style={{
          width: 34,
          height: 34,
          borderRadius: '50%',
          border: `1.5px solid ${hovered ? color : color + '66'}`,
          background: hovered
            ? `${color}18`
            : 'rgba(8,12,23,0.75)',
          backdropFilter: 'blur(10px)',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'border-color 0.2s, background 0.2s, transform 0.15s, box-shadow 0.2s',
          transform: hovered ? 'scale(1.12)' : pulsing ? 'scale(1.05)' : 'scale(1)',
          boxShadow: pulsing
            ? `0 0 18px ${color}66`
            : hovered
            ? `0 0 14px ${color}44`
            : '0 2px 8px rgba(0,0,0,0.4)',
          padding: 0,
          outline: 'none',
        }}
      >
        {/* Star SVG */}
        <svg
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill={hovered || isInstalled ? color : 'none'}
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ transition: 'fill 0.2s, stroke 0.2s' }}
        >
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      </button>
    </div>
  );
}

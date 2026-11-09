import { useEffect, useRef } from 'react';
import jsQR from 'jsqr';

/**
 * Live camera QR scanner. Continuously reads the video feed, decodes any QR
 * found and calls onResult(data) once. Uses jsQR + getUserMedia (works on
 * localhost and any secure origin).
 */
const QrCameraScanner = ({ active, onResult, onError }) => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!active) return undefined;
    let stream = null;
    let raf = 0;
    let stopped = false;

    const stop = () => {
      stopped = true;
      if (raf) cancelAnimationFrame(raf);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };

    (async () => {
      try {
        const media = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
        if (stopped) { stream = media; stop(); return; }
        stream = media;
        const video = videoRef.current;
        video.srcObject = media;
        await video.play();

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });

        const tick = () => {
          if (stopped) return;
          if (video.readyState === video.HAVE_ENOUGH_DATA) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const res = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
            if (res && res.data) {
              stop();
              onResult(res.data.trim());
              return;
            }
          }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      } catch (e) {
        if (!stopped) onError(e?.message || 'Camera unavailable');
      }
    })();

    return stop;
  }, [active, onResult, onError]);

  return (
    <div style={{ position: 'relative', overflow: 'hidden', borderRadius: 10, background: '#000' }}>
      <video ref={videoRef} muted playsInline style={{ width: '100%', display: 'block', minHeight: 220 }} />
      <canvas ref={canvasRef} style={{ display: 'none' }} />
      <div style={{
        position: 'absolute', inset: 0, pointerEvents: 'none',
        border: '2px solid rgba(212,175,55,0.8)', borderRadius: 10,
      }} />
    </div>
  );
};

export default QrCameraScanner;
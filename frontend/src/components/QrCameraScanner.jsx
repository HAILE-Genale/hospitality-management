import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { Camera, Image as ImageIcon, Loader2 } from "lucide-react";
import { getCameraSupport, openCameraStream, decodeQrFromFile } from "../utils/qrCamera";

/**
 * Live camera QR scanner with a native photo-capture fallback.
 *
 * Live getUserMedia only works on HTTPS/localhost. When it is unavailable
 * (LAN HTTP, in-app browser, desktop without a webcam) the user can still take
 * a photo of the QR, which is decoded locally with jsQR. That path works on
 * every phone browser and needs no secure context.
 */
const QrCameraScanner = ({ active, onResult, onError }) => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const fileRef = useRef(null);
  const resultRef = useRef(onResult);
  const errorRef = useRef(onError);
  const [status, setStatus] = useState("idle");
  const [fileBusy, setFileBusy] = useState(false);

  useEffect(() => { resultRef.current = onResult; }, [onResult]);
  useEffect(() => { errorRef.current = onError; }, [onError]);

  useEffect(() => {
    if (!active) {
      setStatus("idle");
      return undefined;
    }

    let stream = null;
    let raf = 0;
    let stopped = false;

    const stop = () => {
      stopped = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (stream) stream.getTracks().forEach((track) => track.stop());
      stream = null;
    };

    const support = getCameraSupport();
    if (!support.usable) {
      setStatus("unavailable");
      errorRef.current?.(
        support.hasApi
          ? "Live camera needs HTTPS. Use “Take a photo” below, or open this site over HTTPS."
          : "This browser cannot open a live camera. Use “Take a photo” below."
      );
      return stop;
    }

    setStatus("starting");

    (async () => {
      try {
        const media = await openCameraStream();
        if (stopped) {
          media.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = media;

        const video = videoRef.current;
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d", { willReadFrequently: true });
        if (!video || !canvas || !ctx) { stop(); return; }

        video.srcObject = media;

        // iOS/Safari can reject play() until metadata is available.
        if (video.readyState < 1) {
          await new Promise((resolve) => {
            const done = () => {
              video.removeEventListener("loadedmetadata", done);
              resolve();
            };
            video.addEventListener("loadedmetadata", done);
            setTimeout(done, 3000);
          });
        }
        await video.play().catch(() => {});
        if (stopped) return;
        setStatus("live");

        const tick = () => {
          if (stopped) return;
          if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const res = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
            if (res?.data) {
              stop();
              resultRef.current?.(res.data.trim());
              return;
            }
          }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      } catch (err) {
        if (stopped) return;
        setStatus("unavailable");
        errorRef.current?.(
          err?.name === "NotAllowedError"
            ? "Camera permission was denied. Allow camera access, or use “Take a photo” below."
            : err?.message || "Camera unavailable. Use “Take a photo” below."
        );
        stop();
      }
    })();

    return stop;
  }, [active]);

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setFileBusy(true);
    try {
      const text = await decodeQrFromFile(file);
      if (text) {
        resultRef.current?.(text);
      } else {
        errorRef.current?.("No QR code found in that photo. Fill the frame and try again.");
      }
    } catch (err) {
      errorRef.current?.(err?.message || "Could not read that photo.");
    } finally {
      setFileBusy(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ position: "relative", overflow: "hidden", borderRadius: 10, background: "#000" }}>
        <video
          ref={videoRef}
          muted
          playsInline
          autoPlay
          style={{ width: "100%", display: "block", minHeight: 220, objectFit: "cover" }}
        />
        <canvas ref={canvasRef} style={{ display: "none" }} />
        {status !== "live" && (
          <div style={{
            position: "absolute", inset: 0, display: "flex", flexDirection: "column",
            alignItems: "center", justifyContent: "center", gap: 8, color: "#94a3b8",
            background: "rgba(0,0,0,0.55)", padding: 16, textAlign: "center",
          }}>
            {status === "starting" ? <Loader2 size={28} className="spin" /> : <ImageIcon size={30} />}
            <span style={{ fontSize: "0.75rem" }}>
              {status === "starting" ? "Starting camera…" : "Live camera unavailable"}
            </span>
          </div>
        )}
        {status === "live" && (
          <div style={{
            position: "absolute", inset: 0, pointerEvents: "none",
            border: "2px solid rgba(212,175,55,0.8)", borderRadius: 10,
          }} />
        )}
      </div>

      <button
        type="button"
        className="btn btn-secondary"
        onClick={() => fileRef.current?.click()}
        disabled={fileBusy}
        style={{ height: 40, fontSize: "0.8rem", gap: 8 }}
      >
        {fileBusy ? <Loader2 size={15} className="spin" /> : <Camera size={15} />}
        {fileBusy ? "Reading photo…" : "Take a photo of the QR"}
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFile}
        style={{ display: "none" }}
      />
    </div>
  );
};

export default QrCameraScanner;

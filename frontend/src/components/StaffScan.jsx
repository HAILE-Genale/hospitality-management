import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import {
  Banknote, Camera, CameraOff, CheckCircle2, CreditCard, Image as ImageIcon,
  Printer, QrCode, RotateCcw, Search, ShieldCheck, XCircle,
} from "lucide-react";
import { API_BASE } from "../api";
import { getCameraSupport, openCameraStream, decodeQrFromFile } from "../utils/qrCamera";

const parseMeta = (raw) => {
  if (!raw) return {};
  if (typeof raw === "object") return raw;
  try { return JSON.parse(raw); } catch { return {}; }
};

const extractOrderNo = (raw) => {
  let text = String(raw || "").trim();
  if (!text) return "";
  try { text = decodeURIComponent(text); } catch { /* keep raw text */ }

  const marker = "/verify/order/";
  const idx = text.toLowerCase().indexOf(marker);
  if (idx >= 0) {
    text = text.slice(idx + marker.length);
  } else {
    try {
      const url = new URL(text);
      text = url.searchParams.get("order_no") || url.searchParams.get("order") || text;
    } catch { /* not a URL, treat as an order number */ }
  }
  return text.split(/[?#]/)[0].replace(/\/+$/, "").trim();
};

const fmt = (n) => Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[c]));

const StaffScan = () => {
  const [scanning, setScanning] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [manual, setManual] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [record, setRecord] = useState(null);
  const [method, setMethod] = useState("cash");
  const [marking, setMarking] = useState(false);
  const [readingPhoto, setReadingPhoto] = useState(false);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const fileRef = useRef(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setScanning(false);
  }, []);

  const lookup = useCallback(async (raw) => {
    const orderNo = extractOrderNo(raw);
    if (!orderNo) {
      setError("Scan an order QR or enter an order number.");
      return;
    }
    setLoading(true);
    setError("");
    setRecord(null);
    try {
      const res = await fetch(
        `${API_BASE}?action=verify&type=order&no=${encodeURIComponent(orderNo)}`,
        { credentials: "same-origin", cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Order not found");
      if (data.type !== "order" || !data.record) throw new Error("This QR code is not an order.");
      setRecord(data.record);
      setManual(data.record.order_no || orderNo);
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  }, []);

  const startCamera = async () => {
    setCameraError("");
    setError("");

    const support = getCameraSupport();
    if (!support.usable) {
      setCameraError(
        support.hasApi
          ? "Live camera needs HTTPS. Use “Take a photo” below, or open this site over HTTPS."
          : "This browser cannot open a live camera. Use “Take a photo” below."
      );
      return;
    }

    // Show the video before play() — some mobile browsers refuse to play a
    // hidden or zero-size video element.
    setScanning(true);
    try {
      const stream = await openCameraStream();
      streamRef.current = stream;

      const video = videoRef.current;
      if (!video) { stopCamera(); return; }
      video.srcObject = stream;

      // iOS/Safari can reject play() until metadata has loaded.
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

      const tick = () => {
        const v = videoRef.current;
        const canvas = canvasRef.current;
        if (v && canvas && v.readyState === v.HAVE_ENOUGH_DATA) {
          const w = v.videoWidth;
          const h = v.videoHeight;
          if (w && h) {
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext("2d", { willReadFrequently: true });
            ctx.drawImage(v, 0, 0, w, h);
            const image = ctx.getImageData(0, 0, w, h);
            const code = jsQR(image.data, w, h, { inversionAttempts: "dontInvert" });
            if (code?.data) {
              const orderNo = extractOrderNo(code.data);
              if (orderNo) {
                stopCamera();
                lookup(orderNo);
                return;
              }
            }
          }
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch (e) {
      setCameraError(
        e?.name === "NotAllowedError"
          ? "Camera permission was denied. Allow camera access, or use “Take a photo” below."
          : e?.message || "Could not start the camera. Use “Take a photo” below."
      );
      stopCamera();
    }
  };

  const scanPhoto = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setReadingPhoto(true);
    setCameraError("");
    setError("");
    try {
      const text = await decodeQrFromFile(file);
      if (text) {
        lookup(text);
      } else {
        setCameraError("No QR code found in that photo. Fill the frame and try again.");
      }
    } catch (e) {
      setCameraError(e?.message || "Could not read that photo.");
    }
    setReadingPhoto(false);
  };

  useEffect(() => () => stopCamera(), [stopCamera]);

  const reset = () => {
    stopCamera();
    setRecord(null);
    setManual("");
    setError("");
    setCameraError("");
  };

  const markPaid = async () => {
    if (!record) return;
    setMarking(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}?action=order_mark_paid`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_id: record.id, gateway: method }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not mark this order as paid");

      // Re-read the order so the proof shown is the data stored by the server.
      const verifyRes = await fetch(
        `${API_BASE}?action=verify&type=order&no=${encodeURIComponent(record.order_no)}`,
        { credentials: "same-origin", cache: "no-store" }
      );
      const verifyData = await verifyRes.json();
      if (verifyRes.ok && verifyData.record) setRecord(verifyData.record);
    } catch (e) {
      setError(e.message);
    }
    setMarking(false);
  };

  const paymentStatus = record?.payment_status || record?.payment?.status || "unpaid";
  const isPaid = paymentStatus === "paid";
  const paymentMeta = parseMeta(record?.payment?.metadata);
  const markedBy = paymentMeta.marked_by?.name || "";

  const printProof = () => {
    if (!record) return;
    const pay = record.payment || {};
    const meta = parseMeta(pay.metadata);
    const win = window.open("", "_blank", "width=440,height=680");
    if (!win) return;
    const items = (record.items || []).map((it) => `
      <tr>
        <td>${escapeHtml(it.quantity)} × ${escapeHtml(it.name)}</td>
        <td style="text-align:right">${escapeHtml(fmt(Number(it.unit_price) * Number(it.quantity)))} ETB</td>
      </tr>`).join("");
    win.document.write(`<!doctype html>
      <html><head><meta charset="utf-8"><title>Payment proof ${escapeHtml(record.order_no)}</title>
      <style>
        body{font-family:Arial,Helvetica,sans-serif;padding:24px;color:#0B0F19}
        h1{font-size:20px;margin:0 0 4px}
        .muted{color:#64748b;font-size:12px}
        .paid{display:inline-block;margin:16px 0;padding:10px 18px;border-radius:8px;background:#dcfce7;color:#166534;font-weight:800;letter-spacing:.08em}
        .box{border:1px solid #e2e8f0;border-radius:8px;padding:12px;margin:12px 0}
        .row{display:flex;justify-content:space-between;padding:4px 0;font-size:13px}
        table{width:100%;border-collapse:collapse;font-size:13px}
        td{padding:5px 0;border-bottom:1px solid #f1f5f9}
        .total{font-size:16px;font-weight:800;margin-top:12px;text-align:right}
      </style></head><body>
        <h1>Payment Proof</h1>
        <div class="muted">HospitalityHub</div>
        <div class="paid">PAID</div>
        <div class="box">
          <div class="row"><span>Order</span><strong>${escapeHtml(record.order_no)}</strong></div>
          <div class="row"><span>Customer</span><strong>${escapeHtml(record.customer_name || "—")}</strong></div>
          <div class="row"><span>Amount paid</span><strong>${escapeHtml(fmt(pay.amount || record.total))} ${escapeHtml(pay.currency || record.currency || "ETB")}</strong></div>
          <div class="row"><span>Method</span><strong>${escapeHtml((meta.method || pay.gateway || "").toUpperCase())}</strong></div>
          <div class="row"><span>Reference</span><strong>${escapeHtml(pay.reference || "—")}</strong></div>
          <div class="row"><span>Paid at</span><strong>${escapeHtml(pay.paid_at || "—")}</strong></div>
          <div class="row"><span>Verified by</span><strong>${escapeHtml(meta.marked_by?.name || "—")}</strong></div>
        </div>
        <table>${items}</table>
        <div class="total">Total ${escapeHtml(fmt(record.total))} ETB</div>
        <p class="muted" style="margin-top:24px">This document confirms that payment for the order above was received and verified by staff.</p>
      </body></html>`);
    win.document.close();
    win.focus();
    win.print();
  };

  return (
    <div className="animate-fade-in delay-100" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div>
        <h2 style={{ fontSize: "1.75rem", fontWeight: 700, margin: 0, letterSpacing: "-0.025em" }}>Scan &amp; Verify Payment</h2>
        <p className="text-muted text-sm" style={{ marginTop: 4 }}>
          Scan the customer&apos;s order QR or enter the order number, confirm the amount, then mark the order as paid.
        </p>
      </div>

      {error && (
        <div style={{
          padding: "12px 16px", borderRadius: 10, fontSize: "0.875rem", fontWeight: 500,
          background: "rgba(239,68,68,0.12)", border: "1px solid var(--danger)", color: "var(--danger)",
          display: "flex", alignItems: "center", gap: 8,
        }}>
          <XCircle size={16} /> {error}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 20, alignItems: "start" }}>
        {/* Scanner */}
        <div className="glass-card" style={{ padding: 20 }}>
          <div className="flex-between" style={{ marginBottom: 6 }}>
            <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700 }}>Scan customer QR</h3>
            <span className="text-xs" style={{ color: scanning ? "var(--success)" : "var(--text-muted)", fontWeight: 600 }}>
              {scanning ? "Camera on" : "Camera off"}
            </span>
          </div>
          <p className="text-muted text-xs" style={{ marginTop: 0, marginBottom: 14 }}>
            Point the camera at the QR on the customer&apos;s order confirmation.
          </p>

          <div style={{
            position: "relative", borderRadius: 12, overflow: "hidden", background: "#000",
            aspectRatio: "4 / 3", display: "flex", alignItems: "center", justifyContent: "center",
            border: "1px solid var(--surface-border)",
          }}>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{ width: "100%", height: "100%", objectFit: "cover", display: scanning ? "block" : "none" }}
            />
            {!scanning && (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, color: "#94a3b8" }}>
                <QrCode size={44} />
                <span className="text-xs">Camera preview</span>
              </div>
            )}
            <canvas ref={canvasRef} style={{ display: "none" }} />
          </div>

          {cameraError && (
            <div className="text-xs" style={{ marginTop: 10, color: "var(--warning)", lineHeight: 1.5 }}>{cameraError}</div>
          )}

          <div style={{ marginTop: 12, display: "grid", gap: 8 }}>
            {scanning ? (
              <button className="btn btn-secondary" style={{ width: "100%" }} onClick={stopCamera}>
                <CameraOff size={16} /> Stop camera
              </button>
            ) : (
              <button className="btn btn-primary" style={{ width: "100%" }} onClick={startCamera}>
                <Camera size={16} /> Start camera
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost"
              style={{ width: "100%" }}
              onClick={() => fileRef.current?.click()}
              disabled={readingPhoto}
            >
              {readingPhoto ? <span className="spin" style={{ display: "inline-flex" }}><RotateCcw size={16} /></span> : <ImageIcon size={16} />}
              {readingPhoto ? "Reading photo…" : "Take a photo of the QR"}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={scanPhoto}
              style={{ display: "none" }}
            />
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "18px 0 12px" }}>
            <div style={{ height: 1, flex: 1, background: "var(--surface-border)" }} />
            <span className="text-muted text-xs">or enter manually</span>
            <div style={{ height: 1, flex: 1, background: "var(--surface-border)" }} />
          </div>

          <form
            onSubmit={(e) => { e.preventDefault(); lookup(manual); }}
            style={{ display: "flex", gap: 8 }}
          >
            <input
              className="input-field"
              placeholder="e.g. ORD-20261023-123"
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              style={{ flex: 1 }}
            />
            <button className="btn btn-secondary" type="submit" disabled={loading || !manual.trim()}>
              <Search size={16} /> {loading ? "Looking up…" : "Look up"}
            </button>
          </form>
        </div>

        {/* Result */}
        <div className="glass-card" style={{ padding: 20 }}>
          {!record ? (
            <div style={{ minHeight: 280, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", gap: 10 }}>
              <ShieldCheck size={44} style={{ color: "var(--text-muted)" }} />
              <div style={{ fontWeight: 700 }}>No order scanned yet</div>
              <p className="text-muted text-sm" style={{ margin: 0, maxWidth: 300 }}>
                A verified order will appear here with its payment status and a record of who confirmed it.
              </p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div className="flex-between" style={{ alignItems: "flex-start", gap: 12 }}>
                <div>
                  <div className="text-muted text-xs" style={{ textTransform: "uppercase", letterSpacing: "0.06em" }}>Order</div>
                  <div style={{ fontWeight: 800, fontSize: "1.15rem", letterSpacing: "0.02em" }}>{record.order_no}</div>
                  <div className="text-muted text-xs" style={{ marginTop: 2 }}>
                    {record.order_type?.replace(/_/g, " ")} · {record.created_at || ""}
                  </div>
                </div>
                <span style={{
                  padding: "5px 10px", borderRadius: 999, fontSize: "0.72rem", fontWeight: 700,
                  textTransform: "capitalize",
                  background: isPaid ? "rgba(34,197,94,0.12)" : "rgba(251,191,36,0.12)",
                  color: isPaid ? "var(--success)" : "var(--warning)",
                  border: `1px solid ${isPaid ? "rgba(34,197,94,0.35)" : "rgba(251,191,36,0.35)"}`,
                }}>
                  {isPaid ? "Paid" : "Unpaid"}
                </span>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div className="glass-panel" style={{ padding: 12 }}>
                  <div className="text-muted text-xs">Customer</div>
                  <div style={{ fontWeight: 700, fontSize: "0.9rem" }}>{record.customer_name || "Walk-in"}</div>
                  <div className="text-muted text-xs">{record.customer_phone || ""}</div>
                </div>
                <div className="glass-panel" style={{ padding: 12 }}>
                  <div className="text-muted text-xs">Amount due</div>
                  <div style={{ fontWeight: 800, fontSize: "1rem", color: "var(--primary)" }}>
                    {fmt(record.total)} <span className="text-xs">{record.currency || "ETB"}</span>
                  </div>
                </div>
              </div>

              {isPaid ? (
                <div style={{
                  padding: 14, borderRadius: 10, background: "rgba(34,197,94,0.09)",
                  border: "1px solid rgba(34,197,94,0.35)",
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--success)", fontWeight: 800, marginBottom: 8 }}>
                    <CheckCircle2 size={18} /> PAYMENT VERIFIED — PAID
                  </div>
                  <div className="text-xs" style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "5px 14px", lineHeight: 1.6 }}>
                    <span className="text-muted">Amount</span>
                    <strong>{fmt(record.payment?.amount || record.total)} {record.payment?.currency || record.currency || "ETB"}</strong>
                    <span className="text-muted">Method</span>
                    <strong style={{ textTransform: "capitalize" }}>{paymentMeta.method || record.payment?.gateway || "—"}</strong>
                    <span className="text-muted">Reference</span>
                    <strong>{record.payment?.reference || "—"}</strong>
                    <span className="text-muted">Paid at</span>
                    <strong>{record.payment?.paid_at || "—"}</strong>
                    <span className="text-muted">Verified by</span>
                    <strong>{markedBy || "—"}</strong>
                  </div>
                  <button className="btn btn-secondary" style={{ marginTop: 12, width: "100%" }} onClick={printProof}>
                    <Printer size={16} /> Print payment proof
                  </button>
                </div>
              ) : (
                <div style={{
                  padding: 14, borderRadius: 10, background: "rgba(251,191,36,0.08)",
                  border: "1px solid rgba(251,191,36,0.32)",
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--warning)", fontWeight: 800, marginBottom: 6 }}>
                    <ShieldCheck size={18} /> PAYMENT PENDING
                  </div>
                  <p className="text-muted text-xs" style={{ margin: "0 0 12px", lineHeight: 1.5 }}>
                    Collect the payment first. Marking it here records the method, amount, time and your staff account as proof.
                  </p>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 10 }}>
                    <button
                      type="button"
                      className="btn"
                      style={{
                        justifyContent: "center",
                        border: `1px solid ${method === "cash" ? "var(--gold-border)" : "var(--surface-border)"}`,
                        background: method === "cash" ? "rgba(212,175,55,0.12)" : "transparent",
                        color: method === "cash" ? "var(--primary)" : "var(--text-secondary)",
                      }}
                      onClick={() => setMethod("cash")}
                    >
                      <Banknote size={16} /> Cash
                    </button>
                    <button
                      type="button"
                      className="btn"
                      style={{
                        justifyContent: "center",
                        border: `1px solid ${method === "card" ? "var(--gold-border)" : "var(--surface-border)"}`,
                        background: method === "card" ? "rgba(212,175,55,0.12)" : "transparent",
                        color: method === "card" ? "var(--primary)" : "var(--text-secondary)",
                      }}
                      onClick={() => setMethod("card")}
                    >
                      <CreditCard size={16} /> Card
                    </button>
                  </div>
                  <button className="btn btn-primary" style={{ width: "100%" }} disabled={marking} onClick={markPaid}>
                    <CheckCircle2 size={16} /> {marking ? "Recording payment…" : `Collect & Mark as Paid (${fmt(record.total)} ETB)`}
                  </button>
                </div>
              )}

              {record.items?.length > 0 && (
                <div className="glass-panel" style={{ padding: 12 }}>
                  <div className="text-xs" style={{ fontWeight: 700, marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.05em" }}>Items</div>
                  {record.items.map((it, i) => (
                    <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "5px 0", borderBottom: i < record.items.length - 1 ? "1px solid var(--surface-border)" : "none", fontSize: "0.85rem" }}>
                      <span>{it.quantity} × {it.name}</span>
                      <span style={{ fontWeight: 600 }}>{fmt(Number(it.unit_price) * Number(it.quantity))} ETB</span>
                    </div>
                  ))}
                </div>
              )}

              <button className="btn btn-ghost" style={{ alignSelf: "flex-start" }} onClick={reset}>
                <RotateCcw size={15} /> Scan next order
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default StaffScan;

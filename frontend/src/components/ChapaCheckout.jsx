import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, BadgeCheck, Banknote, Building2, CheckCircle2, Clock, CreditCard, Landmark, Loader2, Lock, ShieldCheck, Smartphone, X, XCircle } from "lucide-react";
import { usePaymentConfig, usePaymentWallets } from "../utils/usePaymentConfig";

// Chapa-style checkout overlay for reserving a room / paying online.
// The parent owns all data fetching (reserve + verify); this component
// only picks the payment method and walks the user through the provider.

// The wallet list comes from the server (which asks Chapa and falls back to
// its own list), so this screen can never offer a method the server refuses.
// Only the icon/branding is local.
const WALLET_ICONS = {
  telebirr: { Icon: Smartphone, brand: "#26a65b", bg: "rgba(38,166,91,0.14)", label: "Popular" },
  cbebirr:  { Icon: Landmark,  brand: "#2f6fd6", bg: "rgba(47,111,214,0.14)", label: "Popular" },
  awashbirr:{ Icon: Landmark,  brand: "#7a3cb0", bg: "rgba(122,60,176,0.14)", label: "Popular" },
  amole:    { Icon: Building2, brand: "#d4af37", bg: "rgba(212,175,55,0.14)", label: "Popular" },
  ebirr:    { Icon: Banknote,  brand: "#38bdf8", bg: "rgba(56,189,248,0.14)", label: null },
  bank:     { Icon: Landmark,  brand: "#94a3b8", bg: "rgba(148,163,184,0.16)", label: null },
  card:     { Icon: CreditCard,brand: "#f59e0b", bg: "rgba(245,158,11,0.14)", label: null },
  mpesa:    { Icon: Smartphone, brand: "#10b981", bg: "rgba(16,185,129,0.14)", label: null },
};

const FALLBACK_WALLETS = [
  { code: "telebirr", name: "Telebirr" }, { code: "cbebirr", name: "CBE Birr" },
  { code: "awashbirr", name: "Awash Birr" }, { code: "amole", name: "Amole" },
  { code: "ebirr", name: "eBirr" }, { code: "bank", name: "Bank Transfer" },
  { code: "card", name: "Card" }, { code: "mpesa", name: "M-PESA" },
];

const ChapaCheckout = ({ open, onClose, summary, initialWallet, onPay, onVerify, onViewBooking }) => {
  const [panel, setPanel] = useState("select"); // select | processing | result
  const [wallet, setWallet] = useState(null);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState("");
  const [checkoutUrl, setCheckoutUrl] = useState(null);
  const [result, setResult] = useState(null);

  const closeRef = useRef(null);
  const panelRef = useRef(null);

  const { onlineReady, isTestMode } = usePaymentConfig();
  const serverWallets = usePaymentWallets(onlineReady);

  const WALLETS = useMemo(
    () => (serverWallets.length ? serverWallets : FALLBACK_WALLETS).map((w) => ({
      ...w,
      ...(WALLET_ICONS[w.code] || { Icon: CreditCard, brand: "#94a3b8", bg: "rgba(148,163,184,0.16)", label: null }),
    })),
    [serverWallets]
  );

  // Reset state each time the drawer opens for a fresh booking.
  useEffect(() => {
    if (open) {
      setPanel("select");
      setWallet(initialWallet || null);
      setBusy(false);
      setLocalError("");
      setCheckoutUrl(null);
      setResult(null);
      // Focus the dialog for screen readers.
      requestAnimationFrame(() => closeRef.current?.focus());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === "Escape" && panel !== "processing") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, panel, onClose]);

  if (!open) return null;

  const openChapa = () => {
    if (checkoutUrl) window.open(checkoutUrl, "_blank", "noopener,noreferrer");
  };

  const selected = WALLETS.find(w => w.code === wallet);

  const pay = async () => {
    if (!wallet || busy) return;
    setBusy(true);
    setLocalError("");
    try {
      const resp = await onPay(wallet);
      setCheckoutUrl(resp?.payment?.checkout_url || null);
      if (!resp?.payment?.checkout_url) throw new Error("No payment link was returned");
      setPanel("processing");
      // Open Chapa in a new tab; the button below stays as a fallback.
      window.open(resp.payment.checkout_url, "_blank", "noopener,noreferrer");
    } catch (e) {
      setLocalError(e.message || "Payment could not be started");
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    setBusy(true);
    setLocalError("");
    try {
      const r = await onVerify();
      setResult(r);
      setPanel("result");
    } catch (e) {
      setResult({ status: "error", message: e.message || "Verification failed" });
      setPanel("result");
    } finally {
      setBusy(false);
    }
  };

  const retry = () => {
    setPanel("select");
    setResult(null);
    setCheckoutUrl(null);
    setWallet(null);
  };

  const done = () => onViewBooking && onViewBooking(result);

  const row = (label, value, strong) => (
    <div key={label} style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "12px", padding: "8px 0", borderBottom: "1px solid var(--surface-border)" }}>
      <span className="text-muted text-sm">{label}</span>
      <span style={{ fontWeight: strong ? 700 : 600, color: strong ? "var(--gold)" : "var(--text-primary)", fontSize: strong ? "1.05rem" : "0.95rem", textAlign: "right" }}>{value}</span>
    </div>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Secure payment"
      style={{ position: "fixed", inset: 0, zIndex: 700, display: "flex", justifyContent: "flex-end" }}
    >
      <div style={{ flexGrow: 1, background: "rgba(8,12,23,0.72)", backdropFilter: "blur(5px)" }} onClick={() => panel !== "processing" && onClose()} />
      <div
        ref={panelRef}
        style={{
          width: "100%", maxWidth: "430px", height: "100%", background: "var(--surface)",
          display: "flex", flexDirection: "column", overflowY: "auto", boxShadow: "0 0 60px rgba(0,0,0,0.5)",
        }}
      >
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 20px", borderBottom: "1px solid var(--surface-border)", flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div style={{ width: 34, height: 34, borderRadius: 9, background: "linear-gradient(135deg,var(--gold),#A8820A)", display: "flex", alignItems: "center", justifyContent: "center", color: "#0B0F19" }}>
              <Lock size={17} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: "0.95rem", lineHeight: 1.2 }}>Secure Checkout</div>
              <div className="text-muted text-xs" style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                <ShieldCheck size={12} /> Powered by Chapa
              </div>
            </div>
          </div>
          <button ref={closeRef} className="btn btn-ghost" aria-label="Close checkout" onClick={() => panel !== "processing" && onClose()} style={{ padding: "6px", color: "var(--text-secondary)" }}>
            <X size={19} />
          </button>
        </div>

        {/* SELECT */}
        {panel === "select" && (
          <>
            <div style={{ padding: "18px 20px", borderBottom: "1px solid var(--surface-border)" }}>
              <div className="text-muted text-xs" style={{ textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "10px" }}>Booking Summary</div>
              {summary.title && <div style={{ fontWeight: 700, fontSize: "0.95rem", marginBottom: "6px" }}>{summary.title}</div>}
              {summary.lines.map(l => row(l.label, l.value, l.strong))}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "12px", marginTop: "4px" }}>
                <span style={{ fontWeight: 700, fontSize: "1.05rem" }}>Total</span>
                <span style={{ fontWeight: 800, fontSize: "1.35rem", color: "var(--gold)" }}>{summary.total} <span style={{ fontSize: "0.8rem", fontWeight: 600 }}>{summary.currency}</span></span>
              </div>
            </div>

            <div style={{ padding: "18px 20px", flexGrow: 1 }}>
              {isTestMode && (
                <div style={{ marginBottom: "14px", color: "var(--warning)", background: "rgba(251,191,36,0.1)", border: "1px solid rgba(251,191,36,0.35)", fontSize: "0.8rem", padding: "9px 13px", borderRadius: 8 }}>
                  Sandbox mode — no real money is charged. Use test number 0900123456 (OTP 12345).
                </div>
              )}
              {!onlineReady && (
                <div style={{ marginBottom: "14px", color: "var(--danger)", background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.3)", fontSize: "0.85rem", padding: "11px 14px", borderRadius: 8 }}>
                  Online payment is not available right now. Please pay at the property instead.
                </div>
              )}
              <div className="text-muted text-xs" style={{ textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "12px" }}>Choose payment method</div>
              <div role="radiogroup" aria-label="Payment method" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {WALLETS.map(w => (
                  <button
                    key={w.code}
                    role="radio"
                    aria-checked={wallet === w.code}
                    onClick={() => setWallet(w.code)}
                    style={{
                      display: "flex", alignItems: "center", gap: "12px", padding: "12px 14px",
                      borderRadius: "12px", cursor: "pointer", textAlign: "left",
                      background: wallet === w.code ? "rgba(212,175,55,0.1)" : "rgba(255,255,255,0.02)",
                      border: wallet === w.code ? "1.5px solid var(--gold)" : "1px solid var(--surface-border)",
                      transition: "all 0.15s ease",
                    }}
                  >
                    <span style={{ width: 40, height: 40, borderRadius: 10, background: w.bg, color: w.brand, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      <w.Icon size={20} />
                    </span>
                    <span style={{ flexGrow: 1, fontWeight: 600, fontSize: "0.95rem" }}>{w.name}</span>
                    {w.label && <span style={{ fontSize: "0.66rem", fontWeight: 700, color: "var(--gold)", background: "rgba(212,175,55,0.15)", border: "1px solid rgba(212,175,55,0.35)", padding: "2px 8px", borderRadius: "100px", textTransform: "uppercase", letterSpacing: "0.04em" }}>{w.label}</span>}
                    <span style={{ width: 20, height: 20, borderRadius: "50%", border: wallet === w.code ? "2px solid var(--gold)" : "2px solid var(--surface-border)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      {wallet === w.code && <span style={{ width: 10, height: 10, borderRadius: "50%", background: "var(--gold)" }} />}
                    </span>
                  </button>
                ))}
              </div>

              {localError && <div style={{ marginTop: "14px", color: "var(--danger)", background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.3)", fontSize: "0.85rem", padding: "10px 14px", borderRadius: 8 }}>{localError}</div>}

              <button className="btn btn-gold" disabled={!wallet || busy || !onlineReady} onClick={pay} style={{ width: "100%", padding: "14px", fontSize: "1rem", marginTop: "16px" }}>
                {busy ? <Loader2 size={18} className="spin" /> : <Lock size={16} />}
                {busy ? "Preparing payment\u2026" : selected ? `Pay with ${selected.name}` : "Continue to payment"}
                {!busy && selected && <ArrowRight size={17} />}
              </button>
              <div className="text-muted text-xs" style={{ marginTop: "10px", textAlign: "center", display: "flex", alignItems: "center", justifyContent: "center", gap: "5px" }}>
                <ShieldCheck size={13} /> Your payment details are encrypted &amp; handled by Chapa
              </div>
            </div>
          </>
        )}

        {/* PROCESSING */}
        {panel === "processing" && (
          <div style={{ padding: "36px 24px", flexGrow: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", gap: "14px" }}>
            <div style={{ width: 56, height: 56, borderRadius: "50%", background: "rgba(212,175,55,0.12)", border: "1px solid rgba(212,175,55,0.4)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--gold)" }}>
              <Smartphone size={26} />
            </div>
            <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 700 }}>Complete payment to confirm your booking</h3>
            <p className="text-muted text-sm" style={{ margin: 0, maxWidth: "320px" }}>We opened the payment page in a new tab so you can pay with {selected?.name} securely.</p>
            {busy && <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--gold)", fontWeight: 600 }}><Loader2 size={17} className="spin" />Verifying your payment\u2026</div>}
            {!busy && (
              <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "10px", marginTop: "8px" }}>
                <button className="btn btn-gold" onClick={openChapa} style={{ padding: "13px" }}>
                  {selected?.Icon ? <selected.Icon size={17} /> : <CreditCard size={17} />} Open {selected?.name} page again
                </button>
                <button className="btn btn-secondary" onClick={verify} style={{ padding: "13px" }}>
                  <CheckCircle2 size={17} /> I&apos;ve completed my payment
                </button>
              </div>
            )}
          </div>
        )}

        {/* RESULT */}
        {panel === "result" && result && (
          <div style={{ padding: "36px 24px", flexGrow: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", gap: "12px" }}>
            {result.status === "paid" ? (
              <>
                <div style={{ width: 64, height: 64, borderRadius: "50%", background: "linear-gradient(135deg,#34D399,#10b981)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <BadgeCheck size={32} color="#0B0F19" />
                </div>
                <h3 style={{ margin: 0, fontSize: "1.25rem", fontWeight: 800 }}>Payment Successful</h3>
                <p className="text-muted text-sm" style={{ margin: 0, maxWidth: "300px" }}>Your booking is confirmed. Your reservation number is <strong style={{ color: "var(--gold)" }}>{result.reservation_no || summary.title}</strong>.</p>
                <button className="btn btn-gold" onClick={done} style={{ width: "100%", padding: "14px", marginTop: "16px" }}>View my booking</button>
              </>
            ) : result.status === "pending" ? (
              <>
                <div style={{ width: 64, height: 64, borderRadius: "50%", background: "rgba(251,191,36,0.14)", border: "1px solid rgba(251,191,36,0.4)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--warning)" }}>
                  <Clock size={30} />
                </div>
                <h3 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 800 }}>Payment still pending</h3>
                <p className="text-muted text-sm" style={{ margin: 0, maxWidth: "300px" }}>{result.message || "Chapa hasn't confirmed the payment yet. Try verifying again in a moment."}</p>
                <button className="btn btn-secondary" onClick={verify} style={{ width: "100%", padding: "13px", marginTop: "16px" }}>Check again</button>
              </>
            ) : (
              <>
                <div style={{ width: 64, height: 64, borderRadius: "50%", background: "rgba(248,113,113,0.12)", border: "1px solid rgba(248,113,113,0.4)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--danger)" }}>
                  <XCircle size={30} />
                </div>
                <h3 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 800 }}>Payment {result.status === "cancelled" ? "cancelled" : "not completed"}</h3>
                <p className="text-muted text-sm" style={{ margin: 0, maxWidth: "300px" }}>{result.message || "We couldn't confirm your payment. Your booking wasn't changed — you can try again."}</p>
                <div style={{ width: "100%", display: "flex", gap: "10px", marginTop: "16px" }}>
                  <button className="btn btn-secondary" style={{ flex: 1, padding: "13px" }} onClick={retry}>Try again</button>
                  <button className="btn btn-ghost" style={{ flex: 1, padding: "13px", color: "var(--text-secondary)" }} onClick={onClose}>Close</button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ChapaCheckout;
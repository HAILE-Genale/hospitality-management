import { useEffect, useState, useMemo, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { ShoppingCart, X, Plus, Minus, Utensils, BedDouble, Truck, Phone, CheckCircle2, XCircle, Star, ChevronRight, CreditCard, Clock, Loader2, RefreshCw } from "lucide-react";
import { API_BASE } from "../api";
import { usePaymentConfig } from "../utils/usePaymentConfig";
import QRPrintCard from "./QRPrintCard";

const DELIVERY_FEE = 50;
const PENDING_KEY = "hospitality_pending";
const IMG_FOOD = `${import.meta.env.BASE_URL}images/food_hero.png`;
const IMG_ROOM = `${import.meta.env.BASE_URL}images/hotel_room.png`;
const IMG_DELIVERY = `${import.meta.env.BASE_URL}images/delivery_hero.png`;

const PublicMenu = ({ onCreateClient }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [view, setView] = useState(() => searchParams.get("view") || "home");
  const [menuData, setMenuData] = useState(null);
  const [roomData, setRoomData] = useState([]);
  const [loadingMenu, setLoadingMenu] = useState(false);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [activeCat, setActiveCat] = useState(null);
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [trackPhone, setTrackPhone] = useState("");
  const [trackData, setTrackData] = useState(null);
  const [trackLoading, setTrackLoading] = useState(false);
  const [client, setClient] = useState(() => JSON.parse(localStorage.getItem("hospitality_client") || "null"));
  const [orderForm, setOrderForm] = useState(() => {
    const c = JSON.parse(localStorage.getItem("hospitality_client") || "{}");
    return { customer_name: c.name || "", phone: c.phone || "", email: c.email || "", address: c.address || "", table: "", notes: "", payment: "chapa", order_type: "delivery" };
  });
  const [resForm, setResForm] = useState(() => {
    const c = JSON.parse(localStorage.getItem("hospitality_client") || "{}");
    return { customer_name: c.name || "", phone: c.phone || "", email: c.email || "", room_id: "", check_in: "", check_out: "", adults: 1, notes: "", payment: "chapa" };
  });
  const [submitting, setSubmitting] = useState(false);
  const [orderResult, setOrderResult] = useState(null);
  const [resResult, setResResult] = useState(null);
  const [error, setError] = useState("");

  // The server tells us which payment methods it can actually accept, so a
  // half-configured install offers cash instead of a button that cannot work.
  const { onlineReady } = usePaymentConfig();

  // Default to cash when online payment is unavailable (checked once we know).
  useEffect(() => {
    if (!onlineReady) {
      setOrderForm((f) => (f.payment === "chapa" ? { ...f, payment: "cash" } : f));
      setResForm((f) => (f.payment === "chapa" ? { ...f, payment: "cash" } : f));
    }
  }, [onlineReady]);
  const [returnState, setReturnState] = useState(null);
  const returnHandled = useRef(false);

  const today = new Date().toISOString().slice(0, 10);
  const fmt = (n) => Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 });
  const business = menuData?.business?.name || "HospitalityHub";
  const branch = menuData?.branch || {};

  useEffect(() => {
    if (view === "menu" && !menuData) {
      setLoadingMenu(true);
      fetch(`${API_BASE}?action=public_menu&branch_id=1`)
        .then(r => r.json())
        .then(d => { setMenuData(d); if (d.categories?.length) setActiveCat(d.categories[0].id); })
        .catch(e => setError(e.message))
        .finally(() => setLoadingMenu(false));
    }
    if (view === "rooms" && roomData.length === 0) {
      setLoadingRooms(true);
      fetch(`${API_BASE}?action=rooms&branch_id=1`)
        .then(r => r.json())
        .then(rooms => setRoomData(rooms))
        .catch(e => setError(e.message))
        .finally(() => setLoadingRooms(false));
    }

  }, [view]);

  const cartTotal = useMemo(() => cart.reduce((s, i) => s + i.price * i.qty, 0), [cart]);
  const cartCount = useMemo(() => cart.reduce((s, i) => s + i.qty, 0), [cart]);
  const isDelivery = orderForm.order_type === "delivery";
  const deliveryFee = isDelivery ? DELIVERY_FEE : 0;
  const orderTotal = cartTotal + deliveryFee;
  const addToCart = (item) => setCart(c => { const ex = c.find(x => x.id === item.id); return ex ? c.map(x => x.id === item.id ? { ...x, qty: x.qty + 1 } : x) : [...c, { ...item, qty: 1 }]; });
  const removeFromCart = (id) => setCart(c => c.map(x => x.id === id ? { ...x, qty: Math.max(0, x.qty - 1) } : x).filter(x => x.qty > 0));
  const clearCart = () => setCart([]);
  const openTrack = () => setView("track");

  const saveClient = (name, phone, email) => {
    if (!name && !phone && !email) return;
    const c = { name, phone, email };
    localStorage.setItem("hospitality_client", JSON.stringify(c));
    setClient(c);
  };

  const clientLogout = () => {
    localStorage.removeItem("hospitality_client");
    setClient(null);
    setOrderForm(f => ({ ...f, customer_name: "", phone: "", email: "", address: "" }));
    setResForm(f => ({ ...f, customer_name: "", phone: "", email: "", room_id: "", check_in: "", check_out: "", notes: "" }));
    setError("");
    setView("home");
  };

  // Keep a tiny map of return-key -> reservation_no so Chapa's redirect can
  // bring the guest straight back to their booking result on this device.
  const makeToken = () => (crypto && crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`);
  const storeReturn = (token, rsv) => {
    const map = JSON.parse(localStorage.getItem(PENDING_KEY) || "{}");
    map[token] = rsv;
    localStorage.setItem(PENDING_KEY, JSON.stringify(map));
    localStorage.setItem("hospitality_last_pending_no", rsv);
  };
  const findReturn = (token) => (JSON.parse(localStorage.getItem(PENDING_KEY) || "{}")[token] || null);
  const dropReturn = (token) => {
    const map = JSON.parse(localStorage.getItem(PENDING_KEY) || "{}");
    delete map[token];
    localStorage.setItem(PENDING_KEY, JSON.stringify(map));
  };

  // Loads the full order record after coming back from Chapa so the success
  // screen can show the real order type + payment status.
  const findOrder = async (no) => {
    try {
      const res = await fetch(`${API_BASE}?action=verify&type=order&no=${encodeURIComponent(no)}`, { cache: "no-store" });
      const d = await res.json();
      return d.record || {};
    } catch {
      return {};
    }
  };
  const findReservation = async (no) => {
    try {
      const res = await fetch(`${API_BASE}?action=verify&type=reservation&no=${encodeURIComponent(no)}`, { cache: "no-store" });
      const d = await res.json();
      return d.record || {};
    } catch {
      return {};
    }
  };
  const dropDraft = () => setCart([]);

  const roomById = (id) => roomData.find(r => r.id === Number(id));
  const nightsFor = (checkIn, checkOut) => {
    if (!checkIn || !checkOut) return 1;
    const diff = Math.floor((new Date(checkOut) - new Date(checkIn)) / 86400000);
    return diff > 0 ? diff : 1;
  };

  const verifyReturn = async (targetNo, refFromUrl) => {
    setError("");
    setSubmitting(true);
    const body = {};
    if (targetNo) {
      if (targetNo.startsWith("ORD-")) body.order_no = targetNo;
      else body.reservation_no = targetNo;
    }
    if (refFromUrl) body.reference = refFromUrl;

    try {
      const res = await fetch(`${API_BASE}?action=payment_verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const d = await res.json();
      const isPaid = d.success && (d.status === "paid" || d.payment_status === "paid" || d.paid === true);

      if (isPaid) {
        const orderNo = d.order_no || targetNo;
        const resNo = d.reservation_no || targetNo;
        const isOrder = d.resource_type === "order" || (orderNo || "").startsWith("ORD-");

        if (isOrder && orderNo) {
          const currentOrder = await findOrder(orderNo);
          setOrderResult({
            ...d,
            order_no: orderNo,
            order_type: currentOrder.order_type || d.order_type || "delivery",
            payment_status: "paid",
            status: currentOrder.status || d.resource_status || "confirmed",
            orderResult: currentOrder,
          });
          dropDraft();
          localStorage.removeItem("hospitality_last_pending_no");
          setView("order_success");
        } else if (resNo) {
          const currentRes = await findReservation(resNo);
          setResResult({
            ...d,
            reservation_no: resNo,
            payment_status: "paid",
            status: currentRes.status || d.resource_status || "confirmed",
            record: currentRes,
          });
          localStorage.removeItem("hospitality_last_pending_no");
          setView("reserve_success");
        } else {
          setView("home");
        }
      } else {
        setReturnState({
          kind: d.status === "cancelled" || d.status === "failed" ? "failed" : "pending",
          isOrder: (targetNo || "").startsWith("ORD-"),
          no: targetNo || refFromUrl || "",
          message: d.message || "Your payment could not be confirmed.",
          title: "Waiting for payment confirmation.",
        });
        setView("payment_return");
      }
    } catch (e) {
      setReturnState({
        kind: "failed",
        isOrder: (targetNo || "").startsWith("ORD-"),
        no: targetNo || refFromUrl || "",
        message: e.message || "Payment verification failed.",
        title: "Could not verify payment.",
      });
      setView("payment_return");
    } finally {
      setSubmitting(false);
    }
  };

  // "Check again" for the still-processing state — never re-submits payment.
  const reCheck = async () => {
    if (!returnState?.no) return;
    setSubmitting(true);
    await verifyReturn(returnState.no, returnState.isOrder);
    setSubmitting(false);
  };

  // "Try Payment Again" — re-initiates payment for the SAME order/reservation
  // so a retry never creates a duplicate booking or order.
  const rePay = async () => {
    if (!returnState?.no) return;
    setSubmitting(true);
    setError("");
    const token = makeToken();
    const base = `${window.location.origin}${import.meta.env.BASE_URL}menu`;
    const returnUrl = `${base}?view=${returnState.isOrder ? "menu" : "rooms"}&payment=chapa&key=${token}`;
    const callbackUrl = `${window.location.origin}${import.meta.env.BASE_URL}api.php?action=chapa_callback`;
    try {
      if (returnState.isOrder) {
        const rec = await findOrder(returnState.no);
        if (!rec.id) throw new Error("Order not found");
        const res = await fetch(`${API_BASE}?action=payment`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            order_id: rec.id,
            gateway: "chapa",
            amount: rec.total,
            currency: rec.currency || "ETB",
            return_url: returnUrl,
            callback_url: callbackUrl,
            customer: { name: rec.customer_name, phone: rec.customer_phone },
          }),
        });
        const d = await res.json();
        if (!d.checkout_url) throw new Error(d.message || "No payment link was returned");
        storeReturn(token, returnState.no);
        setReturnState(null);
        window.location.assign(d.checkout_url);
      } else {
        const rec = await findReservation(returnState.no);
        if (!rec.id) throw new Error("Booking not found");
        const res = await fetch(`${API_BASE}?action=reserve`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            customer_name: resForm.customer_name || rec.customer_name,
            phone: resForm.phone || rec.customer_phone,
            email: resForm.email,
            room_id: rec.room_id,
            check_in: rec.check_in,
            check_out: rec.check_out,
            adults: rec.adults || 1,
            notes: rec.notes,
            total: rec.total,
            payment: "chapa",
            return_url: returnUrl,
            callback_url: callbackUrl,
          }),
        });
        const d = await res.json();
        if (!d.payment?.checkout_url) throw new Error(d.payment?.message || "No payment link was returned");
        storeReturn(token, d.reservation_no);
        setReturnState(null);
        window.location.assign(d.payment.checkout_url);
      }
    } catch (e) {
      setError(e.message || "Could not restart payment.");
      setView("payment_return");
    } finally {
      setSubmitting(false);
    }
  };

  // Handles the browser coming back from Chapa (return_url) after payment.
  // Works for both room reservations (key -> reservation_no) and food orders
  // (key -> order_no) — the stored value's prefix tells us which it is.
  useEffect(() => {
    const payment = searchParams.get("payment");
    const key = searchParams.get("key");
    const trxRef = searchParams.get("trx_ref") || searchParams.get("tx_ref") || searchParams.get("reference");
    const statusParam = searchParams.get("status");

    if ((payment !== "chapa" && !key && !trxRef && !statusParam) || returnHandled.current) return;
    returnHandled.current = true;

    const storedNo = key ? findReturn(key) : null;
    const lastNo = localStorage.getItem("hospitality_last_pending_no");
    const targetNo = storedNo || lastNo;

    setSearchParams({}, { replace: true });
    if (key) dropReturn(key);

    verifyReturn(targetNo, trxRef);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const placeOrder = async (e) => {
    if (e) e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      // Helper: extract a clean string error from a raw API response value
      const extractMsg = (v, fallback) => {
        if (!v) return fallback;
        if (typeof v === 'string') return v;
        if (typeof v === 'object') {
          // Try known fields first
          if (v.message && typeof v.message === 'string') return v.message;
          if (v.error && typeof v.error === 'string') return v.error;
          try { return JSON.stringify(v); } catch { return fallback; }
        }
        return String(v) || fallback;
      };

      // Map cart to the shape the backend expects
      const items = cart.map(i => ({
        menu_item_id: i.id,
        quantity: i.qty,
        price: i.price,
      }));

      if (orderForm.payment === "cash") {
        const res = await fetch(`${API_BASE}?action=public_order`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...orderForm, items, cart: items, total: orderTotal, payment: "cash" }),
        });
        const d = await res.json();
        if (!res.ok) throw new Error(extractMsg(d.error, extractMsg(d.message, "Could not place order")));
        setOrderResult(d);
        dropDraft();
        saveClient(orderForm.customer_name, orderForm.phone, orderForm.email);
        setView("order_success");
        return;
      }

      // Online (Chapa): place the order, then send the guest straight to
      // Chapa's hosted checkout page in the same tab.
      const token = makeToken();
      const returnUrl = `${window.location.origin}${import.meta.env.BASE_URL}menu?view=menu&payment=chapa&key=${token}`;
      const callbackUrl = `${window.location.origin}${import.meta.env.BASE_URL}api.php?action=chapa_callback`;
      const res = await fetch(`${API_BASE}?action=public_order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...orderForm, items, cart: items, total: orderTotal, payment: "chapa", return_url: returnUrl, callback_url: callbackUrl }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(extractMsg(d.error, extractMsg(d.message, "Could not start payment")));
      if (!d.payment?.checkout_url) throw new Error(extractMsg(d.payment?.message, "No payment link was returned"));
      storeReturn(token, d.order_no);
      saveClient(orderForm.customer_name, orderForm.phone, orderForm.email);
      setError("");
      window.location.assign(d.payment.checkout_url);
    } catch (err) {
      setError(err.message || "Failed to place order");
    } finally {
      setSubmitting(false);
    }
  };

  // Book a room. Cash settles on the spot; an online gateway sends the guest
  // to the provider and stores a return key so their redirect lands back here
  // on the reservation result screen (same flow as food orders).
  const makeReservation = async (e) => {
    if (e) e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const extractMsg = (v, fallback) => {
        if (!v) return fallback;
        if (typeof v === "string") return v;
        if (typeof v === "object") {
          if (v.message && typeof v.message === "string") return v.message;
          if (v.error && typeof v.error === "string") return v.error;
          try { return JSON.stringify(v); } catch { return fallback; }
        }
        return String(v) || fallback;
      };

      const room = roomById(resForm.room_id);
      const total = (room?.price || 0) * nightsFor(resForm.check_in, resForm.check_out);
      const online = resForm.payment !== "cash";

      const body = {
        ...resForm,
        branch_id: Number(branch.id) || 1,
        total,
        status: "pending",
      };

      // A resume key is attached so the provider can bring the guest back to
      // this device's booking result after they pay.
      const token = makeToken();
      if (online) {
        const base = `${window.location.origin}${import.meta.env.BASE_URL}menu`;
        body.return_url = `${base}?view=rooms&payment=chapa&key=${token}`;
        body.callback_url = `${window.location.origin}${import.meta.env.BASE_URL}api.php?action=chapa_callback`;
      }

      const res = await fetch(`${API_BASE}?action=reserve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(extractMsg(d.error, extractMsg(d.message, "Booking failed")));

      saveClient(resForm.customer_name, resForm.phone, resForm.email);

      if (online) {
        if (!d.payment?.checkout_url) throw new Error(extractMsg(d.payment?.message, "No payment link was returned"));
        storeReturn(token, d.reservation_no);
        setResResult(d);
        window.location.assign(d.payment.checkout_url);
        return;
      }

      setResResult(d);
      setView("reserve_success");
    } catch (err) {
      setError(err.message || "Could not book the room");
    } finally {
      setSubmitting(false);
    }
  };

  const loadTrackAuthed = async () => {
    const phone = (client && client.phone) || "";
    if (!phone) return;
    setError(""); setTrackData(null); setTrackLoading(true);
    try {
      const res = await fetch(`${API_BASE}?action=customer_status&phone=${encodeURIComponent(phone)}`, { cache: "no-store" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Failed to load status");
      setTrackData(d);
    } catch (e) { setError(e.message); }
    setTrackLoading(false);
  };

const loadTrack = async (e) => {
    if (e) e.preventDefault();
    const phone = (trackPhone || (client && client.phone) || "").trim();
    if (!phone) return;
    setError(""); setTrackData(null); setTrackLoading(true);
    try {
      const res = await fetch(`${API_BASE}?action=customer_status&phone=${encodeURIComponent(phone)}`, { cache: "no-store" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Failed to load status");
      setTrackData(d);
    } catch (e) { setError(e.message); }
    setTrackLoading(false);
  };

  const orderLabel = {
    new: "New", confirmed: "Confirmed", pending_payment: "Payment Pending", preparing: "Preparing", ready: "Ready",
    served: "Served", out_for_delivery: "Out for Delivery", delivered: "Delivered", cancelled: "Cancelled",
  };
  const resLabel = {
    pending: "Pending", confirmed: "Confirmed", checked_in: "Checked In",
    checked_out: "Checked Out", cancelled: "Cancelled",
  };
  const resColor = {
    pending: "#FBBF24", confirmed: "#60A5FA", checked_in: "#34D399", checked_out: "#94A3B8", cancelled: "#F87171",
  };

  if (view === "track") return (
    <div style={{ minHeight: "100vh", padding: "24px" }}>
      <div style={{ maxWidth: "720px", margin: "0 auto" }}>
        <button className="btn btn-ghost" onClick={() => setView("home")} style={{ fontWeight: "700", fontSize: "1rem", color: "var(--primary)", padding: "6px 10px", marginBottom: 16 }}>← Back</button>
        <h2 style={{ fontSize: "1.6rem", fontWeight: "700", margin: "0 0 4px" }}>Track your order &amp; stay</h2>
        {client ? (
          <p className="text-muted text-sm" style={{ marginBottom: "24px" }}>Showing your recent orders &amp; bookings, <strong style={{ color: "var(--primary)" }}>{client.name}</strong>.</p>
        ) : (
          <p className="text-muted text-sm" style={{ marginBottom: "24px" }}>Enter the phone number you used to order or book a room.</p>
        )}

        {!client ? (
          <form className="public-track-form" onSubmit={loadTrack} style={{ display: "flex", gap: "8px", marginBottom: "24px" }}>
            <input className="input-field" placeholder="+251..." value={trackPhone} onChange={(e) => setTrackPhone(e.target.value)} style={{ flex: 1, height: 44 }} />
            <button type="submit" className="btn btn-gold" style={{ height: 44, padding: "0 24px" }}>{trackLoading ? "Loading…" : "Track"}</button>
          </form>
        ) : (
          <div style={{ marginBottom: "12px" }}>
            {!trackData && !trackLoading && (
              <button className="btn btn-gold" onClick={loadTrackAuthed} style={{ height: 44, padding: "0 24px" }}>Load my activity</button>
            )}
          </div>
        )}

        {error && <div style={{ color: "var(--danger)", background: "var(--danger-bg)", border: "1px solid var(--danger)", padding: "10px 14px", borderRadius: 8, fontSize: "0.875rem", marginBottom: "16px" }}>{error}</div>}

        {trackData && (
          <>
            {trackData.orders?.length === 0 && trackData.reservations?.length === 0 && (
              <div className="glass-card" style={{ padding: "40px", textAlign: "center", color: "var(--text-muted)" }}>
                No orders or bookings found for this number yet.
              </div>
            )}

            {trackData.orders?.length > 0 && (
              <div className="glass-panel" style={{ padding: "20px", marginBottom: "20px" }}>
                <h3 style={{ fontSize: "1.1rem", fontWeight: "700", margin: "0 0 16px", letterSpacing: "-0.02em" }}>Food Orders</h3>
                {trackData.orders.map(o => (
                  <div key={o.id} style={{ padding: "14px 0", borderBottom: "1px solid var(--surface-border)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                    <div>
                      <div style={{ fontWeight: "700" }}>{o.order_no}</div>
                      <div className="text-muted text-xs">{new Date(o.created_at).toLocaleString()}</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontWeight: "700", color: "var(--primary)" }}>{Number(o.total).toFixed(0)} ETB</div>
                      <div style={{ display: "flex", gap: "10px", marginTop: 4 }}>
                        {o.delivery_status && <span className="text-muted text-xs" style={{ textTransform: "capitalize" }}>Delivery: {o.delivery_status.replace(/_/g, " ")}</span>}
                        <span className="text-muted text-xs">{orderLabel[o.status] || o.status}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {trackData.reservations?.length > 0 && (
              <div className="glass-panel" style={{ padding: "20px" }}>
                <h3 style={{ fontSize: "1.1rem", fontWeight: "700", margin: "0 0 16px", letterSpacing: "-0.02em" }}>Room Bookings</h3>
                {trackData.reservations.map(r => (
                  <div key={r.id} style={{ padding: "14px 0", borderBottom: "1px solid var(--surface-border)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                    <div>
                      <div style={{ fontWeight: "700" }}>{r.reservation_no} · {r.room_no}</div>
                      <div className="text-muted text-xs">{r.room_type} · {r.check_in} → {r.check_out}</div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span style={{ fontWeight: "700", color: resColor[r.status] || "var(--text-secondary)", textTransform: "capitalize" }}>{resLabel[r.status] || r.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );

  if (view === "order_success") return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "24px" }}>
      <div className="glass-card" style={{ maxWidth: "480px", width: "100%", padding: "40px 36px", textAlign: "center" }}>
        <div style={{ width: "72px", height: "72px", borderRadius: "50%", background: "linear-gradient(135deg,#22c55e,#16a34a)", margin: "0 auto 20px", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <CheckCircle2 size={36} color="white" />
        </div>
        <h2 style={{ fontSize: "1.5rem", fontWeight: "700", margin: "0 0 8px" }}>Order Placed!</h2>
        <p className="text-muted text-sm">Your order <strong style={{ color: "var(--primary)" }}>{orderResult?.order_no}</strong> has been received and sent to our {orderResult?.order_type === "delivery" ? "kitchen &amp; delivery team" : "kitchen"}.</p>
        <div style={{ display: "flex", justifyContent: "center", gap: "24px", marginTop: "20px" }}>
          <div>
            <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Order Status</div>
            <div style={{ fontWeight: "700", color: (orderResult?.status === "completed" || orderResult?.status === "ready" || orderResult?.status === "confirmed") ? "var(--success)" : "var(--warning)", marginTop: 4, textTransform: "capitalize" }}>
              {orderResult?.status || "Pending"}
            </div>
          </div>
          <div>
            <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Payment</div>
            <div style={{ fontWeight: "700", color: orderResult?.payment_status === "paid" ? "var(--success)" : "var(--warning)", marginTop: 4, textTransform: "capitalize" }}>
              {orderResult?.payment_status || "pending"}
            </div>
          </div>
        </div>

        {orderResult?.orderResult?.items && (
          <div style={{ textAlign: "left", marginTop: 24, padding: "16px 20px", background: "var(--surface)", border: "1px solid var(--surface-border)", borderRadius: 12 }}>
            <h4 style={{ margin: "0 0 12px", fontSize: "0.95rem", borderBottom: "1px dashed var(--surface-border)", paddingBottom: 8 }}>Order Summary</h4>
            {orderResult.orderResult.items.map((it, idx) => (
              <div key={idx} style={{ display: "flex", justifyContent: "space-between", marginBottom: 8, fontSize: "0.85rem" }}>
                <span>{it.quantity}x {it.name}</span>
                <span>{Number(it.unit_price * it.quantity).toFixed(2)} ETB</span>
              </div>
            ))}
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 12, paddingTop: 12, borderTop: "1px dashed var(--surface-border)", fontWeight: 700, color: "var(--primary)" }}>
              <span>Total</span>
              <span>{Number(orderResult.orderResult.total).toFixed(2)} ETB</span>
            </div>
          </div>
        )}

        <div style={{ maxWidth: "360px", margin: "24px auto 0" }}>
          <QRPrintCard
            title="Your Order"
            subtitle="Show this QR to verify your order"
            value={orderResult?.order_no}
            url={`${window.location.origin}${import.meta.env.BASE_URL}verify/order/${orderResult?.order_no}`}
          />
        </div>
        {orderResult?.order_type === "delivery" && orderResult?.delivery_token && (
          <div style={{ maxWidth: "360px", margin: "16px auto 0" }}>
            <QRPrintCard
              title="Delivery QR"
              subtitle="Hand this to your driver — they scan it to confirm delivery"
              value={`${orderResult?.order_no} Delivery`}
              url={orderResult?.delivery_token}
            />
          </div>
        )}
        <div className="public-success-actions" style={{ display: "flex", gap: "10px", marginTop: "20px" }}>
          <button className="btn btn-secondary" style={{ flex: 1 }} onClick={openTrack}>Track Order</button>
          <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => setView("home")}>Back to Home</button>
        </div>
      </div>
    </div>
  );

  if (view === "reserve_success") {
  const isResConfirmed = resResult?.status === "confirmed" || resResult?.payment_status === "paid";
  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "24px" }}>
      <div className="glass-card" style={{ maxWidth: "480px", width: "100%", padding: "40px 36px", textAlign: "center" }}>
        <div style={{ width: "72px", height: "72px", borderRadius: "50%", background: "linear-gradient(135deg, var(--primary), var(--secondary))", margin: "0 auto 20px", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <BedDouble size={36} color="#0B0F19" />
        </div>
        <h2 style={{ fontSize: "1.5rem", fontWeight: "700", margin: "0 0 8px" }}>{isResConfirmed ? "Room Booked!" : "Booking Received"}</h2>
        <p className="text-muted text-sm">Your reservation <strong style={{ color: "var(--primary)" }}>{resResult?.reservation_no}</strong>{isResConfirmed ? " is confirmed." : " is pending confirmation."}{isResConfirmed ? "" : " Our team will reach you soon."}</p>
        <div style={{ display: "flex", justifyContent: "center", gap: "24px", marginTop: "20px" }}>
          <div>
            <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Booking Status</div>
            <div style={{ fontWeight: "700", color: isResConfirmed ? "var(--success)" : "var(--warning)", marginTop: 4, textTransform: "capitalize" }}>{isResConfirmed ? "Confirmed" : "Pending"}</div>
          </div>
          <div>
            <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Payment</div>
            <div style={{ fontWeight: "700", color: resResult?.payment_status === "paid" ? "var(--success)" : "var(--warning)", marginTop: 4, textTransform: "capitalize" }}>
              {resResult?.payment_status || "pending"}
            </div>
          </div>
        </div>

        {resResult?.record && (
          <div style={{ textAlign: "left", marginTop: 24, padding: "16px 20px", background: "var(--surface)", border: "1px solid var(--surface-border)", borderRadius: 12 }}>
            <h4 style={{ margin: "0 0 12px", fontSize: "0.95rem", borderBottom: "1px dashed var(--surface-border)", paddingBottom: 8 }}>Booking Summary</h4>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8, fontSize: "0.85rem" }}>
              <span>Room</span>
              <span>{resResult.record.room_type} ({resResult.record.room_no})</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8, fontSize: "0.85rem" }}>
              <span>Dates</span>
              <span>{resResult.record.check_in} &rarr; {resResult.record.check_out}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8, fontSize: "0.85rem" }}>
              <span>Guests</span>
              <span>{resResult.record.adults} Adults</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 12, paddingTop: 12, borderTop: "1px dashed var(--surface-border)", fontWeight: 700, color: "var(--primary)" }}>
              <span>Total</span>
              <span>{Number(resResult.record.total).toFixed(2)} ETB</span>
            </div>
          </div>
        )}

        <div style={{ maxWidth: "360px", margin: "24px auto 0" }}>
          <QRPrintCard
            title="Room Reservation"
            subtitle="Show this QR at the front desk to verify"
            value={resResult?.reservation_no}
            url={`${window.location.origin}${import.meta.env.BASE_URL}verify/reservation/${resResult?.reservation_no}`}
          />
        </div>
        <div className="public-success-actions" style={{ display: "flex", gap: "10px", marginTop: "20px" }}>
          <button className="btn btn-secondary" style={{ flex: 1 }} onClick={openTrack}>Track Booking</button>
          <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => setView("home")}>Back to Home</button>
        </div>
      </div>
    </div>
  );
  }

  if (view === "payment_return") {
    const st = returnState || { kind: "failed", isOrder: false, no: "", message: "", title: "" };
    const isPending = st.kind === "pending";
    return (
      <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "24px" }}>
        <div className="glass-card" style={{ maxWidth: "480px", width: "100%", padding: "40px 36px", textAlign: "center" }}>
          {isPending ? (
            <>
              <div style={{ width: "72px", height: "72px", borderRadius: "50%", background: "rgba(251,191,36,0.14)", border: "1px solid rgba(251,191,36,0.4)", margin: "0 auto 20px", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--warning)" }}>
                <Clock size={36} />
              </div>
              <h2 style={{ fontSize: "1.5rem", fontWeight: "700", margin: "0 0 8px" }}>Payment Processing</h2>
              <p className="text-muted text-sm" style={{ margin: "0 0 4px" }}>We&apos;re still waiting for payment confirmation.</p>
              <p className="text-muted text-sm" style={{ margin: "0 0 20px" }}>Please don&apos;t submit the payment again.</p>
              <button className="btn btn-gold" disabled={submitting} onClick={reCheck} style={{ width: "100%", padding: "14px" }}>
                {submitting ? <Loader2 size={17} className="spin" /> : <RefreshCw size={17} />} Check again
              </button>
            </>
          ) : (
            <>
              <div style={{ width: "72px", height: "72px", borderRadius: "50%", background: "rgba(248,113,113,0.12)", border: "1px solid rgba(248,113,113,0.4)", margin: "0 auto 20px", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--danger)" }}>
                <XCircle size={36} />
              </div>
              <h2 style={{ fontSize: "1.5rem", fontWeight: "700", margin: "0 0 8px" }}>Payment Not Completed</h2>
              <p className="text-muted text-sm" style={{ margin: "0 0 4px" }}>Your payment was not confirmed.</p>
              <p className="text-muted text-sm" style={{ margin: "0 0 4px" }}><strong style={{ color: "var(--text-primary)" }}>{st.title}</strong></p>
              {st.message && <p className="text-muted text-sm" style={{ margin: "0 0 20px" }}>{st.message}</p>}
              <div className="public-success-actions" style={{ display: "flex", gap: "10px", flexDirection: "column" }}>
                <button className="btn btn-gold" disabled={submitting} onClick={rePay} style={{ padding: "14px" }}>
                  {submitting ? <Loader2 size={17} className="spin" /> : <RefreshCw size={17} />} Try Payment Again
                </button>
                <button className="btn btn-ghost" onClick={() => { setReturnState(null); setView("home"); }} style={{ padding: "12px", color: "var(--text-secondary)" }}>Back to Home</button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  if (view === "home") return (
    <div style={{ minHeight: "100vh" }}>
      {client && (
        <div className="public-client-bar" style={{
          position: "fixed", top: 0, left: 0, right: 0, zIndex: 200,
          background: "rgba(11,15,25,0.9)", backdropFilter: "blur(12px)",
          borderBottom: "1px solid var(--surface-border)",
          padding: "10px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div style={{
              width: 30, height: 30, borderRadius: 8,
              background: "linear-gradient(135deg,var(--primary),var(--secondary))",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontWeight: 700, color: "#0B0F19", fontSize: "0.8rem",
            }}>
              {client.name?.[0]?.toUpperCase() || "C"}
            </div>
            <span style={{ fontSize: "0.9rem", fontWeight: 600 }}>Hi, {client.name?.split(" ")[0] || "Guest"}</span>
          </div>
          <div className="public-client-actions" style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <button className="btn btn-secondary" style={{ padding: "6px 12px", fontSize: "0.8rem" }} onClick={openTrack}>My Activity</button>
            <button className="btn btn-ghost" style={{ padding: "6px 10px", fontSize: "0.8rem", color: "var(--danger)" }} onClick={clientLogout}>Logout</button>
          </div>
        </div>
      )}
      <div style={{ position: "relative", height: "100vh", minHeight: "560px", overflow: "hidden" }}>
        <img src={IMG_FOOD} alt="Food" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to bottom, rgba(11,15,25,0.5) 0%, rgba(11,15,25,0.85) 100%)" }} />
        <div style={{ position: "relative", zIndex: 1, height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "24px", textAlign: "center" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", background: "rgba(212,175,55,0.15)", border: "1px solid rgba(212,175,55,0.4)", borderRadius: "100px", padding: "6px 16px", marginBottom: "20px" }}>
            <Star size={14} color="var(--primary)" fill="var(--primary)" />
            <span style={{ color: "var(--primary)", fontSize: "0.8rem", fontWeight: "600", letterSpacing: "0.05em" }}>PREMIUM HOSPITALITY</span>
          </div>
          <h1 style={{ fontSize: "clamp(2.2rem,6vw,4rem)", fontWeight: "800", margin: "0 0 16px", letterSpacing: "-0.03em", lineHeight: 1.15 }}>
            {business}<br /><span style={{ color: "var(--primary)" }}>Experience</span>
          </h1>
          <p style={{ color: "rgba(255,255,255,0.75)", fontSize: "1.1rem", maxWidth: "540px", margin: "0 0 36px" }}>
            Authentic cuisine, luxury stays & seamless delivery - all in one place.
          </p>
          <div className="public-hero-actions" style={{ display: "flex", gap: "14px", flexWrap: "wrap", justifyContent: "center" }}>
            <button className="btn btn-primary" style={{ padding: "14px 32px", fontSize: "1rem" }} onClick={() => setView("menu")}><Utensils size={18} /> Order Food</button>
            <button className="btn btn-secondary" style={{ padding: "14px 32px", fontSize: "1rem" }} onClick={() => setView("rooms")}><BedDouble size={18} /> Book a Room</button>
            <button className="btn btn-ghost" style={{ padding: "14px 32px", fontSize: "1rem" }} onClick={openTrack}><CheckCircle2 size={18} /> Track Order</button>
          </div>
        </div>
      </div>
      <div style={{ background: "var(--surface)", padding: "60px 24px" }}>
        <div style={{ maxWidth: "1100px", margin: "0 auto" }}>
          <h2 style={{ textAlign: "center", fontSize: "clamp(1.5rem,3vw,2.2rem)", fontWeight: "700", margin: "0 0 48px", letterSpacing: "-0.02em" }}>Our Services</h2>
          <div className="public-service-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))", gap: "24px" }}>
            {[
              { img: IMG_FOOD, icon: <Utensils size={22} />, title: "Restaurant & Delivery", desc: "Enjoy authentic dishes fresh from our kitchen, delivered to your door within the city.", action: () => setView("menu"), btn: "Order Now" },
              { img: IMG_ROOM, icon: <BedDouble size={22} />, title: "Hotel Rooms", desc: "Luxurious rooms with modern amenities. Book online for the best rates.", action: () => setView("rooms"), btn: "Book a Room" },
              { img: IMG_DELIVERY, icon: <Truck size={22} />, title: "Fast Delivery", desc: "Get your food delivered hot and fresh. Real-time tracking, guaranteed freshness.", action: () => setView("menu"), btn: "Order Delivery" },
            ].map((s, i) => (
              <div key={i} className="glass-card" style={{ overflow: "hidden", display: "flex", flexDirection: "column" }}>
                <div style={{ height: "180px", overflow: "hidden" }}>
                  <img src={s.img} alt={s.title} style={{ width: "100%", height: "100%", objectFit: "cover", transition: "transform 0.4s ease" }} onMouseOver={e => e.target.style.transform = "scale(1.07)"} onMouseOut={e => e.target.style.transform = "scale(1)"} />
                </div>
                <div style={{ padding: "20px", flexGrow: 1, display: "flex", flexDirection: "column" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
                    <div style={{ width: "36px", height: "36px", borderRadius: "8px", background: "linear-gradient(135deg,var(--primary),var(--secondary))", display: "flex", alignItems: "center", justifyContent: "center", color: "#0B0F19" }}>{s.icon}</div>
                    <h3 style={{ fontSize: "1.1rem", fontWeight: "700", margin: 0 }}>{s.title}</h3>
                  </div>
                  <p className="text-muted text-sm" style={{ flexGrow: 1, margin: "0 0 16px" }}>{s.desc}</p>
                  <button className="btn btn-primary" style={{ width: "100%" }} onClick={s.action}>{s.btn} <ChevronRight size={16} /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div style={{ background: "var(--background)", borderTop: "1px solid var(--surface-border)", padding: "24px", textAlign: "center" }}>
        <p className="text-muted text-sm">Copyright {new Date().getFullYear()} {business} - All rights reserved.</p>
        {branch.phone && <p className="text-muted text-sm" style={{ marginTop: "4px" }}><Phone size={13} style={{ verticalAlign: "-2px", marginRight: "4px" }} />{branch.phone}</p>}
      </div>
    </div>
  );

  if (view === "menu") return (
    <div style={{ minHeight: "100vh" }}>
      <div className="public-menu-header" style={{ background: "var(--surface)", borderBottom: "1px solid var(--surface-border)", padding: "14px 24px", display: "flex", alignItems: "center", justifyContent: "space-between", position: "sticky", top: 0, zIndex: 100 }}>
        <button className="btn btn-ghost" onClick={() => setView("home")} style={{ fontWeight: "700", fontSize: "1rem", color: "var(--primary)", padding: "6px 10px" }}>â† {business}</button>
        <div className="public-menu-actions" style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          <button className="btn btn-secondary" onClick={() => setView("rooms")}><BedDouble size={16} /> Book Room</button>
          {client && (
            <>
              <button className="btn btn-ghost" style={{ padding: "8px 10px", fontSize: "0.85rem", color: "var(--primary)" }} onClick={openTrack}>My Activity</button>
              <button className="btn btn-ghost" style={{ padding: "8px 10px", fontSize: "0.85rem", color: "var(--danger)" }} onClick={clientLogout}>Logout</button>
            </>
          )}
          <button onClick={() => setCartOpen(true)} style={{ position: "relative", display: "flex", alignItems: "center", gap: "8px", padding: "10px 18px", borderRadius: "10px", background: "linear-gradient(135deg,var(--primary),var(--secondary))", color: "#0B0F19", fontWeight: "700", border: "none", cursor: "pointer", fontSize: "0.9rem" }}>
            <ShoppingCart size={18} /> Cart
            {cartCount > 0 && <span style={{ position: "absolute", top: "-8px", right: "-8px", background: "var(--danger)", color: "white", borderRadius: "50%", width: "20px", height: "20px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.7rem", fontWeight: "700" }}>{cartCount}</span>}
          </button>
        </div>
      </div>
      {menuData && (
        <div style={{ background: "var(--surface)", borderBottom: "1px solid var(--surface-border)", padding: "12px 24px", display: "flex", gap: "8px", overflowX: "auto" }}>
          {menuData.categories.map(c => (
            <button key={c.id} onClick={() => setActiveCat(c.id)} style={{ flexShrink: 0, background: activeCat === c.id ? "linear-gradient(135deg,var(--primary),var(--secondary))" : "transparent", color: activeCat === c.id ? "#0B0F19" : "var(--text-secondary)", border: activeCat === c.id ? "none" : "1px solid var(--surface-border)", padding: "8px 18px", borderRadius: "100px", cursor: "pointer", fontWeight: activeCat === c.id ? "700" : "500", fontSize: "0.875rem", transition: "all 0.2s" }}>{c.name}</button>
          ))}
        </div>
      )}
      <div className="public-content" style={{ maxWidth: "960px", margin: "0 auto", padding: "28px 24px 80px" }}>
        {loadingMenu && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "60px" }}>Loading menu...</div>}
        {menuData && menuData.categories.filter(c => !activeCat || c.id === activeCat).map(c => (
          <div key={c.id} style={{ marginBottom: "36px" }}>
            <h2 style={{ fontSize: "1.3rem", fontWeight: "700", margin: "0 0 16px", paddingBottom: "10px", borderBottom: "2px solid var(--primary)", display: "inline-block" }}>{c.name}</h2>
            <div className="public-card-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(280px,1fr))", gap: "16px" }}>
              {c.items.map(it => {
                const inCart = cart.find(x => x.id === it.id);
                return (
                  <div key={it.id} className="glass-card" style={{ overflow: "hidden", opacity: it.available ? 1 : 0.55, display: "flex", flexDirection: "column" }}>
                    {it.image ? <img src={it.image} alt={it.name} style={{ height: "140px", width: "100%", objectFit: "cover" }} onError={e => { e.target.style.display = "none"; }} /> : <div style={{ height: "140px", background: "var(--surface-border)", display: "flex", alignItems: "center", justifyContent: "center" }}><Utensils size={36} style={{ color: "var(--text-muted)" }} /></div>}
                    <div style={{ padding: "14px", flexGrow: 1, display: "flex", flexDirection: "column" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "6px" }}>
                        <span style={{ fontWeight: "700", fontSize: "1rem" }}>{it.name}</span>
                        {it.available ? <span style={{ color: "var(--success)", fontSize: "0.72rem", fontWeight: "600", display: "flex", alignItems: "center", gap: "4px" }}><CheckCircle2 size={13} />Available</span> : <span style={{ color: "var(--danger)", fontSize: "0.72rem", fontWeight: "600", display: "flex", alignItems: "center", gap: "4px" }}><XCircle size={13} />Unavailable</span>}
                      </div>
                      {it.description && <p className="text-muted text-xs" style={{ margin: "0 0 10px", flexGrow: 1 }}>{it.description}</p>}
                      <div className="public-item-actions" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: "auto" }}>
                        <div style={{ fontWeight: "800", color: "var(--primary)", fontSize: "1.05rem" }}>{fmt(it.price)} <span style={{ fontSize: "0.72rem", color: "var(--text-muted)", fontWeight: "500" }}>ETB</span></div>
                        {it.available && (inCart ? (
                          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            <button onClick={() => removeFromCart(it.id)} style={{ width: "28px", height: "28px", borderRadius: "50%", border: "1px solid var(--surface-border)", background: "transparent", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-primary)" }}><Minus size={14} /></button>
                            <span style={{ fontWeight: "700", minWidth: "20px", textAlign: "center" }}>{inCart.qty}</span>
                            <button onClick={() => addToCart(it)} style={{ width: "28px", height: "28px", borderRadius: "50%", background: "linear-gradient(135deg,var(--primary),var(--secondary))", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "#0B0F19" }}><Plus size={14} /></button>
                          </div>
                        ) : (
                          <button onClick={() => addToCart({ id: it.id, name: it.name, price: it.price })} style={{ display: "flex", alignItems: "center", gap: "6px", padding: "6px 14px", borderRadius: "8px", background: "linear-gradient(135deg,var(--primary),var(--secondary))", border: "none", cursor: "pointer", fontWeight: "700", fontSize: "0.8rem", color: "#0B0F19" }}><Plus size={14} /> Add</button>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      {cartOpen && (
        <div style={{ position: "fixed", inset: 0, zIndex: 500, display: "flex" }}>
          <div style={{ flexGrow: 1, background: "rgba(11,15,25,0.6)", backdropFilter: "blur(4px)" }} onClick={() => setCartOpen(false)} />
          <div className="public-cart-panel" style={{ width: "100%", maxWidth: "440px", background: "var(--surface)", display: "flex", flexDirection: "column", height: "100%", overflowY: "auto" }}>
            <div style={{ padding: "20px 24px", borderBottom: "1px solid var(--surface-border)", display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
              <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: "700" }}>Your Cart ({cartCount})</h3>
              <button className="btn btn-ghost" style={{ padding: "4px" }} onClick={() => setCartOpen(false)}><X size={20} /></button>
            </div>
            {cart.length === 0 ? (
              <div style={{ flexGrow: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "16px", padding: "40px" }}>
                <ShoppingCart size={48} style={{ color: "var(--text-muted)" }} />
                <p className="text-muted">Your cart is empty. Add items from the menu!</p>
              </div>
            ) : (
              <div style={{ flexGrow: 1, overflowY: "auto", padding: "16px 24px" }}>
                {error && (
                  <div style={{ color: "var(--danger)", marginBottom: "12px", fontSize: "0.875rem" }}>
                    {typeof error === 'object' ? JSON.stringify(error) : String(error)}
                  </div>
                )}
                {cart.map(item => (
                  <div key={item.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 0", borderBottom: "1px solid var(--surface-border)" }}>
                    <div>
                      <div style={{ fontWeight: "600", fontSize: "0.9rem" }}>{item.name}</div>
                      <div style={{ color: "var(--primary)", fontWeight: "700", fontSize: "0.85rem" }}>{fmt(item.price)} ETB x {item.qty}</div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <button onClick={() => removeFromCart(item.id)} style={{ width: "28px", height: "28px", borderRadius: "50%", border: "1px solid var(--surface-border)", background: "transparent", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><Minus size={13} /></button>
                      <span style={{ fontWeight: "700", minWidth: "20px", textAlign: "center" }}>{item.qty}</span>
                      <button onClick={() => addToCart(item)} style={{ width: "28px", height: "28px", borderRadius: "50%", background: "linear-gradient(135deg,var(--primary),var(--secondary))", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "#0B0F19" }}><Plus size={13} /></button>
                    </div>
                  </div>
                ))}
                <div style={{ padding: "16px 0", borderTop: "1px solid var(--surface-border)", marginTop: "8px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}><span className="text-muted text-sm">Subtotal</span><span>{fmt(cartTotal)} ETB</span></div>
                  {isDelivery && <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "12px" }}><span className="text-muted text-sm">Delivery fee</span><span>{fmt(DELIVERY_FEE)} ETB</span></div>}
                  <div style={{ display: "flex", justifyContent: "space-between", fontWeight: "700", fontSize: "1.05rem", color: "var(--primary)" }}><span>Total</span><span>{fmt(orderTotal)} ETB</span></div>
                </div>
<form onSubmit={placeOrder} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  <div>
                    <label className="form-label">Order Type</label>
                    <div style={{ display: "flex", gap: "8px" }}>
                      {[
                        { val: "delivery", label: "Delivery", Icon: Truck },
                        { val: "dine_in", label: "Dine-in", Icon: Utensils },
                      ].map(({ val, label, Icon }) => (
                        <button key={val} type="button" onClick={() => setOrderForm(f => ({ ...f, order_type: val, address: val === "dine_in" ? "" : f.address }))} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", padding: "10px", borderRadius: "8px", border: orderForm.order_type === val ? "2px solid var(--primary)" : "1px solid var(--surface-border)", background: orderForm.order_type === val ? "rgba(212,175,55,0.15)" : "transparent", color: orderForm.order_type === val ? "var(--primary)" : "var(--text-secondary)", fontWeight: orderForm.order_type === val ? "700" : "500", cursor: "pointer", fontSize: "0.85rem" }}>
                          <Icon size={16} />{label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <h4 style={{ margin: "8px 0 0", fontWeight: "700" }}>{isDelivery ? "Delivery Details" : "Dine-In Details"}</h4>
                  {isDelivery ? (
                    <>
                      <div><label className="form-label">Your Name *</label><input required className="input-field" placeholder="Full name" value={orderForm.customer_name} onChange={e => setOrderForm({ ...orderForm, customer_name: e.target.value })} /></div>
                      <div><label className="form-label">Phone *</label><input type="tel" required className="input-field" placeholder="+251..." value={orderForm.phone} onChange={e => setOrderForm({ ...orderForm, phone: e.target.value })} /></div>
                      <div><label className="form-label">Delivery Address *</label><textarea required className="input-field" rows="2" placeholder="Your full delivery address..." value={orderForm.address} onChange={e => setOrderForm({ ...orderForm, address: e.target.value })} /></div>
                    </>
                  ) : (
                    <div>
                      <label className="form-label">Table Number</label>
                      <input className="input-field" placeholder="e.g. 5 or A3" value={orderForm.table} onChange={e => setOrderForm({ ...orderForm, table: e.target.value })} />
                      <p className="text-muted text-xs" style={{ margin: "6px 0 0" }}>Let us know where you&apos;re sitting so we can serve you.</p>
                    </div>
                  )}
                  <div>
                    <label className="form-label">Payment Method</label>
                    <select className="input-field" value={orderForm.payment} onChange={e => setOrderForm({ ...orderForm, payment: e.target.value })}>
                      {/* Only offer Chapa when the server reports it as ready —
                          otherwise the customer would hit a dead end. */}
                      {onlineReady && <option value="chapa">Chapa (Telebirr, CBE Birr & more)</option>}
                      <option value="cash">{isDelivery ? "Cash on Delivery" : "Pay at Venue"}</option>
                    </select>
                  </div>
                  <div><label className="form-label">Notes</label><input className="input-field" placeholder="Special instructions..." value={orderForm.notes} onChange={e => setOrderForm({ ...orderForm, notes: e.target.value })} /></div>
                  <button type="submit" disabled={submitting} style={{ marginTop: "8px", padding: "14px", borderRadius: "10px", background: "linear-gradient(135deg,var(--primary),var(--secondary))", color: "#0B0F19", fontWeight: "700", border: "none", cursor: "pointer", fontSize: "0.95rem", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                    <CreditCard size={18} />{submitting ? "Placing order\u2026" : (orderForm.payment === "chapa" ? `Pay with Chapa \u2014 ${fmt(orderTotal)} ETB` : `Place Order \u2014 ${fmt(orderTotal)} ETB`)}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );

  if (view === "rooms") return (
    <div style={{ minHeight: "100vh" }}>
      <div style={{ position: "relative", height: "300px", overflow: "hidden" }}>
        <img src={IMG_ROOM} alt="Hotel Room" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center top" }} />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to bottom, rgba(11,15,25,0.5) 0%, rgba(11,15,25,0.85) 100%)" }} />
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "24px", textAlign: "center" }}>
          <h1 style={{ fontSize: "clamp(1.8rem,5vw,3rem)", fontWeight: "800", margin: "0 0 8px" }}>Luxury <span style={{ color: "var(--primary)" }}>Rooms</span></h1>
          <p style={{ color: "rgba(255,255,255,0.75)", fontSize: "1rem" }}>Choose your perfect stay. Book online in minutes.</p>
        </div>
        <button className="btn btn-ghost" style={{ position: "absolute", top: "16px", left: "16px", background: "rgba(255,255,255,0.12)", color: "white", border: "1px solid rgba(255,255,255,0.3)" }} onClick={() => setView("home")}>← Back</button>
      </div>
      <div className="public-content" style={{ maxWidth: "1060px", margin: "0 auto", padding: "36px 24px 80px" }}>
        {loadingRooms && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "40px" }}>Loading rooms…</div>}
        {error && <div style={{ color: "var(--danger)", textAlign: "center" }}>{error}</div>}
        {(() => {
          const groups = {};
          roomData.forEach(r => { const k = r.type_name || "Rooms"; (groups[k] = groups[k] || []).push(r); });
          const statusLabel = { available: "Available", occupied: "Occupied", cleaning: "Cleaning", maintenance: "Maintenance" };
          const statusColor = { available: "#22c55e", occupied: "#f43f5e", cleaning: "#fbbf24", maintenance: "#94a3b8" };
          return Object.keys(groups).map(type => (
            <div key={type} style={{ marginBottom: "48px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "16px" }}>
                <h2 style={{ fontSize: "1.4rem", fontWeight: "700", margin: "0", letterSpacing: "-0.02em" }}>{type}</h2>
                <div style={{ height: 1, flex: 1, background: "var(--surface-border)" }} />
                <span className="text-muted text-xs">{fmt(groups[type][0]?.price)} ETB/night</span>
              </div>
              <div className="public-card-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(280px,1fr))", gap: "24px" }}>
                {groups[type].map(room => {
                  const avail = room.status === "available";
                  return (
                    <div key={room.id} className="glass-card" style={{ overflow: "hidden", display: "flex", flexDirection: "column", opacity: avail ? 1 : 0.75 }}>
                      <div style={{ height: "170px", overflow: "hidden", position: "relative", background: "var(--surface-border)" }}>
                        <img src={IMG_ROOM} alt={room.room_no} style={{ width: "100%", height: "100%", objectFit: "cover", filter: avail ? "none" : "grayscale(0.5)" }} />
                        <span style={{ position: "absolute", top: "12px", right: "12px", background: statusColor[room.status] || "#94a3b8", color: "white", fontSize: "0.72rem", fontWeight: "700", padding: "4px 10px", borderRadius: "100px", textTransform: "capitalize" }}>{statusLabel[room.status] || room.status}</span>
                      </div>
                      <div style={{ padding: "18px", flexGrow: 1, display: "flex", flexDirection: "column" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "8px" }}>
                          <div>
                            <div style={{ fontWeight: "700", fontSize: "1.1rem" }}>Room {room.room_no}</div>
                            <div className="text-muted text-xs" style={{ marginTop: "2px" }}>{room.type_name} • {room.capacity} guests max</div>
                          </div>
                          <div style={{ textAlign: "right" }}>
                            <div style={{ fontWeight: "800", color: "var(--primary)", fontSize: "1.1rem" }}>{fmt(room.price)}</div>
                            <div className="text-muted text-xs">ETB/night</div>
                          </div>
                        </div>
                        {avail ? (
                          <button className="btn btn-primary" style={{ marginTop: "auto", width: "100%" }} onClick={() => setResForm(f => ({ ...f, room_id: room.id, check_in: today }))}>Book This Room</button>
                        ) : (
                          <div className="text-muted text-xs" style={{ marginTop: "auto", textAlign: "center", padding: "10px" }}>Unavailable for booking</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ));
        })()}
        {roomData.length === 0 && !loadingRooms && (
          <div className="text-muted text-sm" style={{ textAlign: "center", padding: "40px" }}>No rooms available at this branch.</div>
        )}
        {resForm.room_id && (
          <div className="glass-card public-booking-card" style={{ maxWidth: "600px", margin: "0 auto", padding: "32px" }}>
            <h3 style={{ fontSize: "1.3rem", fontWeight: "700", margin: "0 0 24px" }}>Complete Your Booking</h3>
            {error && <div style={{ color: "var(--danger)", marginBottom: "12px", fontSize: "0.875rem" }}>{error}</div>}
            <form onSubmit={makeReservation} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div className="public-form-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                <div><label className="form-label">Your Name *</label><input required className="input-field" value={resForm.customer_name} onChange={e => setResForm({ ...resForm, customer_name: e.target.value })} /></div>
                <div><label className="form-label">Phone *</label><input type="tel" required className="input-field" value={resForm.phone} onChange={e => setResForm({ ...resForm, phone: e.target.value })} /></div>
              </div>
              <div><label className="form-label">Email {resForm.payment !== "cash" && <span style={{ color: "var(--primary)" }}>*</span>}</label><input type="email" required={resForm.payment !== "cash"} className="input-field" placeholder="For your payment receipt" value={resForm.email} onChange={e => setResForm({ ...resForm, email: e.target.value })} /></div>
              <div>
                <label className="form-label">Room</label>
                <select className="input-field" required value={resForm.room_id} onChange={e => setResForm({ ...resForm, room_id: e.target.value })}>
                  <option value="">Select room…</option>
                  {roomData.filter(r => r.status === "available").map(r => <option key={r.id} value={r.id}>Room {r.room_no} — {r.type_name} ({r.price} ETB/night)</option>)}
                </select>
              </div>
              <div className="public-form-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                <div><label className="form-label">Check-in *</label><input type="date" required className="input-field" min={today} value={resForm.check_in} onChange={e => setResForm({ ...resForm, check_in: e.target.value })} /></div>
                <div><label className="form-label">Check-out *</label><input type="date" required className="input-field" min={resForm.check_in || today} value={resForm.check_out} onChange={e => setResForm({ ...resForm, check_out: e.target.value })} /></div>
              </div>
              <div><label className="form-label">Guests</label><input type="number" min="1" className="input-field" value={resForm.adults} onChange={e => setResForm({ ...resForm, adults: e.target.value })} /></div>
              {(() => {
                const room = roomById(resForm.room_id);
                const nights = nightsFor(resForm.check_in, resForm.check_out);
                const total = (room?.price || 0) * nights;
                if (!room || !resForm.check_in || !resForm.check_out) return null;
                return (
                  <div className="glass-panel" style={{ padding: "16px 18px", background: "rgba(212,175,55,0.06)", border: "1px solid rgba(212,175,55,0.35)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}><span className="text-muted text-sm">Room</span><span className="text-sm" style={{ fontWeight: 600 }}>{fmt(room.price)} ETB / night</span></div>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}><span className="text-muted text-sm">Stay</span><span className="text-sm" style={{ fontWeight: 600 }}>{nights} {nights === 1 ? "night" : "nights"}</span></div>
                    <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid rgba(212,175,55,0.25)", paddingTop: "8px", marginTop: "6px" }}><span className="text-sm" style={{ fontWeight: 700 }}>Total</span><span style={{ fontWeight: 800, color: "var(--gold)", fontSize: "1.05rem" }}>{fmt(total)} ETB</span></div>
                  </div>
                );
              })()}
              <div><label className="form-label">Special Requests</label><textarea className="input-field" rows="2" value={resForm.notes} onChange={e => setResForm({ ...resForm, notes: e.target.value })} /></div>
              <div>
                <label className="form-label">Payment Method</label>
                <select className="input-field" value={resForm.payment} onChange={e => setResForm({ ...resForm, payment: e.target.value })}>
                  {onlineReady && <option value="chapa">Chapa (Telebirr, CBE Birr & more)</option>}
                  <option value="cash">Pay at Hotel</option>
                </select>
              </div>
              <button type="submit" disabled={submitting} style={{ padding: "14px", borderRadius: "10px", background: "linear-gradient(135deg,var(--primary),var(--secondary))", color: "#0B0F19", fontWeight: "700", border: "none", cursor: "pointer", fontSize: "0.95rem", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                <CreditCard size={18} />{submitting ? "Booking…" : resForm.payment === "cash" ? "Confirm Booking" : "Pay to Confirm Booking"}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );

  return null;
};

export default PublicMenu;

import { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { ShoppingCart, X, Plus, Minus, Utensils, BedDouble, Truck, Phone, CheckCircle2, XCircle, Star, ChevronRight, CreditCard } from "lucide-react";
import { API_BASE } from "../api";
import QRPrintCard from "./QRPrintCard";

const DELIVERY_FEE = 50;
const IMG_FOOD = `${import.meta.env.BASE_URL}images/food_hero.png`;
const IMG_ROOM = `${import.meta.env.BASE_URL}images/hotel_room.png`;
const IMG_DELIVERY = `${import.meta.env.BASE_URL}images/delivery_hero.png`;

const PublicMenu = ({ onCreateClient }) => {
  const [view, setView] = useState("home");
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
    return { customer_name: c.name || "", phone: c.phone || "", email: c.email || "", address: c.address || "", notes: "", payment: "chapa" };
  });
  const [resForm, setResForm] = useState(() => {
    const c = JSON.parse(localStorage.getItem("hospitality_client") || "{}");
    return { customer_name: c.name || "", phone: c.phone || "", room_id: "", check_in: "", check_out: "", adults: 1, notes: "", payment: "chapa" };
  });
  const [submitting, setSubmitting] = useState(false);
  const [orderResult, setOrderResult] = useState(null);
  const [resResult, setResResult] = useState(null);
  const [error, setError] = useState("");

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
  const addToCart = (item) => setCart(c => { const ex = c.find(x => x.id === item.id); return ex ? c.map(x => x.id === item.id ? { ...x, qty: x.qty + 1 } : x) : [...c, { ...item, qty: 1 }]; });
  const removeFromCart = (id) => setCart(c => c.map(x => x.id === id ? { ...x, qty: Math.max(0, x.qty - 1) } : x).filter(x => x.qty > 0));
  const clearCart = () => setCart([]);

  const placeOrder = async (e) => {
    e.preventDefault(); setSubmitting(true); setError("");
    try {
      const res = await fetch(`${API_BASE}?action=public_order`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...orderForm, branch_id: 1, total: cartTotal + DELIVERY_FEE, items: cart.map(i => ({ id: i.id, quantity: i.qty, price: i.price })) }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Order failed");
      if (d.payment?.checkout_url) {
        window.open(d.payment.checkout_url, "_blank", "noopener,noreferrer");
      }
      if (orderForm.customer_name && orderForm.phone) {
        const saved = JSON.parse(localStorage.getItem("hospitality_client") || "{}");
        const updated = { ...saved, name: orderForm.customer_name, phone: orderForm.phone, email: orderForm.email || saved.email, address: orderForm.address || saved.address };
        localStorage.setItem("hospitality_client", JSON.stringify(updated));
        setClient(updated);
        if (onCreateClient) onCreateClient(updated);
      }
      setOrderResult(d); clearCart(); setView("order_success");
    } catch (e) { setError(e.message); }
    setSubmitting(false);
  };

  const makeReservation = async (e) => {
    e.preventDefault(); setSubmitting(true); setError("");
    try {
      const res = await fetch(`${API_BASE}?action=reserve`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...resForm, branch_id: 1, total: 0, status: "pending" }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Booking failed");
      if (d.payment?.checkout_url) {
        window.open(d.payment.checkout_url, "_blank", "noopener,noreferrer");
      }
      if (resForm.customer_name && resForm.phone) {
        const saved = JSON.parse(localStorage.getItem("hospitality_client") || "{}");
        const updated = { ...saved, name: resForm.customer_name, phone: resForm.phone };
        localStorage.setItem("hospitality_client", JSON.stringify(updated));
        setClient(updated);
        if (onCreateClient) onCreateClient(updated);
      }
      setResResult(d); setView("reserve_success");
    } catch (e) { setError(e.message); }
    setSubmitting(false);
  };

  const clientLogout = async () => {
    try { await fetch(`${API_BASE}?action=client_logout`, { method: "POST", credentials: "same-origin" }); } catch { /* ignore */ }
    localStorage.removeItem("hospitality_client");
    setClient(null);
    setTrackData(null);
  };

  const openTrack = () => {
    setView("track");
    const phone = (client && client.phone) || "";
    if (phone) { setTrackPhone(phone); loadTrackAuthed(); }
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
    new: "New", confirmed: "Confirmed", preparing: "Preparing", ready: "Ready",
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
          <form onSubmit={loadTrack} style={{ display: "flex", gap: "8px", marginBottom: "24px" }}>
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
        <p className="text-muted text-sm">Your order <strong style={{ color: "var(--primary)" }}>{orderResult?.order_no}</strong> has been received and sent to our kitchen &amp; delivery team.</p>
        <div style={{ display: "flex", justifyContent: "center", gap: "24px", marginTop: "20px" }}>
          <div>
            <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Order Status</div>
            <div style={{ fontWeight: "700", color: "var(--warning)", marginTop: 4 }}>Confirmed</div>
          </div>
          <div>
            <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Payment</div>
            <div style={{ fontWeight: "700", color: orderResult?.payment_status === "paid" ? "var(--success)" : "var(--warning)", marginTop: 4, textTransform: "capitalize" }}>
              {orderResult?.payment_status || "pending"}
            </div>
          </div>
        </div>
        <div style={{ maxWidth: "360px", margin: "24px auto 0" }}>
          <QRPrintCard
            title="Your Order"
            subtitle="Show this QR to verify your order"
            value={orderResult?.order_no}
            url={`${window.location.origin}${import.meta.env.BASE_URL}verify/order/${orderResult?.order_no}`}
          />
        </div>
        <div style={{ display: "flex", gap: "10px", marginTop: "20px" }}>
          <button className="btn btn-secondary" style={{ flex: 1 }} onClick={openTrack}>Track Order</button>
          <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => setView("home")}>Back to Home</button>
        </div>
      </div>
    </div>
  );

  if (view === "reserve_success") return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "24px" }}>
      <div className="glass-card" style={{ maxWidth: "480px", width: "100%", padding: "40px 36px", textAlign: "center" }}>
        <div style={{ width: "72px", height: "72px", borderRadius: "50%", background: "linear-gradient(135deg, var(--primary), var(--secondary))", margin: "0 auto 20px", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <BedDouble size={36} color="#0B0F19" />
        </div>
        <h2 style={{ fontSize: "1.5rem", fontWeight: "700", margin: "0 0 8px" }}>Room Booked!</h2>
        <p className="text-muted text-sm">Your reservation <strong style={{ color: "var(--primary)" }}>{resResult?.reservation_no}</strong> is pending confirmation. Our team will reach you soon.</p>
        <div style={{ display: "flex", justifyContent: "center", gap: "24px", marginTop: "20px" }}>
          <div>
            <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Booking Status</div>
            <div style={{ fontWeight: "700", color: "var(--warning)", marginTop: 4, textTransform: "capitalize" }}>Pending</div>
          </div>
          <div>
            <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Payment</div>
            <div style={{ fontWeight: "700", color: resResult?.payment_status === "paid" ? "var(--success)" : "var(--warning)", marginTop: 4, textTransform: "capitalize" }}>
              {resResult?.payment_status || "pending"}
            </div>
          </div>
        </div>
        <div style={{ maxWidth: "360px", margin: "24px auto 0" }}>
          <QRPrintCard
            title="Room Reservation"
            subtitle="Show this QR at the front desk to verify"
            value={resResult?.reservation_no}
            url={`${window.location.origin}${import.meta.env.BASE_URL}verify/reservation/${resResult?.reservation_no}`}
          />
        </div>
        <div style={{ display: "flex", gap: "10px", marginTop: "20px" }}>
          <button className="btn btn-secondary" style={{ flex: 1 }} onClick={openTrack}>Track Booking</button>
          <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => setView("home")}>Back to Home</button>
        </div>
      </div>
    </div>
  );

  if (view === "home") return (
    <div style={{ minHeight: "100vh" }}>
      {client && (
        <div style={{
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
          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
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
            Authentic cuisine, luxury stays & seamless delivery â€” all in one place.
          </p>
          <div style={{ display: "flex", gap: "14px", flexWrap: "wrap", justifyContent: "center" }}>
            <button className="btn btn-primary" style={{ padding: "14px 32px", fontSize: "1rem" }} onClick={() => setView("menu")}><Utensils size={18} /> Order Food</button>
            <button className="btn btn-secondary" style={{ padding: "14px 32px", fontSize: "1rem" }} onClick={() => setView("rooms")}><BedDouble size={18} /> Book a Room</button>
            <button className="btn btn-ghost" style={{ padding: "14px 32px", fontSize: "1rem" }} onClick={openTrack}><CheckCircle2 size={18} /> Track Order</button>
          </div>
        </div>
      </div>
      <div style={{ background: "var(--surface)", padding: "60px 24px" }}>
        <div style={{ maxWidth: "1100px", margin: "0 auto" }}>
          <h2 style={{ textAlign: "center", fontSize: "clamp(1.5rem,3vw,2.2rem)", fontWeight: "700", margin: "0 0 48px", letterSpacing: "-0.02em" }}>Our Services</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))", gap: "24px" }}>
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
        <p className="text-muted text-sm">Â© {new Date().getFullYear()} {business} â€” All rights reserved.</p>
        {branch.phone && <p className="text-muted text-sm" style={{ marginTop: "4px" }}><Phone size={13} style={{ verticalAlign: "-2px", marginRight: "4px" }} />{branch.phone}</p>}
      </div>
    </div>
  );

  if (view === "menu") return (
    <div style={{ minHeight: "100vh" }}>
      <div style={{ background: "var(--surface)", borderBottom: "1px solid var(--surface-border)", padding: "14px 24px", display: "flex", alignItems: "center", justifyContent: "space-between", position: "sticky", top: 0, zIndex: 100 }}>
        <button className="btn btn-ghost" onClick={() => setView("home")} style={{ fontWeight: "700", fontSize: "1rem", color: "var(--primary)", padding: "6px 10px" }}>â† {business}</button>
        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          <button className="btn btn-secondary" onClick={() => setView("rooms")}><BedDouble size={16} /> Book Room</button>
          {client && (
            <>
              <button className="btn btn-ghost" style={{ padding: "8px 10px", fontSize: "0.85rem", color: "var(--primary)" }} onClick={openTrack}>My Activity</button>
              <button className="btn btn-ghost" style={{ padding: "8px 10px", fontSize: "0.85rem", color: "var(--danger)" }} onClick={clientLogout}>Logout</button>
            </>
          )}
          {!client && (
            <Link to="/customer-login" style={{ textDecoration: "none" }}><button className="btn btn-ghost" style={{ padding: "8px 10px", fontSize: "0.85rem" }}>Sign In</button></Link>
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
      <div style={{ maxWidth: "960px", margin: "0 auto", padding: "28px 24px 80px" }}>
        {loadingMenu && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "60px" }}>Loading menuâ€¦</div>}
        {menuData && menuData.categories.filter(c => !activeCat || c.id === activeCat).map(c => (
          <div key={c.id} style={{ marginBottom: "36px" }}>
            <h2 style={{ fontSize: "1.3rem", fontWeight: "700", margin: "0 0 16px", paddingBottom: "10px", borderBottom: "2px solid var(--primary)", display: "inline-block" }}>{c.name}</h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(280px,1fr))", gap: "16px" }}>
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
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: "auto" }}>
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
          <div style={{ width: "100%", maxWidth: "440px", background: "var(--surface)", display: "flex", flexDirection: "column", height: "100%", overflowY: "auto" }}>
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
                {error && <div style={{ color: "var(--danger)", marginBottom: "12px", fontSize: "0.875rem" }}>{error}</div>}
                {cart.map(item => (
                  <div key={item.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 0", borderBottom: "1px solid var(--surface-border)" }}>
                    <div>
                      <div style={{ fontWeight: "600", fontSize: "0.9rem" }}>{item.name}</div>
                      <div style={{ color: "var(--primary)", fontWeight: "700", fontSize: "0.85rem" }}>{fmt(item.price)} ETB Ã— {item.qty}</div>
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
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "12px" }}><span className="text-muted text-sm">Delivery fee</span><span>{fmt(DELIVERY_FEE)} ETB</span></div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontWeight: "700", fontSize: "1.05rem", color: "var(--primary)" }}><span>Total</span><span>{fmt(cartTotal + DELIVERY_FEE)} ETB</span></div>
                </div>
                <form onSubmit={placeOrder} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  <h4 style={{ margin: "8px 0 0", fontWeight: "700" }}>Delivery Details</h4>
                  <div><label className="form-label">Your Name *</label><input required className="input-field" placeholder="Full name" value={orderForm.customer_name} onChange={e => setOrderForm({ ...orderForm, customer_name: e.target.value })} /></div>
                  <div><label className="form-label">Phone *</label><input type="tel" required className="input-field" placeholder="+251..." value={orderForm.phone} onChange={e => setOrderForm({ ...orderForm, phone: e.target.value })} /></div>
                  <div><label className="form-label">Delivery Address *</label><textarea required className="input-field" rows="2" placeholder="Your full delivery address..." value={orderForm.address} onChange={e => setOrderForm({ ...orderForm, address: e.target.value })} /></div>
                  <div>
                    <label className="form-label">Payment Method</label>
                    <select className="input-field" value={orderForm.payment} onChange={e => setOrderForm({ ...orderForm, payment: e.target.value })}>
                      <option value="chapa">Chapa</option>
                      <option value="telebirr">Telebirr</option>
                      <option value="cash">Cash on Delivery</option>
                    </select>
                  </div>
                  <div><label className="form-label">Notes</label><input className="input-field" placeholder="Special instructions..." value={orderForm.notes} onChange={e => setOrderForm({ ...orderForm, notes: e.target.value })} /></div>
                  <button type="submit" disabled={submitting} style={{ marginTop: "8px", padding: "14px", borderRadius: "10px", background: "linear-gradient(135deg,var(--primary),var(--secondary))", color: "#0B0F19", fontWeight: "700", border: "none", cursor: "pointer", fontSize: "0.95rem", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                    <CreditCard size={18} />{submitting ? "Placing orderâ€¦" : `Place Order â€” ${fmt(cartTotal + DELIVERY_FEE)} ETB`}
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
      <div style={{ maxWidth: "1060px", margin: "0 auto", padding: "36px 24px 80px" }}>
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
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(280px,1fr))", gap: "24px" }}>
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
          <div className="glass-card" style={{ maxWidth: "600px", margin: "0 auto", padding: "32px" }}>
            <h3 style={{ fontSize: "1.3rem", fontWeight: "700", margin: "0 0 24px" }}>Complete Your Booking</h3>
            {error && <div style={{ color: "var(--danger)", marginBottom: "12px", fontSize: "0.875rem" }}>{error}</div>}
            <form onSubmit={makeReservation} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                <div><label className="form-label">Your Name *</label><input required className="input-field" value={resForm.customer_name} onChange={e => setResForm({ ...resForm, customer_name: e.target.value })} /></div>
                <div><label className="form-label">Phone *</label><input type="tel" required className="input-field" value={resForm.phone} onChange={e => setResForm({ ...resForm, phone: e.target.value })} /></div>
              </div>
              <div>
                <label className="form-label">Room</label>
                <select className="input-field" required value={resForm.room_id} onChange={e => setResForm({ ...resForm, room_id: e.target.value })}>
                  <option value="">Select room…</option>
                  {roomData.filter(r => r.status === "available").map(r => <option key={r.id} value={r.id}>Room {r.room_no} — {r.type_name} ({r.price} ETB/night)</option>)}
                </select>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                <div><label className="form-label">Check-in *</label><input type="date" required className="input-field" min={today} value={resForm.check_in} onChange={e => setResForm({ ...resForm, check_in: e.target.value })} /></div>
                <div><label className="form-label">Check-out *</label><input type="date" required className="input-field" min={resForm.check_in || today} value={resForm.check_out} onChange={e => setResForm({ ...resForm, check_out: e.target.value })} /></div>
              </div>
              <div><label className="form-label">Guests</label><input type="number" min="1" className="input-field" value={resForm.adults} onChange={e => setResForm({ ...resForm, adults: e.target.value })} /></div>
              <div><label className="form-label">Special Requests</label><textarea className="input-field" rows="2" value={resForm.notes} onChange={e => setResForm({ ...resForm, notes: e.target.value })} /></div>
              <div>
                <label className="form-label">Payment Method</label>
                <select className="input-field" value={resForm.payment} onChange={e => setResForm({ ...resForm, payment: e.target.value })}>
                  <option value="chapa">Chapa</option>
                  <option value="telebirr">Telebirr</option>
                  <option value="cash">Pay at Hotel</option>
                </select>
              </div>
              <button type="submit" disabled={submitting} style={{ padding: "14px", borderRadius: "10px", background: "linear-gradient(135deg,var(--primary),var(--secondary))", color: "#0B0F19", fontWeight: "700", border: "none", cursor: "pointer", fontSize: "0.95rem", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                <CreditCard size={18} />{submitting ? "Booking…" : "Confirm Booking"}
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

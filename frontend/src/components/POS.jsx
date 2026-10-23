import { useEffect, useState } from 'react';
import {
  Search, ShoppingCart, Plus, Minus, CreditCard, Banknote,
  Coffee, Utensils, Pizza, Wine, CheckCircle, Printer, X
} from 'lucide-react';
import { API_BASE } from '../api';

const CATEGORY_ICONS = {
  'Breakfast':   <Utensils size={18} />,
  'Main Meals':  <Utensils size={18} />,
  'Coffee':      <Coffee   size={18} />,
  'Drinks':      <Wine     size={18} />,
  'Desserts':    <Pizza    size={18} />,
};

/* ── Thermal Receipt Component (rendered off-screen for print) ── */
const ThermalReceipt = ({ order, cart, subtotal, orderType, onClose }) => {
  const printReceipt = () => {
    const receiptEl = document.getElementById('receipt-printable');
    const printWindow = window.open('', '_blank', 'width=320,height=600');
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Receipt #${order.id}</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body {
            font-family: 'Courier New', Courier, monospace;
            font-size: 12px;
            width: 80mm;
            padding: 4mm;
            color: #000;
            background: #fff;
          }
          .center { text-align: center; }
          .bold   { font-weight: bold; }
          .line   { border-top: 1px dashed #000; margin: 6px 0; }
          .row    { display: flex; justify-content: space-between; margin: 2px 0; }
          .total-row { display: flex; justify-content: space-between; font-size: 14px; font-weight: bold; margin: 4px 0; }
          .title  { font-size: 16px; font-weight: bold; text-align: center; margin: 6px 0; }
          .small  { font-size: 10px; color: #333; }
          .barcode { text-align: center; font-size: 20px; letter-spacing: 4px; margin: 8px 0; }
        </style>
      </head>
      <body>
        <div class="center bold" style="font-size:15px; letter-spacing:1px;">★ HOSPITALITYHUB ★</div>
        <div class="center small">Hotel · Restaurant · Café</div>
        <div class="center small">Main Branch — Addis Ababa</div>
        <div class="center small">Tel: +251 900 000 000</div>
        <div class="line"></div>
        <div class="center bold">RECEIPT</div>
        <div class="row"><span class="small">Order #:</span><span class="bold">${order.id}</span></div>
        <div class="row"><span class="small">Date:</span><span>${new Date().toLocaleDateString('en-GB', {day:'2-digit',month:'short',year:'numeric'})}</span></div>
        <div class="row"><span class="small">Time:</span><span>${new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</span></div>
        <div class="row"><span class="small">Type:</span><span style="text-transform:capitalize">${orderType.replace('_', ' ')}</span></div>
        <div class="line"></div>
        <div class="bold" style="margin-bottom:4px;">ITEMS</div>
        ${cart.map(item => `
          <div class="row">
            <span>${item.quantity}x ${item.name}</span>
            <span>${(item.price * item.quantity).toFixed(2)}</span>
          </div>
          <div class="small" style="padding-left:12px;">@ ${item.price.toFixed(2)} each</div>
        `).join('')}
        <div class="line"></div>
        <div class="total-row">
          <span>TOTAL:</span>
          <span>${subtotal.toFixed(2)} ETB</span>
        </div>
        <div class="line"></div>
        <div class="center small" style="margin:6px 0;">Payment: ${order.gateway === 'cash' ? 'Cash' : order.gateway === 'card' ? 'Card' : 'Pending (Pay Later)'}</div>
        <div class="barcode">|||||||||||||||</div>
        <div class="center small">${order.id}-${Date.now().toString(36).toUpperCase()}</div>
        <div class="line"></div>
        <div class="center bold" style="margin:8px 0;">Thank You!</div>
        <div class="center small">Please come again</div>
        <div class="center small" style="margin-top:4px;">★★★★★</div>
        <br/><br/>
      </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 300);
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1000,
      background: 'rgba(0,0,0,0.75)',
      backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 24,
    }}>
      <div className="animate-slide-up" style={{
        background: 'var(--surface)',
        border: '1px solid var(--gold-border)',
        borderRadius: 16,
        padding: '28px 24px',
        width: '100%', maxWidth: 360,
        boxShadow: '0 20px 60px rgba(0,0,0,0.6)',
        position: 'relative',
      }}>
        {/* Close */}
        <button
          onClick={onClose}
          className="btn btn-ghost"
          style={{ position: 'absolute', top: 12, right: 12, padding: 6 }}
          aria-label="Close receipt"
        >
          <X size={18} />
        </button>

        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <div style={{
            width: 52, height: 52, borderRadius: 14,
            background: 'var(--gold-muted)', border: '1px solid var(--gold-border)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 12px',
          }}>
            <Printer size={24} color="var(--gold)" />
          </div>
          <h3 style={{ fontFamily: "'Playfair Display SC', serif", fontSize: '1.1rem', marginBottom: 4 }}>
            Print Receipt
          </h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Order #{order.id}</p>
        </div>

        {/* Receipt preview */}
        <div style={{
          background: '#fff', color: '#000',
          borderRadius: 8, padding: '16px 14px',
          fontFamily: "'Courier New', monospace",
          fontSize: '11px',
          lineHeight: 1.6,
          maxHeight: 360, overflowY: 'auto',
          marginBottom: 20,
          border: '1px solid #e0e0e0',
        }}>
          <div style={{ textAlign: 'center', fontWeight: 700, fontSize: 13, letterSpacing: 1, marginBottom: 2 }}>★ HOSPITALITYHUB ★</div>
          <div style={{ textAlign: 'center', fontSize: 10, color: '#555' }}>Hotel · Restaurant · Café</div>
          <div style={{ textAlign: 'center', fontSize: 10, color: '#555', marginBottom: 8 }}>Main Branch — Addis Ababa</div>
          <div style={{ borderTop: '1px dashed #000', margin: '6px 0' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Order #:</span><strong>{order.id}</strong></div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Date:</span><span>{new Date().toLocaleDateString('en-GB', {day:'2-digit',month:'short',year:'numeric'})}</span></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <span>Type:</span><span style={{ textTransform: 'capitalize' }}>{orderType.replace('_', ' ')}</span>
          </div>
          <div style={{ borderTop: '1px dashed #000', margin: '6px 0' }} />
          <div style={{ fontWeight: 700, marginBottom: 4 }}>ITEMS</div>
          {cart.map((item) => (
            <div key={item.menu_item_id}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>{item.quantity}x {item.name}</span>
                <span>{(item.price * item.quantity).toFixed(2)}</span>
              </div>
              <div style={{ paddingLeft: 12, fontSize: 10, color: '#666' }}>@ {item.price.toFixed(2)} each</div>
            </div>
          ))}
          <div style={{ borderTop: '1px dashed #000', margin: '6px 0' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 13 }}>
            <span>TOTAL:</span>
            <span>{subtotal.toFixed(2)} ETB</span>
          </div>
          <div style={{ borderTop: '1px dashed #000', margin: '6px 0' }} />
          <div style={{ textAlign: 'center', fontSize: 16, letterSpacing: 4, margin: '6px 0' }}>|||||||||||||||</div>
          <div style={{ textAlign: 'center', fontWeight: 700, marginTop: 8 }}>Thank You!</div>
          <div style={{ textAlign: 'center', fontSize: 10, color: '#555' }}>Please come again</div>
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-secondary" onClick={onClose} style={{ flex: 1, height: 44 }}>
            Cancel
          </button>
          <button className="btn btn-gold" onClick={printReceipt} style={{ flex: 2, height: 44, fontSize: '0.9rem' }}>
            <Printer size={16} /> Print Receipt
          </button>
        </div>
      </div>
    </div>
  );
};

/* ── Main POS Component ── */
const POS = () => {
  const [categories, setCategories]     = useState([]);
  const [items, setItems]               = useState([]);
  const [activeCategory, setActiveCategory] = useState(null);
  const [cart, setCart]                 = useState([]);
  const [orderType, setOrderType]       = useState('dine_in');
  const [search, setSearch]             = useState('');
  const [busy, setBusy]                 = useState(false);
  const [message, setMessage]           = useState('');
  const [lastOrder, setLastOrder]       = useState(null);  // for print receipt
  const [showReceipt, setShowReceipt]   = useState(false);
  const [lastCart, setLastCart]         = useState([]);
  const [lastSubtotal, setLastSubtotal] = useState(0);
  const [lastOrderType, setLastOrderType] = useState('dine_in');

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API_BASE}?action=menu&branch_id=1`, { credentials: 'same-origin' });
        const data = await res.json();
        // Hidden categories/items must not be sellable from the POS either.
        const cats = (data.categories || [])
          .filter((c) => Number(c.is_active) !== 0)
          .map((c) => ({ ...c, items: (c.items || []).filter((i) => Number(i.is_active) !== 0) }))
          .filter((c) => c.items.length > 0);
        setCategories(cats);
        const all = cats.flatMap((c) => c.items.map((i) => ({ ...i, categoryId: c.id })));
        setItems(all);
        if (cats.length) setActiveCategory(cats[0].id);
      } catch { /* ignore */ }
    })();
  }, []);

  const filteredItems = items.filter((i) =>
    (activeCategory ? i.categoryId === activeCategory : true) &&
    (search === '' || i.name.toLowerCase().includes(search.toLowerCase()))
  );

  const addToCart = (item) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.menu_item_id === item.id);
      if (existing) return prev.map((i) => i.menu_item_id === item.id ? { ...i, quantity: i.quantity + 1 } : i);
      return [...prev, { menu_item_id: item.id, name: item.name, price: Number(item.price), quantity: 1 }];
    });
  };

  const updateQty = (id, delta) => {
    setCart((prev) => prev.map((i) => {
      if (i.menu_item_id === id) {
        const newQty = i.quantity + delta;
        return newQty > 0 ? { ...i, quantity: newQty } : i;
      }
      return i;
    }).filter((i) => i.quantity > 0));
  };

  const subtotal = cart.reduce((s, i) => s + (i.price * i.quantity), 0);

  const submitOrder = async (gateway) => {
    if (cart.length === 0) { setMessage('Cart is empty'); return; }
    setBusy(true);
    setMessage('');
    try {
      const orderRes = await fetch(`${API_BASE}?action=orders`, {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          branch_id: 1,
          order_type: orderType,
          items: cart.map((i) => ({ menu_item_id: i.menu_item_id, quantity: i.quantity })),
        }),
      });
      const orderData = await orderRes.json();
      if (!orderRes.ok) throw new Error(orderData.error || 'Failed to create order');
      const orderId = orderData.order_id;

      if (gateway === 'cash' || gateway === 'card') {
        await fetch(`${API_BASE}?action=payment`, {
          method: 'POST', credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ order_id: orderId, gateway: gateway, amount: subtotal }),
        });
      }

      // Save for receipt
      setLastOrder({ id: orderId, gateway });
      setLastCart([...cart]);
      setLastSubtotal(subtotal);
      setLastOrderType(orderType);

      setMessage(`Order #${orderId} placed successfully!`);
      setCart([]);
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  };

  const totalItems = cart.reduce((n, i) => n + i.quantity, 0);

  return (
    <>
      {/* Print Receipt Modal */}
      {showReceipt && lastOrder && (
        <ThermalReceipt
          order={lastOrder}
          cart={lastCart}
          subtotal={lastSubtotal}
          orderType={lastOrderType}
          onClose={() => setShowReceipt(false)}
        />
      )}

      <div style={{ height: '100%', display: 'flex', gap: 20 }}>

        {/* ── Left: Menu ── */}
        <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}>

          {/* Controls */}
          <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: 320 }}>
              <Search size={16} style={{
                position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
                color: 'var(--text-muted)', pointerEvents: 'none',
              }} />
              <input
                type="text"
                className="input-field"
                placeholder="Search menu..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ paddingLeft: 36, height: 42 }}
              />
            </div>
            <select
              className="input-field"
              value={orderType}
              onChange={(e) => setOrderType(e.target.value)}
              style={{ width: 200, height: 42, fontWeight: 600 }}
            >
              <option value="dine_in">Dine in</option>
              <option value="takeaway">Takeaway</option>
              <option value="delivery">Delivery</option>
              <option value="room_service">Room service</option>
            </select>
          </div>

          {/* Category Tabs */}
          <div style={{ display: 'flex', gap: 8, marginBottom: 16, overflowX: 'auto', paddingBottom: 4 }}>
            {categories.map((cat) => {
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 7,
                    padding: '8px 18px', height: 40,
                    borderRadius: 8, whiteSpace: 'nowrap',
                    border: `1px solid ${isActive ? 'var(--gold-border)' : 'var(--surface-border)'}`,
                    background: isActive
                      ? 'linear-gradient(135deg, #D4AF37, #C09B20)'
                      : 'var(--surface-2)',
                    color: isActive ? '#0B0F19' : 'var(--text-secondary)',
                    fontWeight: isActive ? 700 : 500,
                    cursor: 'pointer',
                    transition: 'all 0.18s ease',
                    fontSize: '0.825rem',
                    boxShadow: isActive ? '0 2px 12px rgba(212,175,55,0.3)' : 'none',
                  }}
                >
                  {CATEGORY_ICONS[cat.name] || <Utensils size={16} />}
                  {cat.name}
                </button>
              );
            })}
          </div>

          {/* Menu Items Grid */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
            gap: 14,
            overflowY: 'auto', paddingRight: 4, paddingBottom: 20,
            alignContent: 'start',
          }}>
            {filteredItems.map((item) => (
              <div
                key={item.id}
                onClick={() => addToCart(item)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); addToCart(item); } }}
                style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--surface-border)',
                  borderRadius: 10,
                  cursor: 'pointer',
                  overflow: 'hidden',
                  display: 'flex', flexDirection: 'column',
                  transition: 'all 0.18s ease',
                  padding: 0,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = 'var(--gold-border)';
                  e.currentTarget.style.transform = 'translateY(-2px)';
                  e.currentTarget.style.boxShadow = '0 4px 16px rgba(212,175,55,0.15)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'var(--surface-border)';
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              >
                {/* Image area */}
                <div style={{
                  height: 120,
                  background: item.image
                    ? `url(${item.image}) center/cover`
                    : 'linear-gradient(135deg, var(--surface-2) 0%, var(--surface-hover) 100%)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  position: 'relative',
                }}>
                  {!item.image && <Utensils size={28} color="var(--surface-border)" />}
                  {/* Cart indicator */}
                  {cart.find((c) => c.menu_item_id === item.id) && (
                    <div style={{
                      position: 'absolute', top: 8, right: 8,
                      background: 'linear-gradient(135deg, #D4AF37, #C09B20)',
                      color: '#0B0F19', borderRadius: 999,
                      width: 22, height: 22,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '0.7rem', fontWeight: 700,
                      boxShadow: '0 2px 8px rgba(212,175,55,0.5)',
                    }}>
                      {cart.find((c) => c.menu_item_id === item.id)?.quantity}
                    </div>
                  )}
                </div>
                {/* Info */}
                <div style={{ padding: '10px 12px', flexGrow: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ fontWeight: 600, fontSize: '0.85rem', lineHeight: 1.3, color: 'var(--text-primary)' }}>
                    {item.name}
                  </div>
                  <div style={{
                    color: 'var(--gold)', fontWeight: 700, fontSize: '0.95rem',
                    marginTop: 'auto',
                  }}>
                    {Number(item.price).toFixed(2)} <span style={{ fontSize: '0.7rem', fontWeight: 500, color: 'var(--text-muted)' }}>ETB</span>
                  </div>
                </div>
              </div>
            ))}

            {filteredItems.length === 0 && (
              <div style={{
                gridColumn: '1/-1', textAlign: 'center',
                padding: 48, color: 'var(--text-muted)',
              }}>
                <Utensils size={32} style={{ opacity: 0.3, marginBottom: 12 }} />
                <p>No items found</p>
              </div>
            )}
          </div>
        </div>

        {/* ── Right: Cart ── */}
        <div style={{
          width: 380, flexShrink: 0,
          background: 'var(--surface)',
          border: '1px solid var(--surface-border)',
          borderRadius: 12,
          display: 'flex', flexDirection: 'column',
          overflow: 'hidden', height: '100%',
          boxShadow: 'var(--shadow-md)',
        }}>
          {/* Cart Header */}
          <div style={{
            padding: '14px 18px',
            borderBottom: '1px solid var(--surface-border)',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            background: 'var(--surface-2)',
          }}>
            <h2 style={{
              fontSize: '1rem', fontWeight: 700, margin: 0,
              display: 'flex', alignItems: 'center', gap: 8,
              fontFamily: "'Playfair Display SC', serif",
            }}>
              <ShoppingCart size={18} color="var(--gold)" /> Current Order
            </h2>
            <span className="badge badge-gold">{totalItems} items</span>
          </div>

          {/* Success message */}
          {message && (
            <div style={{
              padding: '10px 18px',
              background: message.includes('empty') || message.includes('Failed') || message.includes('error')
                ? 'var(--danger-bg)' : 'var(--success-bg)',
              borderBottom: '1px solid var(--surface-border)',
              color: message.includes('empty') || message.includes('Failed') || message.includes('error')
                ? 'var(--danger)' : 'var(--success)',
              display: 'flex', alignItems: 'center', gap: 8,
              fontSize: '0.825rem', fontWeight: 600,
            }}>
              <CheckCircle size={15} /> {message}
            </div>
          )}

          {/* Cart Items */}
          <div style={{ flexGrow: 1, overflowY: 'auto', padding: 14 }}>
            {cart.length === 0 ? (
              <div style={{
                height: '100%', display: 'flex', flexDirection: 'column',
                alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)',
                gap: 12,
              }}>
                <ShoppingCart size={44} style={{ opacity: 0.2 }} />
                <p style={{ fontSize: '0.875rem' }}>Your order is empty</p>
                <p style={{ fontSize: '0.75rem' }}>Click menu items to add</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {cart.map((item) => (
                  <div key={item.menu_item_id} style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    background: 'var(--surface-2)',
                    border: '1px solid var(--surface-border)',
                    padding: '10px 12px', borderRadius: 8,
                    gap: 8,
                  }}>
                    <div style={{ flexGrow: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.85rem', marginBottom: 2, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {item.name}
                      </div>
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                        {item.price.toFixed(2)} ETB each
                      </div>
                    </div>
                    {/* Qty controls */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                      <button
                        onClick={(e) => { e.stopPropagation(); updateQty(item.menu_item_id, -1); }}
                        aria-label="Decrease quantity"
                        style={{
                          width: 28, height: 28, borderRadius: 6,
                          border: '1px solid var(--surface-border)',
                          background: 'var(--surface-hover)',
                          color: 'var(--text-secondary)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          cursor: 'pointer', transition: 'all 0.15s',
                        }}
                      >
                        <Minus size={13} />
                      </button>
                      <span style={{ fontWeight: 700, width: 18, textAlign: 'center', fontSize: '0.9rem' }}>
                        {item.quantity}
                      </span>
                      <button
                        onClick={(e) => { e.stopPropagation(); updateQty(item.menu_item_id, 1); }}
                        aria-label="Increase quantity"
                        style={{
                          width: 28, height: 28, borderRadius: 6,
                          background: 'linear-gradient(135deg, #D4AF37, #C09B20)',
                          border: 'none',
                          color: '#0B0F19',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          cursor: 'pointer', transition: 'all 0.15s',
                        }}
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                    {/* Line total */}
                    <div style={{
                      fontWeight: 700, fontSize: '0.9rem', color: 'var(--gold)',
                      minWidth: 62, textAlign: 'right',
                    }}>
                      {(item.price * item.quantity).toFixed(2)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Cart Footer */}
          <div style={{
            padding: '16px 18px',
            borderTop: '1px solid var(--surface-border)',
            background: 'var(--surface-2)',
          }}>
            {/* Total */}
            <div style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
              marginBottom: 16,
              paddingBottom: 14,
              borderBottom: '1px solid var(--surface-border)',
            }}>
              <span style={{ fontFamily: "'Playfair Display SC', serif", fontSize: '1rem', color: 'var(--text-secondary)' }}>
                Total
              </span>
              <span style={{ fontFamily: "'Playfair Display SC', serif", fontSize: '1.6rem', fontWeight: 700, color: 'var(--gold)' }}>
                {subtotal.toFixed(2)} <span style={{ fontSize: '0.7rem', fontWeight: 400, color: 'var(--text-muted)' }}>ETB</span>
              </span>
            </div>

            {/* Action Buttons */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
              <button
                className="btn btn-gold"
                style={{ width: '100%', height: 50, fontSize: '0.9rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
                disabled={cart.length === 0 || busy}
                onClick={() => submitOrder('unpaid')}
              >
                <Utensils size={18} /> {busy && orderType === 'unpaid' ? 'Sending…' : 'Send to Kitchen (Pay Later)'}
              </button>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button
                  className="btn btn-secondary"
                  style={{ height: 44, fontSize: '0.85rem', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                  disabled={cart.length === 0 || busy}
                  onClick={() => submitOrder('cash')}
                >
                  <Banknote size={16} /> Pay Cash
                </button>
                <button
                  className="btn btn-secondary"
                  style={{ height: 44, fontSize: '0.85rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                  disabled={cart.length === 0 || busy}
                  onClick={() => submitOrder('card')}
                >
                  <CreditCard size={16} /> Pay Card
                </button>
              </div>
            </div>

            {/* Print Receipt Button */}
            <button
              className="btn btn-secondary"
              style={{
                width: '100%', height: 42, fontSize: '0.825rem',
                border: '1px solid var(--gold-border)',
                color: 'var(--gold)',
              }}
              disabled={!lastOrder}
              onClick={() => setShowReceipt(true)}
              title={!lastOrder ? 'Place an order first to print receipt' : 'Print last order receipt'}
            >
              <Printer size={16} />
              Print Receipt {lastOrder ? `(#${lastOrder.id})` : ''}
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

export default POS;

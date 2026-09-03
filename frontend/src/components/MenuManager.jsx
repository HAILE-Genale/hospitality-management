import { useState, useEffect } from "react";
import { Plus, X, Image as ImageIcon, ChevronDown, ChevronUp } from "lucide-react";
import { API_BASE } from "../api";

const MenuManager = ({ user }) => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState({ text: "", type: "success" });
  const [expandedCat, setExpandedCat] = useState(null);
  const [showCatModal, setShowCatModal] = useState(false);
  const [catForm, setCatForm] = useState({ name: "", sort_order: 0 });
  const [catLoading, setCatLoading] = useState(false);
  const [showItemModal, setShowItemModal] = useState(false);
  const [itemForm, setItemForm] = useState({ category_id: "", name: "", description: "", price: "", image: "" });
  const [itemLoading, setItemLoading] = useState(false);

  const notify = (text, type = "success") => {
    setMsg({ text, type });
    setTimeout(() => setMsg({ text: "", type: "success" }), 3000);
  };

  const loadMenu = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}?action=menu&branch_id=1`, { credentials: "same-origin" });
      const data = await res.json();
      setCategories(data.categories || []);
      if (data.categories?.length && expandedCat === null) setExpandedCat(data.categories[0].id);
    } catch (e) { notify(e.message, "error"); }
    setLoading(false);
  };

  useEffect(() => { loadMenu(); }, []);

  const handleAddCategory = async (e) => {
    e.preventDefault(); setCatLoading(true);
    try {
      const res = await fetch(`${API_BASE}?action=menu_add_category`, {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...catForm, branch_id: 1 })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      notify("Category added!"); setShowCatModal(false); setCatForm({ name: "", sort_order: 0 }); loadMenu();
    } catch (e) { notify(e.message, "error"); }
    setCatLoading(false);
  };

  const handleAddItem = async (e) => {
    e.preventDefault(); setItemLoading(true);
    try {
      const res = await fetch(`${API_BASE}?action=menu_add_item`, {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...itemForm, branch_id: 1, price: Number(itemForm.price), category_id: Number(itemForm.category_id) })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      notify("Item added!"); setShowItemModal(false); setItemForm({ category_id: "", name: "", description: "", price: "", image: "" }); loadMenu();
    } catch (e) { notify(e.message, "error"); }
    setItemLoading(false);
  };

  const fmt = (n) => Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

  return (
    <div className="animate-fade-in delay-100" style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      <div className="flex-between" style={{ flexWrap: "wrap", gap: "16px" }}>
        <div>
          <h2 style={{ fontSize: "1.75rem", fontWeight: "700", margin: 0, letterSpacing: "-0.025em" }}>Menu Management</h2>
          <p className="text-muted text-sm">Manage categories and items for your menu.</p>
        </div>
        <div style={{ display: "flex", gap: "10px" }}>
          <button className="btn btn-secondary" onClick={() => { setShowCatModal(true); }}>
            <Plus size={15} /> Add Category
          </button>
          <button className="btn btn-primary" onClick={() => { setShowItemModal(true); }}>
            <Plus size={15} /> Add Item
          </button>
        </div>
      </div>

      {msg.text && (
        <div style={{
          padding: "12px 16px", borderRadius: "10px", fontSize: "0.875rem", fontWeight: "500",
          background: msg.type === "error" ? "rgba(239,68,68,0.12)" : "rgba(34,197,94,0.12)",
          border: `1px solid ${msg.type === "error" ? "var(--danger)" : "var(--success)"}`,
          color: msg.type === "error" ? "var(--danger)" : "var(--success)",
        }}>{msg.text}</div>
      )}

      {loading ? (
        <div className="text-muted text-sm" style={{ padding: "40px", textAlign: "center" }}>Loading menu...</div>
      ) : categories.length === 0 ? (
        <div className="glass-card" style={{ padding: "60px", textAlign: "center" }}>
          <p className="text-muted">No categories yet. Add your first one!</p>
          <button className="btn btn-primary" style={{ marginTop: "16px" }} onClick={() => setShowCatModal(true)}><Plus size={15} /> Add Category</button>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {categories.map((cat) => (
            <div key={cat.id} className="glass-card" style={{ overflow: "hidden" }}>
              <div onClick={() => setExpandedCat(expandedCat === cat.id ? null : cat.id)} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 20px", cursor: "pointer", background: expandedCat === cat.id ? "rgba(212,175,55,0.06)" : "transparent", borderBottom: expandedCat === cat.id ? "1px solid var(--surface-border)" : "none" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ width: "36px", height: "36px", borderRadius: "8px", background: "linear-gradient(135deg, var(--primary), var(--secondary))", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "700", fontSize: "0.9rem", color: "#0B0F19" }}>{cat.name.charAt(0).toUpperCase()}</div>
                  <div>
                    <div style={{ fontWeight: "600", fontSize: "1rem" }}>{cat.name}</div>
                    <div className="text-muted text-xs">{cat.items?.length || 0} items</div>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <button className="btn btn-ghost text-xs" style={{ padding: "4px 10px" }} onClick={(e) => { e.stopPropagation(); setItemForm({ ...itemForm, category_id: cat.id }); setShowItemModal(true); }}><Plus size={13} /> Add Item</button>
                  {expandedCat === cat.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </div>
              </div>
              {expandedCat === cat.id && (
                <div style={{ padding: "16px 20px" }}>
                  {(!cat.items || cat.items.length === 0) ? (
                    <div className="text-muted text-sm" style={{ padding: "20px 0", textAlign: "center" }}>No items yet.</div>
                  ) : (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: "12px" }}>
                      {cat.items.map((item) => (
                        <div key={item.id} className="card" style={{ padding: "14px", display: "flex", gap: "12px", alignItems: "flex-start" }}>
                          {item.image ? (
                            <img src={item.image} alt={item.name} style={{ width: "64px", height: "64px", objectFit: "cover", borderRadius: "8px", flexShrink: 0 }} onError={(e) => { e.target.style.display = "none"; }} />
                          ) : (
                            <div style={{ width: "64px", height: "64px", flexShrink: 0, background: "var(--surface-border)", borderRadius: "8px", display: "flex", alignItems: "center", justifyContent: "center" }}><ImageIcon size={22} className="text-muted" /></div>
                          )}
                          <div style={{ flexGrow: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: "600", fontSize: "0.9rem" }}>{item.name}</div>
                            {item.description && <div className="text-muted text-xs" style={{ marginTop: "2px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.description}</div>}
                            <div style={{ color: "var(--primary)", fontWeight: "700", marginTop: "6px", fontSize: "0.95rem" }}>{fmt(item.price)} <span className="text-muted text-xs">ETB</span></div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showCatModal && (
        <div style={{ position: "fixed", inset: 0, backgroundColor: "rgba(15,23,42,0.7)", backdropFilter: "blur(6px)", overflowY: "auto", zIndex: 300 }}>
          <div style={{ minHeight: "100%", display: "flex", alignItems: "center", justifyContent: "center", padding: "24px" }}>
            <div className="card" style={{ width: "100%", maxWidth: "440px", padding: 0 }}>
              <div className="flex-between" style={{ padding: "16px 24px", borderBottom: "1px solid var(--surface-border)" }}>
                <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: "700" }}>Add Category</h3>
                <button className="btn btn-ghost" style={{ padding: "4px" }} onClick={() => setShowCatModal(false)}><X size={18} /></button>
              </div>
              <form onSubmit={handleAddCategory} style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "16px" }}>
                <div>
                  <label className="form-label">Category Name *</label>
                  <input required className="input-field" placeholder="e.g. Starters, Main Course..." value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} />
                </div>
                <div>
                  <label className="form-label">Sort Order</label>
                  <input type="number" className="input-field" value={catForm.sort_order} onChange={(e) => setCatForm({ ...catForm, sort_order: Number(e.target.value) })} />
                </div>
                <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
                  <button type="button" className="btn btn-ghost" onClick={() => setShowCatModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={catLoading}>{catLoading ? "Saving..." : "Save Category"}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {showItemModal && (
        <div style={{ position: "fixed", inset: 0, backgroundColor: "rgba(15,23,42,0.7)", backdropFilter: "blur(6px)", overflowY: "auto", zIndex: 300 }}>
          <div style={{ minHeight: "100%", display: "flex", alignItems: "center", justifyContent: "center", padding: "24px" }}>
            <div className="card" style={{ width: "100%", maxWidth: "520px", padding: 0 }}>
              <div className="flex-between" style={{ padding: "16px 24px", borderBottom: "1px solid var(--surface-border)" }}>
                <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: "700" }}>Add Menu Item</h3>
                <button className="btn btn-ghost" style={{ padding: "4px" }} onClick={() => setShowItemModal(false)}><X size={18} /></button>
              </div>
              <form onSubmit={handleAddItem} style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "16px" }}>
              <div>
                <label className="form-label">Category *</label>
                <select required className="input-field" value={itemForm.category_id} onChange={(e) => setItemForm({ ...itemForm, category_id: e.target.value })}>
                  <option value="">Select category...</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="form-label">Item Name *</label>
                <input required className="input-field" placeholder="e.g. Tibs Special" value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} />
              </div>
              <div>
                <label className="form-label">Description</label>
                <textarea className="input-field" rows="2" style={{ resize: "vertical" }} placeholder="Short description..." value={itemForm.description} onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                <div>
                  <label className="form-label">Price (ETB) *</label>
                  <input type="number" step="0.01" min="0" required className="input-field" placeholder="0.00" value={itemForm.price} onChange={(e) => setItemForm({ ...itemForm, price: e.target.value })} />
                </div>
                <div>
                  <label className="form-label">Image URL</label>
                  <input type="url" className="input-field" placeholder="https://..." value={itemForm.image} onChange={(e) => setItemForm({ ...itemForm, image: e.target.value })} />
                </div>
              </div>
              {itemForm.image && <img src={itemForm.image} alt="preview" style={{ height: "100px", width: "100%", objectFit: "cover", borderRadius: "8px" }} onError={(e) => { e.target.style.display = "none"; }} />}
              <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
                <button type="button" className="btn btn-ghost" onClick={() => setShowItemModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={itemLoading}>{itemLoading ? "Saving..." : "Save Item"}</button>
              </div>
            </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MenuManager;

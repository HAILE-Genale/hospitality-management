import { useState, useEffect } from "react";
import { Plus, X, Image as ImageIcon, ChevronDown, ChevronUp, Edit2, Trash2, Eye, EyeOff, Upload } from "lucide-react";
import { API_BASE } from "../api";

const MenuManager = ({ user }) => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState({ text: "", type: "success" });
  const [expandedCat, setExpandedCat] = useState(null);
  const [showCatModal, setShowCatModal] = useState(false);
  const [catForm, setCatForm] = useState({ id: null, name: "", sort_order: 0 });
  const [catLoading, setCatLoading] = useState(false);
  const [showItemModal, setShowItemModal] = useState(false);
  const [itemForm, setItemForm] = useState({ id: null, category_id: "", name: "", description: "", price: "", image: "" });
  const [itemLoading, setItemLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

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

  const handleSaveCategory = async (e) => {
    e.preventDefault(); setCatLoading(true);
    try {
      const action = catForm.id ? "menu_update_category" : "menu_add_category";
      const res = await fetch(`${API_BASE}?action=${action}`, {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...catForm, branch_id: 1 })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      notify(catForm.id ? "Category updated!" : "Category added!");
      setShowCatModal(false);
      setCatForm({ id: null, name: "", sort_order: 0 });
      loadMenu();
    } catch (e) { notify(e.message, "error"); }
    setCatLoading(false);
  };

  const handleDeleteCategory = async (catId) => {
    if (!confirm("Permanently delete this category and its items? This cannot be undone. Categories with sales history can only be hidden.")) return;
    try {
      const res = await fetch(`${API_BASE}?action=menu_delete_category`, {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: catId })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      notify("Category deleted!");
      loadMenu();
    } catch (e) { notify(e.message, "error"); }
  };

  const handleToggleCategory = async (catId) => {
    try {
      const res = await fetch(`${API_BASE}?action=menu_toggle_category`, {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: catId })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      notify("Category visibility updated!");
      loadMenu();
    } catch (e) { notify(e.message, "error"); }
  };

  const handleSaveItem = async (e) => {
    e.preventDefault(); setItemLoading(true);
    try {
      const action = itemForm.id ? "menu_update_item" : "menu_add_item";
      const payload = { ...itemForm, branch_id: 1 };
      if (payload.price !== "") payload.price = Number(payload.price);
      if (payload.category_id) payload.category_id = Number(payload.category_id);
      const res = await fetch(`${API_BASE}?action=${action}`, {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      notify(itemForm.id ? "Item updated!" : "Item added!");
      setShowItemModal(false);
      setItemForm({ id: null, category_id: "", name: "", description: "", price: "", image: "" });
      loadMenu();
    } catch (e) { notify(e.message, "error"); }
    setItemLoading(false);
  };

  const handleDeleteItem = async (itemId) => {
    if (!confirm("Permanently delete this menu item? This cannot be undone. Items with sales history can only be hidden.")) return;
    try {
      const res = await fetch(`${API_BASE}?action=menu_hard_delete_item`, {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: itemId })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      notify("Item permanently deleted!");
      loadMenu();
    } catch (e) { notify(e.message, "error"); }
  };

  const handleToggleItem = async (itemId) => {
    try {
      const res = await fetch(`${API_BASE}?action=menu_toggle_item`, {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: itemId })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      notify("Item visibility updated!");
      loadMenu();
    } catch (e) { notify(e.message, "error"); }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("image", file);
      const res = await fetch(`${API_BASE}?action=upload_image`, {
        method: "POST",
        credentials: "same-origin",
        body: formData
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setItemForm({ ...itemForm, image: data.url });
      notify("Image uploaded!");
    } catch (err) {
      notify(err.message, "error");
    }
    setUploading(false);
    e.target.value = "";
  };

  const fmt = (n) => Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

  return (
    <div className="animate-fade-in delay-100" style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      <div className="flex-between" style={{ flexWrap: "wrap", gap: "16px" }}>
        <div>
          <h2 style={{ fontSize: "1.75rem", fontWeight: "700", margin: 0, letterSpacing: "-0.025em" }}>Menu Management</h2>
          <p className="text-muted text-sm">Edit, hide or permanently delete categories and items.</p>
          <p className="text-muted text-xs" style={{ marginTop: "4px" }}>
            Hide removes an item from the customer menu but keeps it here. Delete is permanent and is blocked when the item has sales history.
          </p>
        </div>
        <div style={{ display: "flex", gap: "10px" }}>
          <button className="btn btn-secondary" onClick={() => { setCatForm({ id: null, name: "", sort_order: 0 }); setShowCatModal(true); }}>
            <Plus size={15} /> Add Category
          </button>
          <button className="btn btn-primary" onClick={() => { setItemForm({ id: null, category_id: categories[0]?.id || "", name: "", description: "", price: "", image: "" }); setShowItemModal(true); }}>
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
          <button className="btn btn-primary" style={{ marginTop: "16px" }} onClick={() => { setCatForm({ id: null, name: "", sort_order: 0 }); setShowCatModal(true); }}><Plus size={15} /> Add Category</button>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {categories.map((cat) => (
            <div key={cat.id} className="glass-card" style={{ overflow: "hidden" }}>
              <div onClick={() => setExpandedCat(expandedCat === cat.id ? null : cat.id)} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 20px", cursor: "pointer", background: expandedCat === cat.id ? "rgba(212,175,55,0.06)" : "transparent", borderBottom: expandedCat === cat.id ? "1px solid var(--surface-border)" : "none", opacity: Number(cat.is_active) === 0 ? 0.6 : 1 }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ width: "36px", height: "36px", borderRadius: "8px", background: "linear-gradient(135deg, var(--primary), var(--secondary))", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "700", fontSize: "0.9rem", color: "#0B0F19" }}>{cat.name.charAt(0).toUpperCase()}</div>
                  <div>
                    <div style={{ fontWeight: "600", fontSize: "1rem", display: "flex", alignItems: "center", gap: "8px" }}>
                      {cat.name}
                      {Number(cat.is_active) === 0 && <span className="text-xs" style={{ color: "var(--warning)", fontWeight: "500" }}>Hidden</span>}
                    </div>
                    <div className="text-muted text-xs">{cat.items?.length || 0} items</div>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                  <button className="btn btn-ghost text-xs" style={{ padding: "4px 8px" }} title="Edit Category" onClick={(e) => { e.stopPropagation(); setCatForm({ id: cat.id, name: cat.name, sort_order: cat.sort_order || 0 }); setShowCatModal(true); }}><Edit2 size={13} /></button>
                  <button className="btn btn-ghost text-xs" style={{ padding: "4px 8px" }} title={Number(cat.is_active) !== 0 ? "Hide Category" : "Show Category"} onClick={(e) => { e.stopPropagation(); handleToggleCategory(cat.id); }}>{Number(cat.is_active) !== 0 ? <EyeOff size={13} /> : <Eye size={13} />}</button>
                  <button className="btn btn-ghost text-xs" style={{ padding: "4px 8px", color: "var(--danger)" }} title="Hard Delete Category (permanent)" onClick={(e) => { e.stopPropagation(); handleDeleteCategory(cat.id); }}><Trash2 size={13} /></button>
                  <button className="btn btn-ghost text-xs" style={{ padding: "4px 10px" }} onClick={(e) => { e.stopPropagation(); setItemForm({ id: null, category_id: cat.id, name: "", description: "", price: "", image: "" }); setShowItemModal(true); }}><Plus size={13} /> Add Item</button>
                  {expandedCat === cat.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </div>
              </div>
              {expandedCat === cat.id && (
                <div style={{ padding: "16px 20px" }}>
                  {(!cat.items || cat.items.length === 0) ? (
                    <div className="text-muted text-sm" style={{ padding: "20px 0", textAlign: "center" }}>No items yet.</div>
                  ) : (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "12px" }}>
                      {cat.items.map((item) => (
                        <div key={item.id} className="card" style={{ padding: "14px", display: "flex", gap: "12px", alignItems: "flex-start", opacity: Number(item.is_active) === 0 ? 0.6 : 1 }}>
                          {item.image ? (
                            <img src={item.image} alt={item.name} style={{ width: "64px", height: "64px", objectFit: "cover", borderRadius: "8px", flexShrink: 0 }} onError={(e) => { e.target.style.display = "none"; }} />
                          ) : (
                            <div style={{ width: "64px", height: "64px", flexShrink: 0, background: "var(--surface-border)", borderRadius: "8px", display: "flex", alignItems: "center", justifyContent: "center" }}><ImageIcon size={22} className="text-muted" /></div>
                          )}
                          <div style={{ flexGrow: 1, minWidth: 0 }}>
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px" }}>
                              <div style={{ fontWeight: "600", fontSize: "0.9rem", display: "flex", alignItems: "center", gap: "6px" }}>
                                {item.name}
                                {Number(item.is_active) === 0 && <span className="text-xs" style={{ color: "var(--warning)" }}>Hidden</span>}
                              </div>
                              <div style={{ display: "flex", gap: "4px" }}>
                                <button className="btn btn-ghost" style={{ padding: "2px 6px" }} title="Edit Item" onClick={() => { setItemForm({ id: item.id, category_id: cat.id, name: item.name, description: item.description || "", price: item.price, image: item.image || "" }); setShowItemModal(true); }}><Edit2 size={13} /></button>
                                <button className="btn btn-ghost" style={{ padding: "2px 6px" }} title={Number(item.is_active) !== 0 ? "Hide Item" : "Show Item"} onClick={() => handleToggleItem(item.id)}>{Number(item.is_active) !== 0 ? <EyeOff size={13} /> : <Eye size={13} />}</button>
                                <button className="btn btn-ghost" style={{ padding: "2px 6px", color: "var(--danger)" }} title="Hard Delete Item (permanent)" onClick={() => handleDeleteItem(item.id)}><Trash2 size={13} /></button>
                              </div>
                            </div>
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
                <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: "700" }}>{catForm.id ? "Edit Category" : "Add Category"}</h3>
                <button className="btn btn-ghost" style={{ padding: "4px" }} onClick={() => { setShowCatModal(false); setCatForm({ id: null, name: "", sort_order: 0 }); }}><X size={18} /></button>
              </div>
              <form onSubmit={handleSaveCategory} style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "16px" }}>
                <div>
                  <label className="form-label">Category Name *</label>
                  <input required className="input-field" placeholder="e.g. Starters, Main Course..." value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} />
                </div>
                <div>
                  <label className="form-label">Sort Order</label>
                  <input type="number" className="input-field" value={catForm.sort_order} onChange={(e) => setCatForm({ ...catForm, sort_order: Number(e.target.value) })} />
                </div>
                <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
                  <button type="button" className="btn btn-ghost" onClick={() => { setShowCatModal(false); setCatForm({ id: null, name: "", sort_order: 0 }); }}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={catLoading}>{catLoading ? "Saving..." : (catForm.id ? "Update Category" : "Save Category")}</button>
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
                <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: "700" }}>{itemForm.id ? "Edit Menu Item" : "Add Menu Item"}</h3>
                <button className="btn btn-ghost" style={{ padding: "4px" }} onClick={() => { setShowItemModal(false); setItemForm({ id: null, category_id: "", name: "", description: "", price: "", image: "" }); }}><X size={18} /></button>
              </div>
              <form onSubmit={handleSaveItem} style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "16px" }}>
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
                  <label className="form-label">Image</label>
                  <div style={{ display: "flex", gap: "6px" }}>
                    <input type="url" className="input-field" placeholder="https://..." value={itemForm.image} onChange={(e) => setItemForm({ ...itemForm, image: e.target.value })} style={{ flex: 1 }} />
                    <label className="btn btn-secondary" style={{ padding: "8px 10px", cursor: "pointer" }} title="Upload Image">
                      <Upload size={16} />
                      <input type="file" accept="image/*" style={{ display: "none" }} onChange={handleImageUpload} disabled={uploading} />
                    </label>
                  </div>
                  {uploading && <div className="text-muted text-xs" style={{ marginTop: "4px" }}>Uploading...</div>}
                </div>
              </div>
              {itemForm.image && <img src={itemForm.image} alt="preview" style={{ height: "100px", width: "100%", objectFit: "cover", borderRadius: "8px" }} onError={(e) => { e.target.style.display = "none"; }} />}
              <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
                <button type="button" className="btn btn-ghost" onClick={() => { setShowItemModal(false); setItemForm({ id: null, category_id: "", name: "", description: "", price: "", image: "" }); }}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={itemLoading || uploading}>{itemLoading ? "Saving..." : (itemForm.id ? "Update Item" : "Save Item")}</button>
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

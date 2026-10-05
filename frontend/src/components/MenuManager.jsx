import { useState, useEffect, useRef } from "react";
import { Plus, X, Image as ImageIcon, ChevronDown, ChevronUp, Upload, Pencil, Trash2, RotateCcw, EyeOff, Eye } from "lucide-react";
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
  const [itemForm, setItemForm] = useState({ category_id: "", name: "", description: "", price: "" });
  const [itemImage, setItemImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [itemLoading, setItemLoading] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [imageRemoved, setImageRemoved] = useState(false);
  const fileInputRef = useRef(null);

  const notify = (text, type = "success") => {
    setMsg({ text, type });
    setTimeout(() => setMsg({ text: "", type: "success" }), 3000);
  };

  const loadMenu = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}?action=menu_admin&branch_id=1`, { credentials: "same-origin" });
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
      const fd = new FormData();
      fd.append('branch_id', '1');
      fd.append('category_id', String(itemForm.category_id));
      fd.append('name', itemForm.name);
      fd.append('description', itemForm.description);
      fd.append('price', String(Number(itemForm.price)));
      if (itemImage) fd.append('image', itemImage);
      if (editingItem) {
        fd.append('id', String(editingItem.id));
        if (imageRemoved) fd.append('image', '');
      }

      const action = editingItem ? 'menu_update_item' : 'menu_add_item';
      const res = await fetch(`${API_BASE}?action=${action}`, {
        method: "POST", credentials: "same-origin",
        body: fd
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      notify(editingItem ? "Item updated!" : "Item added!");
      setShowItemModal(false);
      setEditingItem(null);
      resetItemForm();
      loadMenu();
    } catch (e) { notify(e.message, "error"); }
    setItemLoading(false);
  };

  const resetItemForm = () => {
    setItemForm({ category_id: "", name: "", description: "", price: "" });
    setItemImage(null);
    setImagePreview(null);
    setImageRemoved(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleEditItem = (item) => {
    setEditingItem(item);
    setItemForm({
      category_id: item.category_id || "",
      name: item.name || "",
      description: item.description || "",
      price: item.price ?? "",
    });
    setItemImage(null);
    setImagePreview(item.image || null);
    setImageRemoved(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setShowItemModal(true);
  };

  const handleToggleItem = async (item) => {
    try {
      const res = await fetch(`${API_BASE}?action=menu_toggle_item`, {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      notify(item.is_active ? "Item deactivated (hidden from menu)" : "Item restored to menu");
      loadMenu();
    } catch (e) { notify(e.message, "error"); }
  };

  const handleDeleteItem = async (item) => {
    if (!window.confirm(`Permanently delete "${item.name}"? This cannot be undone.`)) return;
    try {
      const res = await fetch(`${API_BASE}?action=menu_delete_item`, {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      notify("Item permanently deleted");
      loadMenu();
    } catch (e) { notify(e.message, "error"); }
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/avif'];
    if (!validTypes.includes(file.type)) {
      notify("Invalid image type. Allowed: JPG, PNG, GIF, WEBP, AVIF", "error");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      notify("Image must be under 5 MB", "error");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setItemImage(file);
    const reader = new FileReader();
    reader.onload = (ev) => setImagePreview(ev.target.result);
    reader.readAsDataURL(file);
  };

  const openItemModal = (catId) => {
    setEditingItem(null);
    resetItemForm();
    setItemForm({ category_id: catId || "", name: "", description: "", price: "" });
    setShowItemModal(true);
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
          <button className="btn btn-primary" onClick={() => openItemModal()}>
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
                  <button className="btn btn-ghost text-xs" style={{ padding: "4px 10px" }} onClick={(e) => { e.stopPropagation(); openItemModal(cat.id); }}><Plus size={13} /> Add Item</button>
                  {expandedCat === cat.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </div>
              </div>
              {expandedCat === cat.id && (
                <div style={{ padding: "16px 20px" }}>
                  {(!cat.items || cat.items.length === 0) ? (
                    <div className="text-muted text-sm" style={{ padding: "20px 0", textAlign: "center" }}>No items yet.</div>
                  ) : (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: "12px" }}>
                      {cat.items.map((item) => {
                        const inactive = !item.is_active;
                        return (
                        <div key={item.id} className="card" style={{ padding: "14px", display: "flex", gap: "12px", alignItems: "flex-start", opacity: inactive ? 0.55 : 1 }}>
                          {item.image ? (
                            <img src={item.image} alt={item.name} style={{ width: "64px", height: "64px", objectFit: "cover", borderRadius: "8px", flexShrink: 0 }} onError={(e) => { e.target.style.display = "none"; }} />
                          ) : (
                            <div style={{ width: "64px", height: "64px", flexShrink: 0, background: "var(--surface-border)", borderRadius: "8px", display: "flex", alignItems: "center", justifyContent: "center" }}><ImageIcon size={22} className="text-muted" /></div>
                          )}
                          <div style={{ flexGrow: 1, minWidth: 0 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                              <span style={{ fontWeight: "600", fontSize: "0.9rem", textDecoration: inactive ? "line-through" : "none" }}>{item.name}</span>
                              {inactive && <span className="badge badge-neutral" style={{ textTransform: "none" }}>Hidden</span>}
                            </div>
                            {item.description && <div className="text-muted text-xs" style={{ marginTop: "2px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.description}</div>}
                            <div style={{ color: "var(--primary)", fontWeight: "700", marginTop: "6px", fontSize: "0.95rem" }}>{fmt(item.price)} <span className="text-muted text-xs">ETB</span></div>
                            <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                              <button className="btn btn-ghost text-xs" title="Edit item" style={{ padding: "3px 8px" }} onClick={() => handleEditItem(item)}><Pencil size={12} /> Edit</button>
                              {inactive ? (
                                <button className="btn btn-ghost text-xs" title="Restore item" style={{ padding: "3px 8px", borderColor: "var(--success)", color: "var(--success)" }} onClick={() => handleToggleItem(item)}><RotateCcw size={12} /> Restore</button>
                              ) : (
                                <>
                                  <button className="btn btn-ghost text-xs" title="Hide item from menu" style={{ padding: "3px 8px", borderColor: "var(--warning, #f59e0b)", color: "var(--warning, #f59e0b)" }} onClick={() => handleToggleItem(item)}><EyeOff size={12} /> Hide</button>
                                  <button className="btn btn-ghost text-xs" title="Permanently delete item" style={{ padding: "3px 8px", borderColor: "var(--danger)", color: "var(--danger)" }} onClick={() => handleDeleteItem(item)}><Trash2 size={12} /> Delete</button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                        );
                      })}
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
                <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: "700" }}>{editingItem ? "Edit Menu Item" : "Add Menu Item"}</h3>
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
                  <label className="form-label">Image Upload</label>
                  <label htmlFor="item-image-input" style={{ display: "flex", alignItems: "center", gap: "8px", width: "100%", padding: "10px 12px", borderRadius: "10px", border: "1px dashed var(--surface-border)", background: "var(--surface)", cursor: "pointer", transition: "border-color 0.2s" }}
                    onMouseOver={(e) => e.currentTarget.style.borderColor = "var(--primary)"}
                    onMouseOut={(e) => e.currentTarget.style.borderColor = "var(--surface-border)"}>
                    <Upload size={16} className="text-muted" />
                    <span className="text-muted text-sm" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {itemImage ? itemImage.name : "Choose image..."}
                    </span>
                  </label>
                  <input
                    id="item-image-input"
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/gif,image/webp,image/avif"
                    style={{ display: "none" }}
                    onChange={handleImageChange}
                  />
                </div>
              </div>
              {imagePreview ? (
                <div style={{ position: "relative" }}>
                  <img src={imagePreview} alt="preview" style={{ height: "140px", width: "100%", objectFit: "cover", borderRadius: "8px" }} />
                  <button
                    type="button"
                    onClick={() => { setItemImage(null); setImagePreview(null); setImageRemoved(true); if (fileInputRef.current) fileInputRef.current.value = ""; }}
                    style={{ position: "absolute", top: "8px", right: "8px", background: "rgba(8,12,23,0.8)", border: "1px solid var(--surface-border)", borderRadius: "6px", padding: "4px", cursor: "pointer", display: "flex" }}
                    aria-label="Remove image"
                  ><X size={14} /></button>
                </div>
              ) : (
                <div style={{ height: "70px", borderRadius: "8px", background: "var(--surface-border)", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                  <ImageIcon size={20} className="text-muted" />
                  <span className="text-muted text-xs">{editingItem ? "Current image removed — will be cleared on save" : "No image selected — item will show a default placeholder"}</span>
                </div>
              )}
              <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
                <button type="button" className="btn btn-ghost" onClick={() => setShowItemModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={itemLoading}>{itemLoading ? "Saving..." : editingItem ? "Save Changes" : "Save Item"}</button>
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

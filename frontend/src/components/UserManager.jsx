import { useState, useEffect } from "react";
import { Plus, X, Edit2, UserCheck, UserX, Shield, Search, RefreshCw } from "lucide-react";
import { API_BASE } from "../api";

const ROLE_COLORS = {
  administrator: { bg: "rgba(212,175,55,0.15)", color: "#D4AF37", border: "rgba(212,175,55,0.4)" },
  manager:       { bg: "rgba(96,165,250,0.12)", color: "#60A5FA", border: "rgba(96,165,250,0.4)" },
  cashier:       { bg: "rgba(52,211,153,0.12)", color: "#34D399", border: "rgba(52,211,153,0.4)" },
  kitchen:       { bg: "rgba(251,146,60,0.12)", color: "#FB923C", border: "rgba(251,146,60,0.4)" },
  driver:        { bg: "rgba(167,139,250,0.12)", color: "#A78BFA", border: "rgba(167,139,250,0.4)" },
};

const RoleBadge = ({ name }) => {
  const key = (name || "").toLowerCase();
  const style = ROLE_COLORS[key] || { bg: "rgba(148,163,184,0.12)", color: "#94A3B8", border: "rgba(148,163,184,0.4)" };
  return (
    <span style={{ display:"inline-flex", alignItems:"center", gap:"4px", padding:"3px 10px", borderRadius:"100px", fontSize:"0.72rem", fontWeight:"700", letterSpacing:"0.04em", background: style.bg, color: style.color, border:`1px solid ${style.border}`, textTransform:"capitalize" }}>
      <Shield size={11}/>{name}
    </span>
  );
};

const EMPTY_FORM = { name:"", email:"", password:"", role_id:"", branch_id:1 };

const UserManager = () => {
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [msg, setMsg] = useState({ text:"", type:"success" });
  const [showModal, setShowModal] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const notify = (text, type="success") => {
    setMsg({ text, type });
    setTimeout(() => setMsg({ text:"", type:"success" }), 3500);
  };

  const load = async () => {
    setLoading(true);
    try {
      const [u, r, b] = await Promise.all([
        fetch(`${API_BASE}?action=list_users`, { credentials:"same-origin" }).then(x=>x.json()),
        fetch(`${API_BASE}?action=list_roles`, { credentials:"same-origin" }).then(x=>x.json()),
        fetch(`${API_BASE}?action=branches`, { credentials:"same-origin" }).then(x=>x.json()),
      ]);
      setUsers(Array.isArray(u) ? u : []);
      setRoles(Array.isArray(r) ? r : []);
      setBranches(Array.isArray(b) ? b : []);
    } catch(e) { notify(e.message, "error"); }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => {
    setEditUser(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  };

  const openEdit = (user) => {
    setEditUser(user);
    setForm({ name: user.name, email: user.email, password:"", role_id: user.role_id, branch_id: user.branch_id||1 });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      const action = editUser ? "update_user" : "create_user";
      const body = editUser ? { ...form, id: editUser.id } : form;
      const res = await fetch(`${API_BASE}?action=${action}`, {
        method:"POST", credentials:"same-origin",
        headers:{ "Content-Type":"application/json" },
        body: JSON.stringify({ ...body, role_id: Number(body.role_id), branch_id: Number(body.branch_id) }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Failed");
      notify(editUser ? "User updated!" : "User created!");
      setShowModal(false);
      load();
    } catch(e) { notify(e.message, "error"); }
    setSaving(false);
  };

  const toggleUser = async (user) => {
    try {
      const res = await fetch(`${API_BASE}?action=toggle_user`, {
        method:"POST", credentials:"same-origin",
        headers:{ "Content-Type":"application/json" },
        body: JSON.stringify({ id: user.id }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Failed");
      notify(`User ${user.is_active ? "deactivated" : "activated"}`);
      load();
    } catch(e) { notify(e.message, "error"); }
  };

  const filtered = users.filter(u =>
    u.name?.toLowerCase().includes(search.toLowerCase()) ||
    u.email?.toLowerCase().includes(search.toLowerCase()) ||
    u.role_name?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="animate-fade-in delay-100" style={{ height:"100%", display:"flex", flexDirection:"column", gap:"24px" }}>
      {/* Header */}
      <div className="flex-between" style={{ flexWrap:"wrap", gap:"16px" }}>
        <div>
          <h2 style={{ fontSize:"1.75rem", fontWeight:"700", margin:0, letterSpacing:"-0.025em" }}>User Management</h2>
          <p className="text-muted text-sm">Create and manage staff accounts with role-based access.</p>
        </div>
        <div style={{ display:"flex", gap:"10px" }}>
          <button className="btn btn-ghost" onClick={load} title="Refresh"><RefreshCw size={16}/></button>
          <button className="btn btn-primary" onClick={openCreate}><Plus size={16}/> Add User</button>
        </div>
      </div>

      {/* Notification */}
      {msg.text && (
        <div style={{ padding:"12px 16px", borderRadius:"10px", fontSize:"0.875rem", fontWeight:"500", background: msg.type==="error"?"rgba(239,68,68,0.12)":"rgba(34,197,94,0.12)", border:`1px solid ${msg.type==="error"?"var(--danger)":"var(--success)"}`, color: msg.type==="error"?"var(--danger)":"var(--success)" }}>
          {msg.text}
        </div>
      )}

      {/* Role legend */}
      <div style={{ display:"flex", gap:"8px", flexWrap:"wrap" }}>
        {Object.entries(ROLE_COLORS).map(([name, s]) => (
          <span key={name} style={{ display:"inline-flex", alignItems:"center", gap:"5px", padding:"4px 12px", borderRadius:"100px", fontSize:"0.75rem", fontWeight:"600", background:s.bg, color:s.color, border:`1px solid ${s.border}`, textTransform:"capitalize" }}>
            <Shield size={11}/>{name}
          </span>
        ))}
      </div>

      {/* Search */}
      <div style={{ position:"relative" }}>
        <Search size={16} style={{ position:"absolute", left:"12px", top:"50%", transform:"translateY(-50%)", color:"var(--text-muted)" }}/>
        <input className="input-field" style={{ paddingLeft:"38px" }} placeholder="Search by name, email or role..." value={search} onChange={e=>setSearch(e.target.value)}/>
      </div>

      {/* Table */}
      {loading ? (
        <div className="text-muted text-sm" style={{ textAlign:"center", padding:"40px" }}>Loading users...</div>
      ) : (
        <div className="table-container" style={{ flexGrow:1 }}>
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Branch</th>
                <th>Status</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(u => (
                <tr key={u.id} style={{ opacity: u.is_active ? 1 : 0.6 }}>
                  <td>
                    <div style={{ display:"flex", alignItems:"center", gap:"10px" }}>
                      <div style={{ width:"34px", height:"34px", borderRadius:"8px", flexShrink:0, background:"linear-gradient(135deg,var(--primary),var(--secondary))", display:"flex", alignItems:"center", justifyContent:"center", fontWeight:"700", fontSize:"0.85rem", color:"#0B0F19" }}>
                        {u.name?.charAt(0)?.toUpperCase()}
                      </div>
                      <span style={{ fontWeight:"600" }}>{u.name}</span>
                    </div>
                  </td>
                  <td className="text-muted text-sm">{u.email}</td>
                  <td><RoleBadge name={u.role_name}/></td>
                  <td className="text-muted text-sm">{u.branch_name || "—"}</td>
                  <td>
                    <span style={{ display:"inline-flex", alignItems:"center", gap:"5px", fontSize:"0.75rem", fontWeight:"600", color: u.is_active?"var(--success)":"var(--danger)", background: u.is_active?"rgba(34,197,94,0.1)":"rgba(239,68,68,0.1)", padding:"3px 10px", borderRadius:"100px", border:`1px solid ${u.is_active?"rgba(34,197,94,0.3)":"rgba(239,68,68,0.3)"}` }}>
                      {u.is_active ? <UserCheck size={12}/> : <UserX size={12}/>}
                      {u.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="text-muted text-sm">{new Date(u.created_at).toLocaleDateString()}</td>
                  <td>
                    <div style={{ display:"flex", gap:"6px" }}>
                      <button className="btn btn-ghost text-xs" style={{ padding:"4px 10px" }} onClick={() => openEdit(u)}>
                        <Edit2 size={13}/> Edit
                      </button>
                      <button
                        className="btn btn-ghost text-xs"
                        style={{ padding:"4px 10px", borderColor: u.is_active?"var(--danger)":"var(--success)", color: u.is_active?"var(--danger)":"var(--success)" }}
                        onClick={() => toggleUser(u)}
                      >
                        {u.is_active ? <><UserX size={13}/> Deactivate</> : <><UserCheck size={13}/> Activate</>}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan="7" style={{ textAlign:"center", padding:"40px" }} className="text-muted">No users found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Create/Edit Modal */}
      {showModal && (
        <div style={{ position:"fixed", inset:0, backgroundColor:"rgba(15,23,42,0.7)", backdropFilter:"blur(6px)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:300, padding:"24px" }}>
          <div className="card" style={{ width:"100%", maxWidth:"520px", padding:0, overflow:"hidden", maxHeight:"92vh", display:"flex", flexDirection:"column" }}>
            <div className="flex-between" style={{ padding:"16px 24px", borderBottom:"1px solid var(--surface-border)", flexShrink:0 }}>
              <h3 style={{ margin:0, fontSize:"1.1rem", fontWeight:"700" }}>{editUser ? "Edit User" : "Add New User"}</h3>
              <button className="btn btn-ghost" style={{ padding:"4px" }} onClick={() => setShowModal(false)}><X size={18}/></button>
            </div>
            <form onSubmit={handleSubmit} style={{ padding:"24px", display:"flex", flexDirection:"column", gap:"16px", overflowY:"auto" }}>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"16px" }}>
                <div>
                  <label className="form-label">Full Name *</label>
                  <input required className="input-field" placeholder="John Doe" value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/>
                </div>
                <div>
                  <label className="form-label">Email *</label>
                  <input type="email" required className="input-field" placeholder="john@example.com" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/>
                </div>
              </div>
              <div>
                <label className="form-label">{editUser ? "New Password (leave blank to keep)" : "Password *"}</label>
                <input type="password" className="input-field" required={!editUser} placeholder={editUser ? "Leave blank to keep current" : "Minimum 6 characters"} minLength={editUser ? 0 : 6} value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/>
              </div>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"16px" }}>
                <div>
                  <label className="form-label">Role *</label>
                  <select required className="input-field" value={form.role_id} onChange={e=>setForm({...form,role_id:e.target.value})}>
                    <option value="">Select role...</option>
                    {roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="form-label">Branch</label>
                  <select className="input-field" value={form.branch_id} onChange={e=>setForm({...form,branch_id:e.target.value})}>
                    {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </div>
              </div>

              {/* Role permission preview */}
              {form.role_id && roles.find(r=>r.id==form.role_id) && (
                <div style={{ background:"rgba(212,175,55,0.06)", border:"1px solid rgba(212,175,55,0.2)", borderRadius:"10px", padding:"12px 14px" }}>
                  <div style={{ fontSize:"0.75rem", fontWeight:"700", color:"var(--primary)", marginBottom:"6px", textTransform:"uppercase", letterSpacing:"0.04em" }}>
                    <Shield size={12} style={{ verticalAlign:"-1px", marginRight:"4px" }}/> Permissions for {roles.find(r=>r.id==form.role_id)?.name}
                  </div>
                  <div className="text-muted text-xs" style={{ lineHeight:"1.6" }}>
                    {{ Administrator:"Full access to all modules, reports and user management.", Manager:"POS, hotel rooms, kitchen, delivery & reports.", Cashier:"POS and payment operations only.", Kitchen:"Kitchen display system only.", Driver:"Delivery board with route updates." }[roles.find(r=>r.id==form.role_id)?.name] || "Standard access."}
                  </div>
                </div>
              )}

              <div style={{ display:"flex", gap:"10px", justifyContent:"flex-end", paddingTop:"4px" }}>
                <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Saving..." : editUser ? "Update User" : "Create User"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserManager;

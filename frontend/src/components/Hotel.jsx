import { useEffect, useState } from "react";
import { Bed, CalendarCheck, Clock, CheckCircle, AlertTriangle, Users, CalendarDays, X, Plus } from "lucide-react";
import { API_BASE } from "../api";

const statusConfig = {
  available: { className: "badge-success", icon: <CheckCircle size={14} />, label: "Available" },
  occupied:  { className: "badge-info",    icon: <Bed size={14} />,         label: "Occupied"  },
  cleaning:  { className: "badge-warning", icon: <Clock size={14} />,       label: "Cleaning"  },
  maintenance:{ className: "badge-danger", icon: <AlertTriangle size={14} />,label:"Maintenance"},
};
const resStatusConfig = {
  pending:"badge-warning", confirmed:"badge-info", checked_in:"badge-success",
  checked_out:"badge-neutral", cancelled:"badge-danger",
};

const Hotel = ({ user }) => {
  const [tab, setTab] = useState("rooms");
  const [rooms, setRooms] = useState([]);
  const [roomTypes, setRoomTypes] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showRoomModal, setShowRoomModal] = useState(false);
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({ room_id:"", customer_name:"", phone:"", check_in:"", check_out:"", adults:1, total:"", notes:"" });
  const [roomForm, setRoomForm] = useState({ room_no:"", room_type_id:"" });
  const [saving, setSaving] = useState(false);

  const isAdmin = user?.role === "admin";

  const load = async () => {
    try {
      const [r, rt, rs] = await Promise.all([
        fetch(`${API_BASE}?action=rooms&branch_id=1`).then(x => x.json()),
        fetch(`${API_BASE}?action=room_types&branch_id=1`).then(x => x.json()),
        fetch(`${API_BASE}?action=reservations&branch_id=1`, { credentials:"same-origin" }).then(x => x.json()),
      ]);
      setRooms(r); setRoomTypes(rt); setReservations(rs);
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const filteredRooms = filter === "all" ? rooms : rooms.filter(rm => rm.status === filter);
  const today = new Date().toISOString().slice(0,10);

  const makeReservation = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      const res = await fetch(`${API_BASE}?action=reserve`, {
        method:"POST", credentials:"same-origin",
        headers:{"Content-Type":"application/json"},
        body: JSON.stringify({ ...form, branch_id:1, total: Number(form.total||0) }),
      });
      const d = await res.json();
      if (!res.ok) { setMsg(d.error||"Failed"); return; }
      setMsg(`✅ Reservation ${d.reservation_no} created`);
      setShowModal(false);
      setForm({ room_id:"", customer_name:"", phone:"", check_in:"", check_out:"", adults:1, total:"", notes:"" });
      load();
    } catch(e){ setMsg(e.message); }
    setSaving(false);
  };

  const addRoom = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      const res = await fetch(`${API_BASE}?action=add_room`, {
        method:"POST", credentials:"same-origin",
        headers:{"Content-Type":"application/json"},
        body: JSON.stringify({ ...roomForm, branch_id:1, room_type_id: Number(roomForm.room_type_id) }),
      });
      const d = await res.json();
      if (!res.ok) { setMsg(d.error||"Failed"); return; }
      setMsg("✅ Room added successfully");
      setShowRoomModal(false);
      setRoomForm({ room_no:"", room_type_id:"" });
      load();
    } catch(e){ setMsg(e.message); }
    setSaving(false);
  };

const changeResStatus = async (id, status) => {
    await fetch(`${API_BASE}?action=reservation_status`, {
      method:"POST", credentials:"same-origin",
      headers:{"Content-Type":"application/json"},
      body: JSON.stringify({ id, status }),
    });
    load();
  };

  const setRoomStatus = async (id, status) => {
    await fetch(`${API_BASE}?action=room_status`, {
      method:"POST", credentials:"same-origin",
      headers:{"Content-Type":"application/json"},
      body: JSON.stringify({ id, status }),
    });
    load();
  };

  if (loading) return (
    <div className="flex-center" style={{ height:"100%", padding:"40px" }}>
      <div className="animate-pulse" style={{ display:"flex", flexDirection:"column", gap:"16px", width:"100%" }}>
        <div style={{ height:"32px", width:"200px", backgroundColor:"var(--surface-border)", borderRadius:"4px" }} />
        <div style={{ height:"100px", backgroundColor:"var(--surface-border)", borderRadius:"6px" }} />
      </div>
    </div>
  );

  const roomStats = [
    { label:"Total Rooms",   value: rooms.length,                                              color:"var(--text-primary)" },
    { label:"Available",     value: rooms.filter(r=>r.status==="available").length,            color:"var(--success)"      },
    { label:"Occupied",      value: rooms.filter(r=>r.status==="occupied").length,             color:"var(--info)"         },
    { label:"Maintenance",   value: rooms.filter(r=>["cleaning","maintenance"].includes(r.status)).length, color:"var(--warning)" },
  ];
  const resStats = [
    { label:"Total",         value: reservations.length,                                        color:"var(--text-primary)" },
    { label:"Confirmed",     value: reservations.filter(r=>r.status==="confirmed").length,      color:"var(--info)"         },
    { label:"Checked-in",    value: reservations.filter(r=>r.status==="checked_in").length,     color:"var(--success)"      },
    { label:"Checked-out",   value: reservations.filter(r=>r.status==="checked_out").length,    color:"var(--text-secondary)"},
  ];

  return (
    <div style={{ height:"100%", display:"flex", flexDirection:"column", gap:"24px" }}>
      <div className="flex-between" style={{ flexWrap:"wrap", gap:"16px" }}>
        <div>
          <h2 style={{ fontSize:"1.5rem", fontWeight:"600", margin:0, color:"var(--text-primary)" }}>Rooms &amp; Reservations</h2>
          <p className="text-muted text-sm" style={{ margin:"4px 0 0" }}>Live availability and booking overview.</p>
          {msg && <div style={{ color: msg.startsWith("✅") ? "var(--success)" : "var(--danger)", marginTop:"8px", fontSize:"0.875rem", fontWeight:"500" }}>{msg}</div>}
        </div>
        <div style={{ display:"flex", gap:"10px", flexWrap:"wrap" }}>
          {isAdmin && (
            <button className="btn btn-secondary" onClick={() => { setShowRoomModal(true); setMsg(""); }}>
              <Plus size={16} /> Add Room
            </button>
          )}
          <button className="btn btn-primary" onClick={() => { setShowModal(true); setMsg(""); }}>
            <CalendarCheck size={16} /> New Reservation
          </button>
        </div>
      </div>

      <div style={{ display:"flex", gap:"8px", borderBottom:"1px solid var(--surface-border)", paddingBottom:"16px" }}>
        {[{key:"rooms",icon:<Bed size={16}/>,label:"Rooms Rack"},{key:"reservations",icon:<CalendarDays size={16}/>,label:"Reservations List"}].map(t=>(
          <button key={t.key} onClick={()=>setTab(t.key)} className={`btn ${tab===t.key?"btn-secondary":"btn-ghost"}`}>{t.icon} {t.label}</button>
        ))}
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(200px, 1fr))", gap:"16px" }}>
        {(tab==="rooms"?roomStats:resStats).map((s,i)=>(
          <div key={i} className="card" style={{ padding:"16px 20px", borderLeft:`3px solid ${s.color}` }}>
            <div className="text-muted text-xs" style={{ textTransform:"uppercase", letterSpacing:"0.05em", fontWeight:"600", marginBottom:"8px" }}>{s.label}</div>
            <div style={{ fontSize:"1.75rem", fontWeight:"600", color:"var(--text-primary)" }}>{s.value}</div>
          </div>
        ))}
      </div>

      {tab==="rooms" && (
        <div style={{ display:"flex", flexDirection:"column", flexGrow:1, minHeight:0, gap:"16px" }}>
          <div className="flex-between">
            <h3 style={{ fontSize:"1.125rem", fontWeight:"600", margin:0 }}>Room Rack</h3>
            <div style={{ display:"flex", gap:"4px", flexWrap:"wrap" }}>
              {["all","available","occupied","cleaning","maintenance"].map(st=>(
                <button key={st} onClick={()=>setFilter(st)} className={`btn ${filter===st?"btn-secondary":"btn-ghost"}`} style={{ textTransform:"capitalize", fontSize:"0.75rem", padding:"4px 12px" }}>{st}</button>
              ))}
            </div>
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill, minmax(240px,1fr))", gap:"16px", overflowY:"auto", alignContent:"start", paddingBottom:"24px" }}>
            {filteredRooms.map(room=>{
              const config=statusConfig[room.status]||statusConfig.available;
              return (
                <div key={room.id} className="card" style={{ padding:"16px", display:"flex", flexDirection:"column", gap:"12px" }}>
                  <div className="flex-between" style={{ alignItems:"flex-start" }}>
                    <div>
                      <h3 style={{ fontSize:"1.25rem", fontWeight:"600", margin:0 }}>{room.room_no}</h3>
                      <div className="text-muted text-xs" style={{ marginTop:"2px" }}>{room.type_name} • up to {room.capacity} pax</div>
                    </div>
                    <span className={`badge ${config.className}`}>{config.icon} <span style={{ marginLeft:"4px" }}>{config.label}</span></span>
                  </div>
<div className="flex-between" style={{ borderTop:"1px solid var(--surface-border)", paddingTop:"12px", marginTop:"4px", alignItems:"center" }}>
                    <div style={{ fontWeight:"600" }}>{Number(room.price).toFixed(0)}<span className="text-muted text-xs"> ETB/night</span></div>
                    <div style={{ display:"flex", gap:"8px", alignItems:"center" }}>
                      <select className="input-field" value={room.status} onChange={e=>setRoomStatus(room.id,e.target.value)} title="Change room status" style={{ padding:"4px 6px", fontSize:"0.75rem", width:"auto", fontWeight:"500" }}>
                        <option value="available">Available</option>
                        <option value="occupied">Occupied</option>
                        <option value="cleaning">Cleaning</option>
                        <option value="maintenance">Maintenance</option>
                      </select>
                      <button disabled={room.status!=="available"} onClick={()=>{ setForm(f=>({...f, room_id:room.id, check_in:today, check_out:""})); setShowModal(true); setMsg(""); }} className="btn btn-ghost text-xs" style={{ padding:"4px 8px" }}>Reserve</button>
                    </div>
                  </div>
                </div>
              );
            })}
            {filteredRooms.length===0&&<div className="text-muted text-sm" style={{ padding:"24px 0", gridColumn:"1/-1", textAlign:"center" }}>No rooms match the selected filter.</div>}
          </div>
        </div>
      )}

      {tab==="reservations" && (
        <div style={{ display:"flex", flexDirection:"column", flexGrow:1, minHeight:0, gap:"16px" }}>
          <h3 style={{ fontSize:"1.125rem", fontWeight:"600", margin:0 }}>Reservation List</h3>
          <div className="table-container" style={{ flexGrow:1 }}>
            <table>
              <thead><tr><th>Ref #</th><th>Guest</th><th>Phone</th><th>Room</th><th>Check-in</th><th>Check-out</th><th>Status</th><th>Total (ETB)</th><th>Actions</th></tr></thead>
              <tbody>
                {reservations.map(rs=>(
                  <tr key={rs.id}>
                    <td style={{ fontWeight:"600" }}>{rs.reservation_no}</td>
                    <td>{rs.customer_name}</td>
                    <td className="text-muted text-sm">{rs.customer_phone||"—"}</td>
                    <td>{rs.room_no||"—"}</td>
                    <td>{rs.check_in}</td>
                    <td>{rs.check_out}</td>
                    <td><span className={`badge ${resStatusConfig[rs.status]||"badge-neutral"}`} style={{ textTransform:"capitalize" }}>{rs.status.replace("_"," ")}</span></td>
                    <td>{Number(rs.total).toFixed(2)}</td>
                    <td>
                      <div style={{ display:"flex", gap:"8px" }}>
                        {rs.status==="pending"&&<button onClick={()=>changeResStatus(rs.id,"confirmed")} className="btn btn-ghost text-xs" style={{ padding:"4px 8px" }}>Confirm</button>}
                        {rs.status==="confirmed"&&<button onClick={()=>changeResStatus(rs.id,"checked_in")} className="btn btn-secondary text-xs" style={{ padding:"4px 8px" }}>Check In</button>}
                        {rs.status==="checked_in"&&<button onClick={()=>changeResStatus(rs.id,"checked_out")} className="btn btn-ghost text-xs" style={{ padding:"4px 8px", borderColor:"var(--success)", color:"var(--success)" }}>Check Out</button>}
                        {!["checked_out","cancelled"].includes(rs.status)&&<button onClick={()=>changeResStatus(rs.id,"cancelled")} className="btn btn-ghost text-xs" style={{ padding:"4px 8px", borderColor:"var(--danger)", color:"var(--danger)" }}>Cancel</button>}
                      </div>
                    </td>
                  </tr>
                ))}
                {reservations.length===0&&<tr><td colSpan="9" style={{ textAlign:"center", padding:"32px" }} className="text-muted">No reservations found.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Reservation Modal */}
      {showModal && (
        <div style={{ position:"fixed", inset:0, backgroundColor:"rgba(15,23,42,0.6)", backdropFilter:"blur(4px)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:200, padding:"24px" }}>
          <div className="card" style={{ width:"100%", maxWidth:"540px", padding:0, overflow:"hidden", display:"flex", flexDirection:"column", maxHeight:"92vh" }}>
            <div className="flex-between" style={{ padding:"16px 24px", borderBottom:"1px solid var(--surface-border)", flexShrink:0 }}>
              <h3 style={{ margin:0, fontSize:"1.125rem" }}>New Reservation</h3>
              <button onClick={()=>setShowModal(false)} className="btn btn-ghost" style={{ padding:"4px" }}><X size={20}/></button>
            </div>
            <div style={{ padding:"24px", overflowY:"auto" }}>
              <form onSubmit={makeReservation} style={{ display:"flex", flexDirection:"column", gap:"16px" }}>
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"16px" }}>
                  <div>
                    <label className="form-label">Customer Name *</label>
                    <input className="input-field" required value={form.customer_name} onChange={e=>setForm({...form,customer_name:e.target.value})} />
                  </div>
                  <div>
                    <label className="form-label">Phone</label>
                    <input type="tel" className="input-field" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} />
                  </div>
                </div>
                <div>
                  <label className="form-label">Room</label>
                  {form.room_id ? (
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <div style={{ flexGrow: 1, padding: "10px 12px", borderRadius: "10px", border: "1px solid var(--surface-border)", background: "var(--surface)", fontSize: "0.875rem" }}>
                        {rooms.find(r=>String(r.id)===String(form.room_id))?.room_no || "Room"} — {rooms.find(r=>String(r.id)===String(form.room_id))?.type_name || ""} ({rooms.find(r=>String(r.id)===String(form.room_id))?.price || 0} ETB/night)
                      </div>
                      <button type="button" className="btn btn-secondary text-xs" style={{ padding: "8px 12px", whiteSpace: "nowrap" }} onClick={() => setForm(f=>({...f, room_id:""}))}>Change</button>
                    </div>
                  ) : (
                    <select className="input-field" required value={form.room_id} onChange={e=>setForm({...form,room_id:e.target.value})}>
                      <option value="">Select available room…</option>
                      {rooms.filter(r=>r.status==="available").map(r=><option key={r.id} value={r.id}>{r.room_no} — {r.type_name} ({r.price} ETB/night)</option>)}
                    </select>
                  )}
                </div>
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"16px" }}>
                  <div>
                    <label className="form-label">Check-in *</label>
                    <input className="input-field" type="date" required value={form.check_in} min={today} onChange={e=>setForm({...form,check_in:e.target.value})} />
                  </div>
                  <div>
                    <label className="form-label">Check-out *</label>
                    <input className="input-field" type="date" required value={form.check_out} min={form.check_in||today} onChange={e=>setForm({...form,check_out:e.target.value})} />
                  </div>
                </div>
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"16px" }}>
                  <div>
                    <label className="form-label">Adults</label>
                    <input className="input-field" type="number" min="1" value={form.adults} onChange={e=>setForm({...form,adults:e.target.value})} />
                  </div>
                  <div>
                    <label className="form-label">Total Amount (ETB)</label>
                    <input className="input-field" type="number" step="0.01" value={form.total} onChange={e=>setForm({...form,total:e.target.value})} />
                  </div>
                </div>
                <div>
                  <label className="form-label">Notes</label>
                  <textarea className="input-field" rows="2" value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} />
                </div>
                <div style={{ display:"flex", gap:"12px", justifyContent:"flex-end", marginTop:"8px" }}>
                  <button type="button" className="btn btn-ghost" onClick={()=>setShowModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={saving}>{saving?"Saving...":"Confirm Reservation"}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Add Room Modal (Admin only) */}
      {showRoomModal && (
        <div style={{ position:"fixed", inset:0, backgroundColor:"rgba(15,23,42,0.6)", backdropFilter:"blur(4px)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:200, padding:"24px" }}>
          <div className="card" style={{ width:"100%", maxWidth:"440px", padding:0, overflow:"hidden" }}>
            <div className="flex-between" style={{ padding:"16px 24px", borderBottom:"1px solid var(--surface-border)" }}>
              <h3 style={{ margin:0, fontSize:"1.125rem" }}>Add New Room</h3>
              <button onClick={()=>setShowRoomModal(false)} className="btn btn-ghost" style={{ padding:"4px" }}><X size={20}/></button>
            </div>
            <form onSubmit={addRoom} style={{ padding:"24px", display:"flex", flexDirection:"column", gap:"16px" }}>
              <div>
                <label className="form-label">Room Number *</label>
                <input required className="input-field" placeholder="e.g. 101, A203..." value={roomForm.room_no} onChange={e=>setRoomForm({...roomForm,room_no:e.target.value})} />
              </div>
              <div>
                <label className="form-label">Room Type *</label>
                <select required className="input-field" value={roomForm.room_type_id} onChange={e=>setRoomForm({...roomForm,room_type_id:e.target.value})}>
                  <option value="">Select type…</option>
                  {roomTypes.map(rt=><option key={rt.id} value={rt.id}>{rt.name} — {rt.price} ETB/night</option>)}
                </select>
              </div>
              <div style={{ display:"flex", gap:"12px", justifyContent:"flex-end", marginTop:"4px" }}>
                <button type="button" className="btn btn-ghost" onClick={()=>setShowRoomModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving?"Saving...":"Add Room"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Hotel;

import { useEffect, useState } from "react";
import { Download, FileBarChart, DollarSign, ShoppingBag, CreditCard, Truck, BedDouble, Boxes, TrendingUp, FileText } from "lucide-react";
import { API_BASE } from "../api";

const TABS = [
  { key:"sales",      label:"Sales",       icon:<DollarSign size={16}/> },
  { key:"orders",     label:"Orders",      icon:<ShoppingBag size={16}/> },
  { key:"payments",   label:"Payments",    icon:<CreditCard size={16}/> },
  { key:"deliveries", label:"Deliveries",  icon:<Truck size={16}/> },
  { key:"rooms",      label:"Rooms",       icon:<BedDouble size={16}/> },
  { key:"items",      label:"Top Items",   icon:<FileBarChart size={16}/> },
  { key:"inventory",  label:"Inventory",   icon:<Boxes size={16}/> },
  { key:"expenses",   label:"Expenses",    icon:<TrendingUp size={16}/> },
  { key:"audit",      label:"Audit Log",   icon:<FileText size={16}/> },
];

const fmtNum = (n) => Number(n||0).toLocaleString(undefined,{maximumFractionDigits:2});
const COLORS = ["#D4AF37","#60A5FA","#34D399","#F472B6","#FBBF24","#A78BFA","#FB923C","#38BDF8","#4ADE80","#E879F9"];

/* ─── Pure SVG bar chart ─── */
const BarChart = ({ data, xKey, yKey, color="#D4AF37", label="" }) => {
  if (!data || data.length === 0) return <div className="text-muted text-sm" style={{textAlign:"center",padding:"24px"}}>No data</div>;
  const W=600, H=220, PAD={t:20,r:20,b:60,l:60};
  const vals = data.map(d=>Number(d[yKey]||0));
  const max = Math.max(...vals, 1);
  const bw = Math.max(4, (W-PAD.l-PAD.r)/data.length*0.6);
  const gap = (W-PAD.l-PAD.r)/data.length;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{width:"100%",maxWidth:W,display:"block",overflow:"visible"}}>
      {/* Y grid lines */}
      {[0,0.25,0.5,0.75,1].map(f=>{
        const y=PAD.t+(H-PAD.t-PAD.b)*(1-f);
        return <g key={f}>
          <line x1={PAD.l} y1={y} x2={W-PAD.r} y2={y} stroke="rgba(255,255,255,0.07)" strokeDasharray="4"/>
          <text x={PAD.l-8} y={y+4} textAnchor="end" fontSize="10" fill="rgba(255,255,255,0.4)">{fmtNum(max*f)}</text>
        </g>;
      })}
      {/* Bars */}
      {data.map((d,i)=>{
        const val=Number(d[yKey]||0);
        const bh=(val/max)*(H-PAD.t-PAD.b);
        const x=PAD.l+i*gap+(gap-bw)/2;
        const y=H-PAD.b-bh;
        return <g key={i}>
          <rect x={x} y={y} width={bw} height={Math.max(bh,2)} fill={color} rx="3" opacity="0.85">
            <title>{d[xKey]}: {fmtNum(val)}</title>
          </rect>
          <text x={x+bw/2} y={H-PAD.b+14} textAnchor="middle" fontSize="9" fill="rgba(255,255,255,0.5)" transform={data.length>10?`rotate(-30,${x+bw/2},${H-PAD.b+14})`:""}>{String(d[xKey]||"").slice(0,10)}</text>
        </g>;
      })}
      {/* X axis */}
      <line x1={PAD.l} y1={H-PAD.b} x2={W-PAD.r} y2={H-PAD.b} stroke="rgba(255,255,255,0.15)"/>
      {/* Y axis */}
      <line x1={PAD.l} y1={PAD.t} x2={PAD.l} y2={H-PAD.b} stroke="rgba(255,255,255,0.15)"/>
      {label && <text x={PAD.l} y={PAD.t-6} fontSize="11" fill="rgba(255,255,255,0.5)">{label}</text>}
    </svg>
  );
};

/* ─── Pure SVG line chart ─── */
const LineChart = ({ data, xKey, yKey, color="#D4AF37" }) => {
  if (!data||data.length===0) return <div className="text-muted text-sm" style={{textAlign:"center",padding:"24px"}}>No data</div>;
  const W=600,H=200,PAD={t:20,r:20,b:55,l:60};
  const vals=data.map(d=>Number(d[yKey]||0));
  const max=Math.max(...vals,1);
  const pw=W-PAD.l-PAD.r; const ph=H-PAD.t-PAD.b;
  const pts=data.map((d,i)=>[PAD.l+(i/(Math.max(data.length-1,1)))*pw, PAD.t+ph*(1-Number(d[yKey]||0)/max)]);
  const d="M"+pts.map(p=>p.join(",")).join(" L");
  const fill=d+" L"+pts[pts.length-1][0]+","+(H-PAD.b)+" L"+pts[0][0]+","+(H-PAD.b)+" Z";
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{width:"100%",maxWidth:W,display:"block",overflow:"visible"}}>
      {[0,0.25,0.5,0.75,1].map(f=>{
        const y=PAD.t+ph*(1-f);
        return <g key={f}>
          <line x1={PAD.l} y1={y} x2={W-PAD.r} y2={y} stroke="rgba(255,255,255,0.07)" strokeDasharray="4"/>
          <text x={PAD.l-8} y={y+4} textAnchor="end" fontSize="10" fill="rgba(255,255,255,0.4)">{fmtNum(max*f)}</text>
        </g>;
      })}
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.25"/>
          <stop offset="100%" stopColor={color} stopOpacity="0.02"/>
        </linearGradient>
      </defs>
      <path d={fill} fill="url(#lg)"/>
      <path d={d} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round"/>
      {pts.map((p,i)=>(
        <g key={i}>
          <circle cx={p[0]} cy={p[1]} r="4" fill={color}>
            <title>{data[i][xKey]}: {fmtNum(data[i][yKey])}</title>
          </circle>
          {data.length<=12&&<text x={p[0]} y={H-PAD.b+14} textAnchor="middle" fontSize="9" fill="rgba(255,255,255,0.4)">{String(data[i][xKey]||"").slice(0,10)}</text>}
        </g>
      ))}
      <line x1={PAD.l} y1={H-PAD.b} x2={W-PAD.r} y2={H-PAD.b} stroke="rgba(255,255,255,0.15)"/>
      <line x1={PAD.l} y1={PAD.t} x2={PAD.l} y2={H-PAD.b} stroke="rgba(255,255,255,0.15)"/>
    </svg>
  );
};

/* ─── Pure SVG pie chart ─── */
const PieChart = ({ slices }) => {
  if (!slices||slices.length===0) return <div className="text-muted text-sm" style={{textAlign:"center",padding:"24px"}}>No data</div>;
  const total=slices.reduce((s,x)=>s+Number(x.value||0),0)||1;
  let angle=-Math.PI/2;
  const cx=120,cy=120,r=90,ri=40;
  const paths=slices.map((s,i)=>{
    const val=Number(s.value||0)/total;
    const start=angle; angle+=val*Math.PI*2;
    const x1=cx+r*Math.cos(start); const y1=cy+r*Math.sin(start);
    const x2=cx+r*Math.cos(angle); const y2=cy+r*Math.sin(angle);
    const ix1=cx+ri*Math.cos(start); const iy1=cy+ri*Math.sin(start);
    const ix2=cx+ri*Math.cos(angle); const iy2=cy+ri*Math.sin(angle);
    const large=val>0.5?1:0;
    const path=`M${ix1},${iy1} L${x1},${y1} A${r},${r},0,${large},1,${x2},${y2} L${ix2},${iy2} A${ri},${ri},0,${large},0,${ix1},${iy1} Z`;
    const midAngle=start+(angle-start)/2;
    const lx=cx+(r+18)*Math.cos(midAngle); const ly=cy+(r+18)*Math.sin(midAngle);
    return {path,color:COLORS[i%COLORS.length],label:s.label,pct:Math.round(val*100),lx,ly,large};
  });
  return (
    <div style={{display:"flex",gap:"24px",alignItems:"center",flexWrap:"wrap"}}>
      <svg viewBox="0 0 240 240" style={{width:200,minWidth:160,display:"block"}}>
        {paths.map((p,i)=>(
          <g key={i}>
            <path d={p.path} fill={p.color} opacity="0.9"><title>{p.label}: {p.pct}%</title></path>
          </g>
        ))}
      </svg>
      <div style={{display:"flex",flexDirection:"column",gap:"8px",flexGrow:1,minWidth:140}}>
        {paths.map((p,i)=>(
          <div key={i} style={{display:"flex",alignItems:"center",gap:"8px",fontSize:"0.82rem"}}>
            <div style={{width:12,height:12,borderRadius:"3px",background:p.color,flexShrink:0}}/>
            <span style={{color:"var(--text-secondary)",flexGrow:1}}>{p.label}</span>
            <span style={{fontWeight:"700",color:p.color}}>{p.pct}%</span>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ─── Horizontal bar chart for top items ─── */
const HBarChart = ({ data, labelKey, valueKey, color="#D4AF37" }) => {
  if (!data||data.length===0) return null;
  const top=data.slice(0,10);
  const max=Math.max(...top.map(d=>Number(d[valueKey]||0)),1);
  return (
    <div style={{display:"flex",flexDirection:"column",gap:"10px"}}>
      {top.map((d,i)=>{
        const pct=Number(d[valueKey]||0)/max*100;
        return (
          <div key={i}>
            <div style={{display:"flex",justifyContent:"space-between",marginBottom:"4px",fontSize:"0.82rem"}}>
              <span style={{color:"var(--text-secondary)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:"60%"}}>{d[labelKey]}</span>
              <span style={{fontWeight:"700",color:COLORS[i%COLORS.length]}}>{fmtNum(d[valueKey])}</span>
            </div>
            <div style={{height:"8px",borderRadius:"4px",background:"rgba(255,255,255,0.07)",overflow:"hidden"}}>
              <div style={{height:"100%",width:`${pct}%`,background:`linear-gradient(90deg,${COLORS[i%COLORS.length]},${COLORS[(i+1)%COLORS.length]})`,borderRadius:"4px",transition:"width 0.6s ease"}}/>
            </div>
          </div>
        );
      })}
    </div>
  );
};

/* ─── Chart selector by report type ─── */
const ReportChart = ({ tab, rows }) => {
  if (!rows || rows.length === 0) return null;
  const wrap = (children) => (
    <div className="glass-panel" style={{padding:"24px",marginBottom:"20px"}}>
      <div style={{fontWeight:"600",fontSize:"0.85rem",color:"var(--text-secondary)",textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:"16px"}}>Visual Overview</div>
      {children}
    </div>
  );
  if (tab==="sales") return wrap(<LineChart data={rows} xKey="date" yKey="total" color="#D4AF37"/>);
  if (tab==="orders") {
    const done=rows.filter(r=>["served","delivered"].includes(r.status)).length;
    const pending=rows.length-done;
    const byType={};
    rows.forEach(r=>{const t=r.order_type||"other"; byType[t]=(byType[t]||0)+1;});
    return wrap(
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"32px",flexWrap:"wrap"}}>
        <div>
          <div style={{fontSize:"0.8rem",color:"var(--text-secondary)",marginBottom:"12px",fontWeight:"600"}}>Done vs Remaining</div>
          <PieChart slices={[{label:"Done",value:done},{label:"Remaining",value:pending}]}/>
        </div>
        <div>
          <div style={{fontSize:"0.8rem",color:"var(--text-secondary)",marginBottom:"12px",fontWeight:"600"}}>By Type</div>
          <PieChart slices={Object.entries(byType).map(([k,v])=>({label:k.replace("_"," "),value:v}))}/>
        </div>
      </div>
    );
  }
  if (tab==="payments") {
    const byGateway={};
    rows.forEach(r=>{const g=r.gateway||"other"; byGateway[g]=(byGateway[g]||0)+Number(r.amount||0);});
    const byStatus={};
    rows.forEach(r=>{const s=r.status||"other"; byStatus[s]=(byStatus[s]||0)+1;});
    return wrap(
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"32px"}}>
        <div>
          <div style={{fontSize:"0.8rem",color:"var(--text-secondary)",marginBottom:"12px",fontWeight:"600"}}>Revenue by Gateway</div>
          <PieChart slices={Object.entries(byGateway).map(([k,v])=>({label:k,value:v}))}/>
        </div>
        <div>
          <div style={{fontSize:"0.8rem",color:"var(--text-secondary)",marginBottom:"12px",fontWeight:"600"}}>Transactions by Status</div>
          <PieChart slices={Object.entries(byStatus).map(([k,v])=>({label:k,value:v}))}/>
        </div>
      </div>
    );
  }
  if (tab==="deliveries") {
    const byStatus={};
    rows.forEach(r=>{const s=r.status||"other"; byStatus[s]=(byStatus[s]||0)+1;});
    const byDriver={};
    rows.forEach(r=>{const d=r.driver||"Unassigned"; byDriver[d]=(byDriver[d]||0)+1;});
    return wrap(
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"32px"}}>
        <div>
          <div style={{fontSize:"0.8rem",color:"var(--text-secondary)",marginBottom:"12px",fontWeight:"600"}}>By Status</div>
          <PieChart slices={Object.entries(byStatus).map(([k,v])=>({label:k,value:v}))}/>
        </div>
        <div>
          <div style={{fontSize:"0.8rem",color:"var(--text-secondary)",marginBottom:"12px",fontWeight:"600"}}>By Driver</div>
          <HBarChart data={Object.entries(byDriver).map(([k,v])=>({driver:k,count:v}))} labelKey="driver" valueKey="count" color="#34D399"/>
        </div>
      </div>
    );
  }
  if (tab==="rooms") {
    const byStatus={};
    rows.forEach(r=>{const s=r.status||"other"; byStatus[s]=(byStatus[s]||0)+1;});
    const byType={};
    rows.forEach(r=>{const t=r.type||"other"; byType[t]=(byType[t]||0)+1;});
    return wrap(
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"32px"}}>
        <div>
          <div style={{fontSize:"0.8rem",color:"var(--text-secondary)",marginBottom:"12px",fontWeight:"600"}}>Room Status</div>
          <PieChart slices={Object.entries(byStatus).map(([k,v])=>({label:k,value:v}))}/>
        </div>
        <div>
          <div style={{fontSize:"0.8rem",color:"var(--text-secondary)",marginBottom:"12px",fontWeight:"600"}}>By Type</div>
          <PieChart slices={Object.entries(byType).map(([k,v])=>({label:k,value:v}))}/>
        </div>
      </div>
    );
  }
  if (tab==="items") return wrap(<HBarChart data={rows} labelKey="name" valueKey="revenue" color="#D4AF37"/>);
  if (tab==="inventory") {
    const low=rows.filter(r=>Number(r.reorder_level)>0&&Number(r.stock_qty)<=Number(r.reorder_level));
    return wrap(
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"32px"}}>
        <div>
          <div style={{fontSize:"0.8rem",color:"var(--text-secondary)",marginBottom:"12px",fontWeight:"600"}}>Stock Levels (Top 10)</div>
          <HBarChart data={rows.slice(0,10)} labelKey="name" valueKey="stock_qty" color="#60A5FA"/>
        </div>
        <div>
          <div style={{fontSize:"0.8rem",color:"var(--text-secondary)",marginBottom:"12px",fontWeight:"600"}}>Stock vs Reorder</div>
          <PieChart slices={[{label:"Adequate",value:rows.length-low.length},{label:"Low Stock",value:low.length}]}/>
        </div>
      </div>
    );
  }
  if (tab==="expenses") return wrap(<BarChart data={rows} xKey="expense_date" yKey="amount" color="#F472B6" label="Amount (ETB)"/>);
  return null;
};

const Reports = () => {
  const [branch,setBranch]=useState(1);
  const [from,setFrom]=useState(()=>{const d=new Date();d.setDate(d.getDate()-30);return d.toISOString().slice(0,10);});
  const [to,setTo]=useState(()=>new Date().toISOString().slice(0,10));
  const [branches,setBranches]=useState([]);
  const [tab,setTab]=useState("sales");
  const [data,setData]=useState(null);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState("");

  useEffect(()=>{
    fetch(`${API_BASE}?action=branches`,{credentials:"same-origin"}).then(r=>r.json()).then(setBranches).catch(()=>{});
  },[]);

  useEffect(()=>{
    (async()=>{
      setLoading(true); setError("");
      try {
        const res=await fetch(`${API_BASE}?action=report&type=${tab}&from=${from}&to=${to}&branch_id=${branch}`,{credentials:"same-origin"});
        const d=await res.json();
        if(!res.ok) throw new Error(d.error||"Failed");
        setData(d);
      } catch(e){ setError(e.message); setData(null); }
      setLoading(false);
    })();
  },[tab,from,to,branch]);

  const pdfUrl=`${API_BASE}?action=report_pdf&type=${tab}&from=${from}&to=${to}&branch_id=${branch}`;
  const allPdfUrl=`${API_BASE}?action=report_all_pdf&from=${from}&to=${to}&branch_id=${branch}`;
  const summary=data?.summary||{};
  const columns=data?.columns||[];
  const rows=data?.rows||[];

  return (
    <div className="animate-fade-in delay-100" style={{display:"flex",flexDirection:"column",minHeight:"100%"}}>
      {/* Header */}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:"24px",flexWrap:"wrap",gap:"16px"}}>
        <div>
          <h2 style={{fontSize:"1.75rem",fontWeight:"700",margin:0,letterSpacing:"-0.025em"}}>Reports & Analytics</h2>
          <p className="text-muted text-sm">All 9 operational reports with live charts, detailed tables and one-click full PDF export.</p>
        </div>
        <div style={{display:"flex",gap:"12px",flexWrap:"wrap",alignItems:"center"}}>
          <input type="date" className="input-field" value={from} onChange={e=>setFrom(e.target.value)} style={{width:"150px"}}/>
          <span className="text-muted text-sm">to</span>
          <input type="date" className="input-field" value={to} onChange={e=>setTo(e.target.value)} style={{width:"150px"}}/>
          <select className="input-field" value={branch} onChange={e=>setBranch(Number(e.target.value))} style={{width:"150px"}}>
            {branches.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
<a href={allPdfUrl} download style={{background:"linear-gradient(135deg,var(--primary),var(--secondary))",border:"none",color:"white",padding:"10px 18px",borderRadius:"8px",textDecoration:"none",display:"flex",alignItems:"center",gap:"8px",fontWeight:"700",fontSize:"0.9rem",boxShadow:"0 4px 14px rgba(212,175,55,0.3)"}}>
            <FileText size={16}/> Export Full Report (PDF)
          </a>
          <a href={pdfUrl} download style={{background:"rgba(15,23,42,0.4)",border:"1px solid var(--surface-border)",color:"var(--text-secondary)",padding:"10px 16px",borderRadius:"8px",textDecoration:"none",display:"flex",alignItems:"center",gap:"8px",fontWeight:"600",fontSize:"0.9rem"}}>
            <Download size={16}/> Current tab
          </a>
        </div>
      </div>

      {/* Tabs */}
      <div style={{display:"flex",gap:"8px",flexWrap:"wrap",marginBottom:"20px"}}>
        {TABS.map(t=>(
          <button key={t.key} onClick={()=>setTab(t.key)} style={{display:"flex",alignItems:"center",gap:"8px",padding:"10px 16px",borderRadius:"10px",cursor:"pointer",background:tab===t.key?"linear-gradient(135deg,var(--primary),var(--secondary))":"rgba(15,23,42,0.4)",color:tab===t.key?"white":"var(--text-secondary)",border:tab===t.key?"none":"1px solid var(--surface-border)",fontWeight:"600",fontSize:"0.85rem",whiteSpace:"nowrap"}}>
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {error&&<div style={{background:"rgba(239,68,68,0.12)",border:"1px solid var(--danger)",color:"var(--danger)",padding:"12px 16px",borderRadius:"8px",marginBottom:"16px"}}>{error}</div>}

      {/* Summary chips */}
      <div className="glass-panel" style={{padding:"20px",marginBottom:"20px"}}>
        <div style={{display:"flex",alignItems:"center",gap:"8px",marginBottom:"16px"}}>
          <FileBarChart size={18} color="var(--secondary)"/>
          <h3 style={{fontSize:"1.1rem",fontWeight:"600",margin:0}}>{data?.title||"Report"}</h3>
        </div>
        <div style={{display:"flex",gap:"16px",flexWrap:"wrap"}}>
          {Object.entries(summary).map(([k,v])=>(
            <div key={k} className="glass-card" style={{padding:"12px 18px",minWidth:"130px"}}>
              <div className="text-muted text-sm" style={{fontSize:"0.72rem",textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:"6px",fontWeight:"600"}}>{k}</div>
              <div style={{fontSize:"1.4rem",fontWeight:"700",color:"var(--primary)"}}>{fmtNum(v)}</div>
            </div>
          ))}
          {Object.keys(summary).length===0&&<span className="text-muted text-sm">No summary for this report.</span>}
        </div>
      </div>

      {/* Charts */}
      {!loading&&!error&&<ReportChart tab={tab} rows={rows}/>}

      {/* Table */}
      <div className="glass-panel" style={{flexGrow:1,overflow:"hidden",display:"flex",flexDirection:"column"}}>
        <div style={{overflow:"auto",flexGrow:1}}>
          {loading?(
            <div style={{padding:"60px",textAlign:"center",color:"var(--text-secondary)"}}>
              <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:"12px"}}>
                <div style={{width:"32px",height:"32px",borderRadius:"50%",border:"3px solid rgba(212,175,55,0.2)",borderTopColor:"var(--gold)",animation:"spin 0.8s linear infinite"}}/>
                <span>Loading…</span>
              </div>
            </div>
          ):rows.length===0?(
            <div style={{padding:"60px",textAlign:"center",color:"var(--text-secondary)"}}>No records for this range.</div>
          ):(
            <table style={{width:"100%",borderCollapse:"collapse",minWidth:"600px"}}>
              <thead>
                <tr style={{textAlign:"left",color:"var(--text-secondary)",fontSize:"0.82rem",borderBottom:"1px solid var(--surface-border)",background:"rgba(15,23,42,0.4)"}}>
                  {columns.map(c=><th key={c} style={{padding:"12px 16px",fontWeight:"600",letterSpacing:"0.03em"}}>{c}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map((row,ri)=>(
                  <tr key={ri} style={{borderBottom:"1px solid rgba(255,255,255,0.04)",transition:"background 0.15s"}} onMouseEnter={e=>e.currentTarget.style.background="rgba(212,175,55,0.04)"} onMouseLeave={e=>e.currentTarget.style.background=""}>
                    {columns.map((c,ci)=>(
                      <td key={c} style={{padding:"10px 16px",fontSize:"0.875rem"}}>{String(row[Object.keys(row)[ci]]??"")||"—"}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

export default Reports;

import { useState, useEffect, useRef, useCallback } from "react";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";

// ─── DATA ────────────────────────────────────────────────────────────────────

const SHARE_TOKEN = "TuFAJi8LsRthSpL53koRc6B7yPjym1TVuoffS7tFNCdhP3Xz/YjpTmyuZUCQVgh4N4wmH+scunQB3YUvlvuiIkLsBTS5ZfykrMnTztMZKblvIdGfEFyBYsHyC5HlqH+I";

function makeCurve() {
  return Array.from({ length: 24 }, (_, h) => {
    const sun = h >= 5 && h <= 20 ? Math.max(0, Math.sin(((h - 5) / 15) * Math.PI) * 92 + (Math.random() - 0.5) * 5) : 0;
    const load = 18 + Math.random() * 22 + (h >= 8 && h <= 18 ? 18 : 0);
    const batt = sun > load + 5 ? 8.2 : sun < load - 8 ? -6.4 : 0;
    return { h: `${String(h).padStart(2,"0")}:00`, solar: +sun.toFixed(1), load: +load.toFixed(1), battery: +batt.toFixed(1), grid: +(load - sun - batt).toFixed(1) };
  });
}

function makeWeek() {
  return ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(d => ({
    d, yield: +(260 + Math.random()*130).toFixed(0), load: +(180+Math.random()*90).toFixed(0)
  }));
}

const PLANT = {
  name: "Ankara Güneş Santrali", loc: "Çankaya, Ankara", capacity: "120 kWp",
  since: "Mar 2022", id: "PS-1234567", type: "C&I Rooftop",
  p_solar: 68.4, p_load: 49.2, p_batt: 8.2, p_grid: -11.4,
  soc: 74, pr: 83.1, irr: 842, temp: 28,
  e_today: 107.4, e_month: "3 140", e_year: "34 820", e_total: "198 450",
  co2: "48.6 t", coal: "19.4 t", selfuse: 71, status: "online",
};

const DEVICES = [
  { id:"SG50CX-1", name:"Inverter 1",   model:"SG50CX",   type:"inverter", power:"34.8 kW", stat:"online",   val:"98.3%",  label:"Efficiency" },
  { id:"SG50CX-2", name:"Inverter 2",   model:"SG50CX",   type:"inverter", power:"33.6 kW", stat:"online",   val:"97.9%",  label:"Efficiency" },
  { id:"SBR128-1", name:"Battery Pack", model:"SBR128",   type:"battery",  power:"+8.2 kW", stat:"charging", val:"74%",    label:"SOC" },
  { id:"WN-S",     name:"Data Logger",  model:"WiNet-S",  type:"logger",   power:"—",       stat:"online",   val:"99.9%",  label:"Uptime" },
  { id:"DTSD-01",  name:"Smart Meter",  model:"DTSD1352", type:"meter",    power:"−11.4 kW",stat:"online",   val:"Class 1",label:"Accuracy" },
];

// ─── STYLES ──────────────────────────────────────────────────────────────────

const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap');
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  :root {
    --bg:       #050810;
    --bg1:      #080d1a;
    --bg2:      #0c1220;
    --border:   rgba(255,255,255,0.06);
    --border2:  rgba(255,255,255,0.1);
    --glass:    rgba(255,255,255,0.03);
    --glass2:   rgba(255,255,255,0.06);
    --amber:    #f59e0b;
    --amber2:   #fbbf24;
    --amber3:   #fde68a;
    --green:    #10b981;
    --blue:     #3b82f6;
    --purple:   #8b5cf6;
    --red:      #ef4444;
    --text:     #f1f5f9;
    --text2:    #94a3b8;
    --text3:    #475569;
    --font:     'Plus Jakarta Sans', sans-serif;
    --mono:     'JetBrains Mono', monospace;
  }
  body { background: var(--bg); color: var(--text); font-family: var(--font); overflow-x: hidden; }
  ::-webkit-scrollbar { width: 4px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 99px; }
  button { cursor: pointer; font-family: var(--font); }
  button:focus { outline: none; }

  /* Animations */
  @keyframes fadeUp   { from { opacity:0; transform:translateY(16px); } to { opacity:1; transform:none; } }
  @keyframes fadeIn   { from { opacity:0; } to { opacity:1; } }
  @keyframes scaleIn  { from { opacity:0; transform:scale(0.95); } to { opacity:1; transform:scale(1); } }
  @keyframes glow     { 0%,100% { opacity:.6; } 50% { opacity:1; } }
  @keyframes spin     { to { transform: rotate(360deg); } }
  @keyframes pulse    { 0%,100% { transform:scale(1);   opacity:1; }  50% { transform:scale(.88); opacity:.5; } }
  @keyframes shimmer  { 0% { background-position: -200% center; } 100% { background-position: 200% center; } }
  @keyframes float    { 0%,100% { transform:translateY(0); } 50% { transform:translateY(-6px); } }
  @keyframes orbit    { from { transform:rotate(0deg) translateX(38px) rotate(0deg); } to { transform:rotate(360deg) translateX(38px) rotate(-360deg); } }

  .fade-up   { animation: fadeUp  .4s cubic-bezier(.16,1,.3,1) both; }
  .fade-in   { animation: fadeIn  .3s ease both; }
  .scale-in  { animation: scaleIn .35s cubic-bezier(.16,1,.3,1) both; }

  /* Glass card */
  .glass {
    background: var(--glass);
    border: 1px solid var(--border);
    backdrop-filter: blur(20px);
    -webkit-backdrop-filter: blur(20px);
  }
  .glass:hover { border-color: var(--border2); }

  /* Glowing border on hover */
  .glow-hover { transition: box-shadow .3s, border-color .3s; }
  .glow-hover:hover { box-shadow: 0 0 0 1px rgba(245,158,11,.25), 0 8px 32px rgba(245,158,11,.08); border-color: rgba(245,158,11,.3) !important; }

  /* Nav item */
  .nav-item { transition: all .2s; border-radius: 10px; }
  .nav-item:hover { background: var(--glass2); }
  .nav-item.active { background: rgba(245,158,11,.12); }

  /* Shimmer text */
  .shimmer-text {
    background: linear-gradient(90deg, var(--amber) 0%, var(--amber3) 40%, var(--amber) 60%, var(--amber2) 100%);
    background-size: 200% auto;
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
    animation: shimmer 3s linear infinite;
  }

  /* Custom recharts tooltip */
  .recharts-tooltip-wrapper { filter: none !important; }
`;

// ─── HELPERS ─────────────────────────────────────────────────────────────────

const fmt = (v, d = 1) => v == null ? "—" : typeof v === "number" ? v.toFixed(d) : v;

function useInterval(cb, ms) {
  const ref = useRef(cb);
  useEffect(() => { ref.current = cb; }, [cb]);
  useEffect(() => {
    if (!ms) return;
    const id = setInterval(() => ref.current(), ms);
    return () => clearInterval(id);
  }, [ms]);
}

// ─── MICRO COMPONENTS ────────────────────────────────────────────────────────

function Orb({ size=400, x="-10%", y="-20%", color="#f59e0b", opacity=0.12 }) {
  return (
    <div style={{ position:"fixed", left:x, top:y, width:size, height:size, borderRadius:"50%",
      background:`radial-gradient(circle, ${color} 0%, transparent 70%)`, opacity, pointerEvents:"none", zIndex:0 }} />
  );
}

function StatusPill({ status }) {
  const map = { online:["#10b981","Online"], charging:["#f59e0b","Charging"], offline:["#ef4444","Offline"], warning:["#f59e0b","Warning"] };
  const [color, label] = map[status] || ["#64748b", status];
  return (
    <div style={{ display:"inline-flex", alignItems:"center", gap:5, background:`${color}18`, border:`1px solid ${color}40`, borderRadius:99, padding:"3px 10px" }}>
      <span style={{ width:5, height:5, borderRadius:"50%", background:color, animation:"pulse 2s ease-in-out infinite", display:"block" }} />
      <span style={{ fontSize:10, fontWeight:700, color, letterSpacing:"0.04em" }}>{label}</span>
    </div>
  );
}

function Ring({ pct, size=80, stroke=6, color="#f59e0b", label, sub }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const dash = (pct / 100) * circ;
  return (
    <div style={{ position:"relative", width:size, height:size }}>
      <svg width={size} height={size} style={{ transform:"rotate(-90deg)" }}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={stroke} />
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={stroke}
          strokeDasharray={`${dash} ${circ - dash}`} strokeLinecap="round"
          style={{ transition:"stroke-dasharray 1s cubic-bezier(.16,1,.3,1)", filter:`drop-shadow(0 0 6px ${color}88)` }} />
      </svg>
      <div style={{ position:"absolute", inset:0, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center" }}>
        <span style={{ fontSize:16, fontWeight:800, color }}>{label}</span>
        {sub && <span style={{ fontSize:9, color:"#475569", marginTop:1 }}>{sub}</span>}
      </div>
    </div>
  );
}

function Sparkline({ data, color="#f59e0b", height=40 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top:2, right:0, bottom:0, left:0 }}>
        <defs>
          <linearGradient id={`sk${color.replace("#","")}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%"  stopColor={color} stopOpacity={0.25} />
            <stop offset="95%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <Area type="monotone" dataKey="solar" stroke={color} strokeWidth={1.5}
          fill={`url(#sk${color.replace("#","")})`} dot={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background:"rgba(8,13,26,0.95)", border:"1px solid rgba(255,255,255,0.1)", borderRadius:10, padding:"10px 14px", backdropFilter:"blur(20px)" }}>
      <div style={{ fontSize:10, color:"#64748b", fontWeight:600, marginBottom:6, fontFamily:"var(--mono)" }}>{label}</div>
      {payload.map(p => (
        <div key={p.name} style={{ fontSize:11, fontWeight:600, color:p.color, marginBottom:2 }}>
          {p.name} <span style={{ color:"#f1f5f9" }}>{p.value} kW</span>
        </div>
      ))}
    </div>
  );
};

// ─── FLOW VISUALIZATION ───────────────────────────────────────────────────────

function FlowViz({ solar, load, batt, grid, soc }) {
  const nodes = [
    { key:"solar", icon:"☀", label:"Solar",   val:`${fmt(solar)} kW`, color:"#f59e0b", x:50,  y:25 },
    { key:"load",  icon:"⌂", label:"Load",    val:`${fmt(load)} kW`,  color:"#8b5cf6", x:50,  y:75 },
    { key:"batt",  icon:"▣", label:"Battery", val:`${soc}%`,          color:"#10b981", x:15,  y:50 },
    { key:"grid",  icon:"~", label:"Grid",    val:`${fmt(Math.abs(grid))} kW`, color:"#3b82f6", x:85, y:50 },
  ];
  // arrows: from center (50,50) to each node
  return (
    <div style={{ position:"relative", height:180 }}>
      <svg style={{ position:"absolute", inset:0, width:"100%", height:"100%" }} viewBox="0 0 100 100" preserveAspectRatio="none">
        <defs>
          {nodes.map(nd => (
            <marker key={nd.key} id={`a${nd.key}`} markerWidth="4" markerHeight="4" refX="2" refY="2" orient="auto">
              <path d="M0,0 L4,2 L0,4 z" fill={nd.color} opacity="0.7" />
            </marker>
          ))}
        </defs>
        {nodes.map(nd => (
          <line key={nd.key}
            x1="50" y1="50" x2={nd.x} y2={nd.y}
            stroke={nd.color} strokeWidth="0.6" opacity="0.4"
            strokeDasharray={nd.key === "grid" && grid > 0 ? "2,1" : "none"}
            markerEnd={`url(#a${nd.key})`}
          />
        ))}
        {/* pulsing center */}
        <circle cx="50" cy="50" r="5" fill="rgba(245,158,11,0.1)" stroke="rgba(245,158,11,0.3)" strokeWidth="0.5" />
        <circle cx="50" cy="50" r="2.5" fill="#f59e0b" opacity="0.9" />
      </svg>
      {/* Node labels */}
      {nodes.map(nd => (
        <div key={nd.key} style={{ position:"absolute",
          left:`${nd.x}%`, top:`${nd.y}%`,
          transform:"translate(-50%,-50%)",
          textAlign:"center", pointerEvents:"none" }}>
          <div style={{ width:36, height:36, borderRadius:10, background:`${nd.color}18`, border:`1px solid ${nd.color}40`, display:"flex", alignItems:"center", justifyContent:"center", margin:"0 auto 4px", fontSize:14 }}>
            {nd.icon === "☀" ? "☀️" : nd.icon === "⌂" ? "🏠" : nd.icon === "▣" ? "🔋" : "⚡"}
          </div>
          <div style={{ fontSize:11, fontWeight:700, color:nd.color }}>{nd.val}</div>
          <div style={{ fontSize:8, color:"#475569" }}>{nd.label}</div>
        </div>
      ))}
    </div>
  );
}

// ─── BENTO CARD ──────────────────────────────────────────────────────────────

function BCard({ children, style={}, className="", onClick }) {
  return (
    <div className={`glass glow-hover ${className}`}
      onClick={onClick}
      style={{ borderRadius:16, overflow:"hidden", position:"relative", ...style }}>
      {children}
    </div>
  );
}

// ─── SECTIONS ─────────────────────────────────────────────────────────────────

function Overview({ plant, curve }) {
  const sparkData = curve.slice(5, 21);

  return (
    <div style={{ display:"grid", gridTemplateColumns:"repeat(12, 1fr)", gap:12, animation:"fadeUp .4s both" }}>

      {/* Live power — hero card */}
      <BCard style={{ gridColumn:"span 4", gridRow:"span 2", padding:24, background:"linear-gradient(135deg,rgba(245,158,11,0.12) 0%,rgba(5,8,16,0.8) 100%)" }}>
        <div style={{ display:"flex", flexDirection:"column", height:"100%", justifyContent:"space-between" }}>
          <div>
            <div style={{ fontSize:10, fontWeight:700, color:"#f59e0b", letterSpacing:"0.1em", textTransform:"uppercase", marginBottom:12 }}>Live Power</div>
            <div style={{ fontSize:56, fontWeight:800, color:"#fff", lineHeight:1, letterSpacing:"-0.03em" }}>
              {fmt(plant.p_solar, 1)}
              <span style={{ fontSize:20, fontWeight:500, color:"#f59e0b", marginLeft:6 }}>kW</span>
            </div>
            <div style={{ fontSize:12, color:"#64748b", marginTop:8 }}>DC → AC conversion</div>
          </div>
          <div>
            <div style={{ marginBottom:10 }}>
              <Sparkline data={sparkData} color="#f59e0b" height={50} />
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8 }}>
              {[
                { l:"Load",    v:`${fmt(plant.p_load)} kW`,  c:"#8b5cf6" },
                { l:"Grid",    v:`${fmt(Math.abs(plant.p_grid))} kW`, c:"#3b82f6" },
                { l:"Battery", v:`${fmt(plant.p_batt)} kW`,  c:"#10b981" },
                { l:"PR",      v:`${fmt(plant.pr)}%`,        c:"#f59e0b" },
              ].map(({ l, v, c }) => (
                <div key={l} style={{ background:"rgba(255,255,255,0.04)", borderRadius:8, padding:"8px 10px" }}>
                  <div style={{ fontSize:8, color:"#475569", marginBottom:2 }}>{l.toUpperCase()}</div>
                  <div style={{ fontSize:13, fontWeight:700, color:c }}>{v}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </BCard>

      {/* Today yield */}
      <BCard style={{ gridColumn:"span 2", padding:20 }}>
        <div style={{ fontSize:9, color:"#475569", fontWeight:700, letterSpacing:"0.1em", textTransform:"uppercase", marginBottom:10 }}>Today</div>
        <div style={{ fontSize:32, fontWeight:800, color:"#f1f5f9", letterSpacing:"-0.02em" }}>{fmt(plant.e_today, 1)}</div>
        <div style={{ fontSize:11, color:"#f59e0b", fontWeight:600, marginTop:2 }}>kWh</div>
        <div style={{ marginTop:12, height:2, background:"rgba(255,255,255,0.06)", borderRadius:99 }}>
          <div style={{ height:2, width:"68%", background:"linear-gradient(90deg,#f59e0b,#fbbf24)", borderRadius:99 }} />
        </div>
        <div style={{ fontSize:9, color:"#475569", marginTop:5 }}>68% of daily target</div>
      </BCard>

      {/* Battery SOC */}
      <BCard style={{ gridColumn:"span 2", padding:20, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:8 }}>
        <Ring pct={plant.soc} size={90} color="#10b981" label={`${plant.soc}%`} sub="SOC" />
        <div style={{ fontSize:10, color:"#10b981", fontWeight:700 }}>
          {plant.p_batt > 0 ? `↑ Charging ${fmt(plant.p_batt)} kW` : `↓ Discharging ${fmt(Math.abs(plant.p_batt))} kW`}
        </div>
      </BCard>

      {/* Self-use */}
      <BCard style={{ gridColumn:"span 2", padding:20, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:8 }}>
        <Ring pct={plant.selfuse} size={90} color="#8b5cf6" label={`${plant.selfuse}%`} sub="Self-use" />
        <div style={{ fontSize:10, color:"#64748b", textAlign:"center" }}>
          {100 - plant.selfuse}% exported to grid
        </div>
      </BCard>

      {/* CO2 */}
      <BCard style={{ gridColumn:"span 2", padding:20 }}>
        <div style={{ fontSize:9, color:"#475569", fontWeight:700, letterSpacing:"0.1em", textTransform:"uppercase", marginBottom:10 }}>CO₂ Avoided</div>
        <div style={{ fontSize:28, fontWeight:800, color:"#10b981", letterSpacing:"-0.02em" }}>{plant.co2}</div>
        <div style={{ fontSize:10, color:"#475569", marginTop:6 }}>Lifetime reduction</div>
        <div style={{ marginTop:14, fontSize:9, color:"#10b981", background:"rgba(16,185,129,0.1)", borderRadius:6, padding:"4px 8px", display:"inline-block" }}>
          ≈ {plant.coal} coal saved
        </div>
      </BCard>

      {/* Energy flow */}
      <BCard style={{ gridColumn:"span 6", padding:24 }}>
        <div style={{ fontSize:10, fontWeight:700, color:"#94a3b8", letterSpacing:"0.1em", textTransform:"uppercase", marginBottom:16 }}>Energy Flow</div>
        <FlowViz solar={plant.p_solar} load={plant.p_load} batt={plant.p_batt} grid={plant.p_grid} soc={plant.soc} />
      </BCard>

      {/* Plant info */}
      <BCard style={{ gridColumn:"span 6", padding:24 }}>
        <div style={{ fontSize:10, fontWeight:700, color:"#94a3b8", letterSpacing:"0.1em", textTransform:"uppercase", marginBottom:16 }}>Plant Info</div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:0 }}>
          {[
            ["Plant ID",    plant.id,       "#f59e0b"],
            ["Type",        plant.type,     "#f1f5f9"],
            ["Capacity",    plant.capacity, "#f1f5f9"],
            ["Online Since",plant.since,    "#f1f5f9"],
            ["Irradiance",  `${plant.irr} W/m²`, "#fbbf24"],
            ["Temperature", `${plant.temp}°C`,    "#f1f5f9"],
            ["Total Yield", `${plant.e_total} kWh`, "#10b981"],
            ["Annual Yield",`${plant.e_year} kWh`, "#f1f5f9"],
          ].map(([k, v, c]) => (
            <div key={k} style={{ padding:"10px 0", borderBottom:"1px solid rgba(255,255,255,0.04)", display:"flex", justifyContent:"space-between", paddingRight:8 }}>
              <span style={{ fontSize:11, color:"#475569" }}>{k}</span>
              <span style={{ fontSize:11, fontWeight:700, color:c }}>{v}</span>
            </div>
          ))}
        </div>
      </BCard>

    </div>
  );
}

// ─── ENERGY TAB ───────────────────────────────────────────────────────────────

function EnergyTab({ curve, weekly }) {
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:12, animation:"fadeUp .4s both" }}>

      <BCard style={{ padding:24 }}>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:20 }}>
          <div>
            <div style={{ fontSize:14, fontWeight:800, color:"#f1f5f9" }}>Power Curve</div>
            <div style={{ fontSize:10, color:"#475569", marginTop:2 }}>Today — hourly generation vs load</div>
          </div>
          <div style={{ display:"flex", gap:16 }}>
            {[["Solar","#f59e0b"],["Load","#8b5cf6"],["Grid","#3b82f6"],["Battery","#10b981"]].map(([l,c]) => (
              <div key={l} style={{ display:"flex", alignItems:"center", gap:5, fontSize:10, color:"#64748b" }}>
                <div style={{ width:20, height:2, background:c, borderRadius:99 }} />{l}
              </div>
            ))}
          </div>
        </div>
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart data={curve} margin={{ top:5, right:10, bottom:0, left:-20 }}>
            <defs>
              {[["solar","#f59e0b"],["load","#8b5cf6"],["grid","#3b82f6"],["battery","#10b981"]].map(([k,c]) => (
                <linearGradient key={k} id={`ag${k}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor={c} stopOpacity={0.2} />
                  <stop offset="95%" stopColor={c} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>
            <XAxis dataKey="h" stroke="transparent" tick={{ fontSize:9, fill:"#334155", fontFamily:"var(--mono)" }} />
            <YAxis stroke="transparent" tick={{ fontSize:9, fill:"#334155" }} />
            <Tooltip content={<ChartTooltip />} />
            <Area type="monotone" dataKey="solar"   name="Solar"   stroke="#f59e0b" fill="url(#agsolar)"   strokeWidth={2} dot={false} />
            <Area type="monotone" dataKey="load"    name="Load"    stroke="#8b5cf6" fill="url(#agload)"    strokeWidth={2} dot={false} />
            <Area type="monotone" dataKey="grid"    name="Grid"    stroke="#3b82f6" fill="url(#aggrid)"    strokeWidth={1.5} dot={false} strokeDasharray="4 2" />
            <Area type="monotone" dataKey="battery" name="Battery" stroke="#10b981" fill="url(#agbattery)" strokeWidth={1.5} dot={false} strokeDasharray="2 2" />
          </AreaChart>
        </ResponsiveContainer>
      </BCard>

      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
        <BCard style={{ padding:24 }}>
          <div style={{ fontSize:14, fontWeight:800, color:"#f1f5f9", marginBottom:4 }}>Weekly Yield</div>
          <div style={{ fontSize:10, color:"#475569", marginBottom:16 }}>kWh per day</div>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={weekly} barGap={4} margin={{ top:0, right:0, bottom:0, left:-20 }}>
              <XAxis dataKey="d" stroke="transparent" tick={{ fontSize:9, fill:"#334155" }} />
              <YAxis stroke="transparent" tick={{ fontSize:9, fill:"#334155" }} />
              <Tooltip contentStyle={{ background:"rgba(8,13,26,0.95)", border:"1px solid rgba(255,255,255,0.1)", borderRadius:10, fontSize:10 }} />
              <Bar dataKey="yield" name="Yield" fill="#f59e0b" radius={[4,4,0,0]} opacity={0.85} />
              <Bar dataKey="load"  name="Load"  fill="#8b5cf6" radius={[4,4,0,0]} opacity={0.6}  />
            </BarChart>
          </ResponsiveContainer>
        </BCard>

        <BCard style={{ padding:24 }}>
          <div style={{ fontSize:14, fontWeight:800, color:"#f1f5f9", marginBottom:20 }}>Energy Balance</div>
          {[
            { icon:"☀️", l:"Generated Today",    v:"107.4 kWh", c:"#f59e0b",  bar:100 },
            { icon:"🏠", l:"Self-Consumed",       v:"76.3 kWh",  c:"#8b5cf6",  bar:71  },
            { icon:"⚡", l:"Exported to Grid",    v:"31.1 kWh",  c:"#3b82f6",  bar:29  },
            { icon:"🔋", l:"Battery Charged",     v:"22.3 kWh",  c:"#10b981",  bar:42  },
          ].map(({ icon, l, v, c, bar }) => (
            <div key={l} style={{ marginBottom:14 }}>
              <div style={{ display:"flex", justifyContent:"space-between", marginBottom:6 }}>
                <span style={{ fontSize:11, color:"#64748b" }}>{icon} {l}</span>
                <span style={{ fontSize:12, fontWeight:700, color:c }}>{v}</span>
              </div>
              <div style={{ height:3, background:"rgba(255,255,255,0.05)", borderRadius:99 }}>
                <div style={{ height:3, width:`${bar}%`, background:c, borderRadius:99, boxShadow:`0 0 8px ${c}66`, transition:"width 1s cubic-bezier(.16,1,.3,1)" }} />
              </div>
            </div>
          ))}
        </BCard>
      </div>
    </div>
  );
}

// ─── DEVICES TAB ─────────────────────────────────────────────────────────────

function DevicesTab() {
  const icons = { inverter:"🔆", battery:"🔋", logger:"📡", meter:"⚡" };
  const colors = { inverter:"#f59e0b", battery:"#10b981", logger:"#3b82f6", meter:"#8b5cf6" };

  return (
    <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(280px,1fr))", gap:12, animation:"fadeUp .4s both" }}>
      {DEVICES.map((d, i) => {
        const c = colors[d.type];
        return (
          <BCard key={d.id} style={{ padding:22, animationDelay:`${i*0.05}s` }} className="fade-up">
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:16 }}>
              <div style={{ width:44, height:44, borderRadius:12, background:`${c}18`, border:`1px solid ${c}30`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:22 }}>
                {icons[d.type]}
              </div>
              <StatusPill status={d.stat} />
            </div>
            <div style={{ fontSize:15, fontWeight:800, color:"#f1f5f9", marginBottom:2 }}>{d.name}</div>
            <div style={{ fontSize:10, color:"#475569", marginBottom:16 }}>{d.model} · {d.id}</div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8 }}>
              <div style={{ background:"rgba(255,255,255,0.04)", borderRadius:8, padding:"10px 12px" }}>
                <div style={{ fontSize:8, color:"#334155", marginBottom:4, fontWeight:700, letterSpacing:"0.08em" }}>POWER</div>
                <div style={{ fontSize:16, fontWeight:800, color:c }}>{d.power}</div>
              </div>
              <div style={{ background:"rgba(255,255,255,0.04)", borderRadius:8, padding:"10px 12px" }}>
                <div style={{ fontSize:8, color:"#334155", marginBottom:4, fontWeight:700, letterSpacing:"0.08em" }}>{d.label.toUpperCase()}</div>
                <div style={{ fontSize:16, fontWeight:800, color:"#f1f5f9" }}>{d.val}</div>
              </div>
            </div>
          </BCard>
        );
      })}
    </div>
  );
}

// ─── API EXPLORER TAB ─────────────────────────────────────────────────────────

function ApiTab({ token }) {
  const [ep, setEp] = useState("v1/powerStationService/queryPowerStationList");
  const [body, setBody] = useState(`{\n  "page_size": 10,\n  "cur_page": 1\n}`);
  const [resp, setResp] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const PRESETS = [
    { l:"Plant List",    e:"v1/powerStationService/queryPowerStationList",      b:`{\n  "page_size": 10,\n  "cur_page": 1\n}` },
    { l:"Plant Info",    e:"v1/powerStationService/getPowerStationInfo",        b:`{\n  "ps_id": "1234567"\n}` },
    { l:"Realtime KPI",  e:"v1/powerStationService/queryPowerStationRealKpi",   b:`{\n  "ps_id": "1234567"\n}` },
    { l:"Device List",   e:"v1/devService/queryDeviceList",                     b:`{\n  "ps_id": "1234567",\n  "page_size": 50,\n  "cur_page": 1\n}` },
    { l:"History",       e:"v1/powerStationService/queryMutiPointDataList",     b:`{\n  "ps_key_list": "1234567_11_0_0",\n  "points": "p83021,p83022",\n  "start_time_stamp": "20240101000000",\n  "end_time_stamp": "20240101235959",\n  "minute_interval": "60"\n}` },
    { l:"Fault Status",  e:"v1/devService/queryDeviceRealKpiWithFaultStatus",   b:`{\n  "device_type": 1,\n  "ps_id": "1234567"\n}` },
    { l:"Alarm List",    e:"v1/powerStationService/queryAlarmList",             b:`{\n  "ps_id": "1234567",\n  "page_size": 10,\n  "cur_page": 1\n}` },
  ];

  const run = async () => {
    setBusy(true); setErr(""); setResp(null);
    try {
      const parsed = JSON.parse(body);
      const res = await fetch(`https://gateway.isolarcloud.eu/openapi/service/${ep}`, {
        method:"POST",
        headers:{ "Content-Type":"application/json", "x-access-key":"93D72E60331ABDCDC7B39ADC2D1F32B3" },
        body: JSON.stringify({ appkey:"93D72E60331ABDCDC7B39ADC2D1F32B3", token, lang:"_en_US", ...parsed }),
      });
      setResp(await res.json());
    } catch(e) { setErr(e.message); }
    finally { setBusy(false); }
  };

  const inp = { width:"100%", background:"rgba(255,255,255,0.03)", border:"1px solid rgba(255,255,255,0.06)", borderRadius:10, padding:"10px 14px", color:"#f1f5f9", fontFamily:"var(--mono)", fontSize:11, outline:"none", resize:"vertical" };

  return (
    <div style={{ animation:"fadeUp .4s both" }}>
      <BCard style={{ padding:24 }}>
        <div style={{ fontSize:14, fontWeight:800, color:"#f1f5f9", marginBottom:6 }}>API Explorer</div>
        <div style={{ fontSize:10, color:"#475569", marginBottom:20 }}>Live requests to <span style={{ color:"#3b82f6" }}>gateway.isolarcloud.eu</span> · Token pre-filled</div>

        {/* Presets */}
        <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginBottom:20 }}>
          {PRESETS.map(p => (
            <button key={p.l} onClick={() => { setEp(p.e); setBody(p.b); }}
              style={{ background:"rgba(255,255,255,0.04)", border:"1px solid rgba(255,255,255,0.08)", borderRadius:8, padding:"5px 12px", color:"#94a3b8", fontSize:10, fontWeight:600, transition:"all .2s" }}
              onMouseEnter={e => { e.currentTarget.style.background="rgba(245,158,11,0.1)"; e.currentTarget.style.color="#f59e0b"; e.currentTarget.style.borderColor="rgba(245,158,11,0.3)"; }}
              onMouseLeave={e => { e.currentTarget.style.background="rgba(255,255,255,0.04)"; e.currentTarget.style.color="#94a3b8"; e.currentTarget.style.borderColor="rgba(255,255,255,0.08)"; }}>
              {p.l}
            </button>
          ))}
        </div>

        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
          <div>
            <div style={{ fontSize:9, color:"#334155", fontWeight:700, letterSpacing:"0.1em", marginBottom:6 }}>ENDPOINT</div>
            <input value={ep} onChange={e => setEp(e.target.value)} style={{ ...inp, resize:"none", color:"#f59e0b", marginBottom:12 }} />
            <div style={{ fontSize:9, color:"#334155", fontWeight:700, letterSpacing:"0.1em", marginBottom:6 }}>REQUEST BODY</div>
            <textarea value={body} onChange={e => setBody(e.target.value)} rows={9} style={inp} />
            <button onClick={run} disabled={busy}
              style={{ marginTop:12, padding:"10px 24px", borderRadius:10, border:"none", background: busy ? "rgba(255,255,255,0.06)" : "linear-gradient(135deg,#d97706,#f59e0b)", color: busy ? "#475569" : "#050810", fontSize:11, fontWeight:800, letterSpacing:"0.05em", transition:"all .2s" }}>
              {busy ? "● SENDING…" : "▶ SEND REQUEST"}
            </button>
          </div>
          <div>
            <div style={{ fontSize:9, color:"#334155", fontWeight:700, letterSpacing:"0.1em", marginBottom:6 }}>RESPONSE</div>
            {err && <div style={{ background:"rgba(239,68,68,0.1)", border:"1px solid rgba(239,68,68,0.3)", borderRadius:8, padding:"8px 12px", color:"#fca5a5", fontSize:10, fontFamily:"var(--mono)", marginBottom:8 }}>⚠ {err}</div>}
            <pre style={{ background:"rgba(0,0,0,0.3)", border:"1px solid rgba(255,255,255,0.06)", borderRadius:10, padding:14, color:"#60a5fa", fontFamily:"var(--mono)", fontSize:10, minHeight:280, overflowY:"auto", maxHeight:360, whiteSpace:"pre-wrap", wordBreak:"break-all", lineHeight:1.6 }}>
{resp ? JSON.stringify(resp, null, 2) : `// Token pre-loaded from shared URL\n// ${SHARE_TOKEN.slice(0,32)}…\n\n// Select a preset endpoint above\n// or type your own, then click\n// ▶ SEND REQUEST\n\n// EU Gateway:\n// gateway.isolarcloud.eu`}
            </pre>
          </div>
        </div>
      </BCard>
    </div>
  );
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────

const TABS = [
  { k:"overview", l:"Overview" },
  { k:"energy",   l:"Energy"   },
  { k:"devices",  l:"Devices"  },
  { k:"api",      l:"API"      },
];

export default function App() {
  const [tab, setTab]     = useState("overview");
  const [plant, setPlant] = useState(PLANT);
  const [curve, setCurve] = useState(makeCurve);
  const [weekly]          = useState(makeWeek);
  const [now, setNow]     = useState(new Date());

  useInterval(() => setNow(new Date()), 1000);

  // Live jitter for demo feel
  useInterval(() => {
    setPlant(p => ({
      ...p,
      p_solar: Math.max(0,  +(p.p_solar  + (Math.random()-.5)*1.5).toFixed(1)),
      p_load:  Math.max(10, +(p.p_load   + (Math.random()-.5)*.8).toFixed(1)),
      p_batt:  +(p.p_batt  + (Math.random()-.5)*.3).toFixed(1),
      soc:     Math.min(100, Math.max(0, p.soc + (Math.random() > .6 ? 1 : 0))),
    }));
  }, 3000);

  return (
    <>
      <style>{CSS}</style>

      {/* Background orbs */}
      <Orb size={600} x="-15%" y="-25%" color="#f59e0b" opacity={0.07} />
      <Orb size={500} x="60%"  y="40%"  color="#3b82f6" opacity={0.05} />
      <Orb size={400} x="80%"  y="-10%" color="#8b5cf6" opacity={0.04} />

      <div style={{ position:"relative", zIndex:1, minHeight:"100vh" }}>

        {/* ── Sidebar + main layout ── */}
        <div style={{ display:"flex", minHeight:"100vh" }}>

          {/* Sidebar */}
          <div style={{ width:220, flexShrink:0, background:"rgba(8,13,26,0.7)", borderRight:"1px solid rgba(255,255,255,0.05)", backdropFilter:"blur(20px)", display:"flex", flexDirection:"column", padding:"20px 12px", position:"sticky", top:0, height:"100vh" }}>

            {/* Brand */}
            <div style={{ padding:"8px 10px 24px" }}>
              <div style={{ fontSize:20, marginBottom:6, filter:"drop-shadow(0 0 12px rgba(245,158,11,0.6))", animation:"float 4s ease-in-out infinite" }}>☀️</div>
              <div style={{ fontSize:15, fontWeight:900, letterSpacing:"-0.02em" }} className="shimmer-text">iSolarCloud</div>
              <div style={{ fontSize:8, color:"#334155", letterSpacing:"0.15em", marginTop:2 }}>MONITORING CONSOLE</div>
            </div>

            {/* Plant card */}
            <div style={{ background:"rgba(245,158,11,0.08)", border:"1px solid rgba(245,158,11,0.15)", borderRadius:12, padding:"12px 14px", marginBottom:20 }}>
              <div style={{ fontSize:11, fontWeight:800, color:"#f1f5f9", marginBottom:2 }}>{plant.name}</div>
              <div style={{ fontSize:9, color:"#475569", marginBottom:8 }}>{plant.loc}</div>
              <StatusPill status={plant.status} />
            </div>

            {/* Nav */}
            <nav style={{ display:"flex", flexDirection:"column", gap:2, flex:1 }}>
              {TABS.map(({ k, l }) => (
                <button key={k} onClick={() => setTab(k)}
                  className={`nav-item ${tab===k?"active":""}`}
                  style={{ padding:"10px 14px", border:"none", background:"none", color: tab===k ? "#f59e0b" : "#475569", fontSize:12, fontWeight:700, textAlign:"left", letterSpacing:"0.02em", transition:"all .2s", display:"flex", alignItems:"center", gap:10 }}>
                  <span style={{ fontSize:14 }}>
                    {k==="overview"?"◈":k==="energy"?"◉":k==="devices"?"◫":"◌"}
                  </span>
                  {l}
                  {tab===k && <div style={{ marginLeft:"auto", width:3, height:3, borderRadius:"50%", background:"#f59e0b" }} />}
                </button>
              ))}
            </nav>

            {/* Bottom stats */}
            <div style={{ borderTop:"1px solid rgba(255,255,255,0.05)", paddingTop:16, display:"flex", flexDirection:"column", gap:8 }}>
              <div style={{ display:"flex", justifyContent:"space-between", fontSize:10 }}>
                <span style={{ color:"#334155" }}>Capacity</span>
                <span style={{ color:"#f59e0b", fontWeight:700 }}>{plant.capacity}</span>
              </div>
              <div style={{ display:"flex", justifyContent:"space-between", fontSize:10 }}>
                <span style={{ color:"#334155" }}>Total yield</span>
                <span style={{ color:"#10b981", fontWeight:700, fontFamily:"var(--mono)", fontSize:9 }}>{plant.e_total} kWh</span>
              </div>
              <div style={{ display:"flex", justifyContent:"space-between", fontSize:10 }}>
                <span style={{ color:"#334155" }}>Local time</span>
                <span style={{ color:"#64748b", fontFamily:"var(--mono)", fontSize:9 }}>{now.toLocaleTimeString("tr-TR")}</span>
              </div>
            </div>
          </div>

          {/* Main content */}
          <div style={{ flex:1, overflowY:"auto", padding:24, paddingTop:20 }}>

            {/* Top bar */}
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:24 }}>
              <div>
                <div style={{ fontSize:22, fontWeight:900, color:"#f1f5f9", letterSpacing:"-0.02em" }}>
                  {TABS.find(t=>t.k===tab)?.l}
                </div>
                <div style={{ fontSize:10, color:"#334155", marginTop:2 }}>
                  {now.toLocaleDateString("tr-TR", { weekday:"long", year:"numeric", month:"long", day:"numeric" })}
                </div>
              </div>
              <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                <div style={{ background:"rgba(16,185,129,0.1)", border:"1px solid rgba(16,185,129,0.2)", borderRadius:99, padding:"5px 14px", fontSize:11, fontWeight:700, color:"#10b981" }}>
                  ↑ {fmt(plant.p_solar)} kW live
                </div>
                <div style={{ background:"rgba(255,255,255,0.04)", border:"1px solid rgba(255,255,255,0.08)", borderRadius:10, padding:"5px 12px", fontSize:10, color:"#475569", fontFamily:"var(--mono)" }}>
                  PR {fmt(plant.pr)}%
                </div>
              </div>
            </div>

            {/* Tab content */}
            {tab === "overview" && <Overview plant={plant} curve={curve} />}
            {tab === "energy"   && <EnergyTab curve={curve} weekly={weekly} />}
            {tab === "devices"  && <DevicesTab />}
            {tab === "api"      && <ApiTab token={SHARE_TOKEN} />}

          </div>
        </div>
      </div>
    </>
  );
}

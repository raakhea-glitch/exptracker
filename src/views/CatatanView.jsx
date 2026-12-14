import React, { useState } from "react";
import { C, FONT_DISPLAY, FONT_UI, FONT_MONO } from "../theme.js";
import { GONDOLAS } from "../lib/sections.js";
import { Ic } from "../components/icons.jsx";
// ─── Catatan View — list sederhana buat referensi form kertas ─────────────────
export function CatatanView({ items, onEdit, onToggleCatat }) {
  const [sortG,   setSortG]   = useState("all");   // filter gondola
  const [sortCol, setSortCol] = useState("exp");   // sort kolom
  const [phase,   setPhase]   = useState("all");   // filter status
  const [search,  setSearch]  = useState("");
  const [hideCatat, setHideCatat] = useState(false); // sembunyikan yang sudah dicatat

  const fmtExp = d => new Date(d).toLocaleDateString("id-ID",{day:"2-digit",month:"2-digit",year:"2-digit"});

  // Filter & sort
  const filtered = items
    .filter(i => {
      if (sortG !== "all" && i.gondola !== sortG) return false;
      if (phase === "md"  && i.md.pct === 0) return false;
      if (phase === "pull"&& i.phase !== "pull") return false;
      if (phase === "retur"&& i.phase !== "return") return false;
      if (search) {
        const q = search.toLowerCase();
        return i.name.toLowerCase().includes(q) || i.barcode.includes(q);
      }
      return true;
    });

  const totalCount   = filtered.length;
  const catatCount   = filtered.filter(i=>i.dicatat).length;
  const belumCount   = totalCount - catatCount;

  const list = filtered
    .filter(i => hideCatat ? !i.dicatat : true)
    .sort((a,b) => {
      // Yang belum dicatat selalu di atas
      if (!!a.dicatat !== !!b.dicatat) return a.dicatat ? 1 : -1;
      if (sortCol === "gondola") return (a.gondola||"Z").localeCompare(b.gondola||"Z") || (a.section||"").localeCompare(b.section||"");
      if (sortCol === "exp")     return a.days - b.days;
      if (sortCol === "name")    return a.name.localeCompare(b.name);
      if (sortCol === "disc")    return b.md.pct - a.md.pct;
      if (sortCol === "input")   return new Date(b.addedAt||0) - new Date(a.addedAt||0); // terbaru dulu
      return 0;
    });

  // Status label singkat
  const statusLabel = item => {
    if (item.days < 0)            return { l:"EXP",   c:C.slate  };
    if (item.phase==="pull")      return { l:"TARIK", c:C.rose   };
    if (item.phase==="return")    return { l:"RETUR", c:C.purple };
    if (item.phase==="done_md")   return { l:"MD✓",   c:C.green  };
    if (item.phase==="sold_out")  return { l:"HABIS", c:C.orange };
    if (item.md.pct > 0)         return { l:`-${item.md.pct}%`, c:item.md.pct===70?C.rose:item.md.pct===50?C.orange:C.amber };
    return                               { l:"AMAN",  c:C.faint  };
  };

  return (
    <div>
      {/* Progress pencatatan */}
      <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:3, padding:"13px 13px", marginBottom:10 }}>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:9 }}>
          <div style={{ fontFamily:FONT_DISPLAY, fontSize:17, fontWeight:700, letterSpacing:"-.025em", color:C.text }}>Progress pencatatan</div>
          <div style={{ fontFamily:FONT_MONO, fontSize:16, fontWeight:600, color:belumCount===0&&totalCount>0?C.green:C.accent, fontVariantNumeric:"tabular-nums" }}>
            {catatCount}/{totalCount}
          </div>
        </div>
        <div style={{ height:5, background:C.cardHi, borderRadius:1, overflow:"hidden" }}>
          <div style={{ height:"100%", width:totalCount>0?`${(catatCount/totalCount)*100}%`:"0%", background:belumCount===0&&totalCount>0?C.green:C.accent, borderRadius:1, transition:"width .3s" }}/>
        </div>
        {totalCount>0 && belumCount===0 && (
          <div style={{ fontSize:11.5, color:C.green, marginTop:8, fontWeight:600, textAlign:"center" }}>Semua sudah dicatat!</div>
        )}
      </div>

      {/* Filter bar */}
      <div style={{ display:"flex", gap:7, marginBottom:10, flexWrap:"wrap", alignItems:"center" }}>
        {/* Gondola filter */}
        <div style={{ display:"flex", gap:4 }}>
          {["all","A","B","C","D"].map(g=>(
            <button key={g} onClick={()=>setSortG(g)} style={{ background:sortG===g?C.accent:C.card, border:`1px solid ${sortG===g?C.accent:C.line}`, color:sortG===g?C.onAccent:C.sub, padding:"5px 11px", borderRadius:2, fontSize:12, fontWeight:700, cursor:"pointer" }}>
              {g==="all"?"Semua":g}
            </button>
          ))}
        </div>
        {/* Phase filter */}
        <select value={phase} onChange={e=>setPhase(e.target.value)} style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:2, padding:"5px 9px", color:C.sub, fontSize:12, cursor:"pointer" }}>
          <option value="all">Semua status</option>
          <option value="md">Ada diskon</option>
          <option value="pull">Siap tarik</option>
        </select>
        {/* Hide sudah dicatat */}
        <button onClick={()=>setHideCatat(p=>!p)} style={{ background:hideCatat?C.greenDim:C.card, border:`1px solid ${hideCatat?C.greenBorder:C.line}`, color:hideCatat?C.green:C.sub, padding:"5px 11px", borderRadius:2, fontSize:11.5, fontWeight:600, cursor:"pointer", marginLeft:"auto" }}>
          {hideCatat ? "✓ Sembunyikan yg dicatat" : "Tampilkan semua"}
        </button>
        <button onClick={()=>setSortCol("input")} style={{ background:sortCol==="input"?C.accentDim:C.card, border:`1px solid ${sortCol==="input"?C.accentBorder:C.line}`, color:sortCol==="input"?C.accent:C.sub, padding:"5px 11px", borderRadius:2, fontSize:11.5, fontWeight:600, cursor:"pointer" }}>
          Terbaru Diinput
        </button>
      </div>

      {/* Search */}
      <div style={{ position:"relative", marginBottom:10 }}>
        <div style={{ position:"absolute", left:11, top:"50%", transform:"translateY(-50%)", color:C.faint, pointerEvents:"none" }}>{Ic.search}</div>
        <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Cari nama atau barcode..." style={{ width:"100%", background:C.card, border:`1px solid ${C.lineHi}`, borderRadius:2, padding:"10px 12px 10px 34px", color:C.text, fontFamily:FONT_UI, fontSize:12.5 }}/>
      </div>

      {/* Sort header — tap untuk sort */}
      <div style={{ display:"grid", gridTemplateColumns:"30px 1fr 90px 56px 44px", gap:0, background:C.cardHi, borderRadius:"3px 3px 0 0", padding:"8px 10px", marginBottom:1, border:`1px solid ${C.line}`, borderBottom:"none" }}>
        <div style={{ fontFamily:FONT_MONO, fontSize:9, color:C.sub, fontWeight:600 }}>✓</div>
        <button onClick={()=>setSortCol("name")} style={{ background:"none", border:"none", color:sortCol==="name"?C.accent:C.sub, fontFamily:FONT_MONO, fontSize:9, fontWeight:600, textAlign:"left", cursor:"pointer", padding:0 }}>
          NAMA {sortCol==="name"&&"↑"}
        </button>
        <button onClick={()=>setSortCol("exp")} style={{ background:"none", border:"none", color:sortCol==="exp"?C.accent:C.sub, fontFamily:FONT_MONO, fontSize:9, fontWeight:600, textAlign:"center", cursor:"pointer", padding:0 }}>
          EXP {sortCol==="exp"&&"↑"}
        </button>
        <button onClick={()=>setSortCol("gondola")} style={{ background:"none", border:"none", color:sortCol==="gondola"?C.accent:C.sub, fontFamily:FONT_MONO, fontSize:9, fontWeight:600, textAlign:"center", cursor:"pointer", padding:0 }}>
          LOK {sortCol==="gondola"&&"↑"}
        </button>
        <button onClick={()=>setSortCol("disc")} style={{ background:"none", border:"none", color:sortCol==="disc"?C.accent:C.sub, fontFamily:FONT_MONO, fontSize:9, fontWeight:600, textAlign:"center", cursor:"pointer", padding:0 }}>
          STS {sortCol==="disc"&&"↑"}
        </button>
      </div>

      {/* List */}
      <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:"0 0 3px 3px", overflow:"hidden" }}>
        {list.length === 0 ? (
          <div style={{ textAlign:"center", padding:"32px 20px", color:C.faint, fontSize:13 }}>
            {hideCatat && totalCount>0 ? "Semua sudah dicatat!" : "Tidak ada barang"}
          </div>
        ) : list.map((item, idx) => {
          const sl = statusLabel(item);
          const isOdd = idx % 2 === 0;
          const done = !!item.dicatat;
          return (
            <div key={item.id} style={{ display:"grid", gridTemplateColumns:"30px 1fr 90px 56px 44px", gap:0, padding:"9px 10px", background:done?C.greenDim:isOdd?"transparent":C.bgSoft, borderBottom:idx<list.length-1?`1px solid ${C.line}`:"none", alignItems:"center", opacity:done?0.6:1, transition:"opacity .2s,background .2s" }}>
              {/* Checkbox */}
              <div onClick={()=>onToggleCatat(item.id)} style={{ cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center" }}>
                <div style={{ width:20, height:20, borderRadius:2, border:`2px solid ${done?C.green:C.line}`, background:done?C.green:"transparent", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                  {done && <span style={{ color:C.onAccent, fontSize:12, fontWeight:900 }}>✓</span>}
                </div>
              </div>

              {/* Nama + barcode */}
              <div style={{ minWidth:0 }} onClick={()=>onToggleCatat(item.id)}>
                <div style={{ fontSize:13, fontWeight:600, color:C.text, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", lineHeight:1.3, textDecoration:done?"line-through":"none" }}>{item.name}</div>
                <div style={{ fontSize:10, color:C.faint, fontFamily:FONT_MONO, marginTop:1 }}>{item.barcode}</div>
                <div style={{ fontSize:9.5, color:C.faint, marginTop:2 }}>
                  Input: {item.addedAt ? new Date(item.addedAt).toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"2-digit"}) : "—"}
                </div>
              </div>

              {/* Exp date + sisa hari */}
              <div style={{ textAlign:"center" }}>
                <div style={{ fontSize:11.5, fontWeight:700, color:item.days<=7?C.rose:item.days<=30?C.orange:item.days<=90?C.amber:C.sub, fontVariantNumeric:"tabular-nums" }}>
                  {fmtExp(item.expDate)}
                </div>
                <div style={{ fontSize:9.5, color:C.faint, marginTop:1 }}>
                  {item.days<0?`${Math.abs(item.days)}h lalu`:item.days===0?"Hari ini":`${item.days}h`}
                </div>
              </div>

              {/* Lokasi */}
              <div style={{ textAlign:"center" }}>
                {item.gondola ? (
                  <span style={{ background:GONDOLAS[item.gondola].dim, color:GONDOLAS[item.gondola].color, borderRadius:2, padding:"2px 6px", fontSize:10.5, fontWeight:700 }}>
                    {item.section||item.gondola}
                  </span>
                ) : <span style={{ color:C.faint, fontSize:10 }}>—</span>}
              </div>

              {/* Status + edit */}
              <div style={{ textAlign:"center", display:"flex", flexDirection:"column", alignItems:"center", gap:3 }}>
                <span style={{ color:sl.c, fontSize:10.5, fontWeight:800 }}>{sl.l}</span>
                <button onClick={()=>onEdit(item)} style={{ background:"transparent",border:`1px solid ${C.line}`,color:C.faint,borderRadius:2,padding:"2px 7px",fontSize:9.5,cursor:"pointer" }}>edit</button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer count */}
      <div style={{ textAlign:"center", marginTop:10, fontSize:11.5, color:C.faint }}>
        {list.length} ditampilkan · {new Date().toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"})}
      </div>
    </div>
  );
}


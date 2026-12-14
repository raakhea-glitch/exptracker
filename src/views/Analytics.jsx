import React from "react";
import { C, FONT_DISPLAY, FONT_MONO, FONT_UI } from "../theme.js";
import { GONDOLAS } from "../lib/sections.js";
import { fmtRp } from "../lib/utils.js";
import { Ic } from "../components/icons.jsx";
// ─── Analytics ────────────────────────────────────────────────────────────────
export function Analytics({ items }) {
  if (!items.length) return (
    <div style={{ textAlign:"center",padding:60,color:C.faint }}>
      <div style={{ fontSize:36,marginBottom:10,opacity:.4 }}>{Ic.chart}</div>
      Tambahkan barang untuk melihat analitik
    </div>
  );
  const totalVal = items.reduce((s,i)=>s+i.orig*i.qty,0);
  const mdLoss   = items.filter(i=>i.md.pct>0).reduce((s,i)=>s+(i.orig-i.disc)*i.qty,0);
  const bars = [
    { l:"Aman",    v:items.filter(i=>i.urg.level===0).length, c:C.green },
    { l:"Pantau",  v:items.filter(i=>i.urg.level===1).length, c:C.blue },
    { l:"Markdown",v:items.filter(i=>i.urg.level===2).length, c:C.amber },
    { l:"Kritis",  v:items.filter(i=>i.urg.level>=3&&i.urg.level<5).length, c:C.rose },
    { l:"Expired", v:items.filter(i=>i.days<0).length, c:C.slate },
  ];
  const gBreak = Object.entries(GONDOLAS).map(([k,g])=>{
    const gi = items.filter(i=>i.gondola===k);
    return { k, g, total:gi.length, urgent:gi.filter(i=>i.urg.level>=2).length };
  });

  return (
    <div>
      <div style={{ background:C.card,border:`1px solid ${C.line}`,borderRadius:3,padding:"15px 14px",marginBottom:10 }}>
        <div style={{ fontFamily:FONT_DISPLAY,fontWeight:700,fontSize:16,letterSpacing:"-.025em",color:C.text,marginBottom:13,display:"flex",alignItems:"center",gap:7 }}>{Ic.chart} Ringkasan stok</div>
        <div style={{ display:"flex",borderRadius:2,overflow:"hidden",height:6,marginBottom:11,gap:1.5 }}>
          {bars.map(b=>b.v>0&&<div key={b.l} style={{ flex:b.v,background:b.c,borderRadius:3 }}/>)}
        </div>
        <div style={{ display:"flex",gap:13,flexWrap:"wrap",marginBottom:15 }}>
          {bars.map(b=>(
            <div key={b.l} style={{ display:"flex",alignItems:"center",gap:5 }}>
              <div style={{ width:6,height:6,borderRadius:3,background:b.c }}/>
              <span style={{ fontFamily:FONT_UI,fontSize:10.5,color:C.sub }}>{b.l}</span>
              <span style={{ fontFamily:FONT_MONO,fontSize:10,fontWeight:600,color:b.c }}>{b.v}</span>
            </div>
          ))}
        </div>
        <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:9 }}>
          {[
            { l:"Total SKU",    v:items.length,     c:C.text },
            { l:"Nilai stok",   v:fmtRp(totalVal),  c:C.blue },
            { l:"Potensi loss", v:fmtRp(mdLoss),    c:C.rose },
          ].map(m=>(
            <div key={m.l} style={{ background:"transparent",border:`1px solid ${C.line}`,borderRadius:2,padding:"9px 9px" }}>
              <div style={{ fontFamily:FONT_MONO,fontSize:8.5,color:C.sub,marginBottom:4,letterSpacing:".04em" }}>{m.l}</div>
              <div style={{ fontFamily:FONT_MONO,fontSize:11.5,fontWeight:600,color:m.c,lineHeight:1.25 }}>{m.v}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ background:C.card,border:`1px solid ${C.line}`,borderRadius:3,padding:"15px 14px" }}>
        <div style={{ fontFamily:FONT_DISPLAY,fontWeight:700,fontSize:16,letterSpacing:"-.025em",color:C.text,marginBottom:13,display:"flex",alignItems:"center",gap:7 }}>{Ic.map} Per gondola</div>
        <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:9 }}>
          {gBreak.map(({k,g,total,urgent})=>(
            <div key={k} style={{ background:g.dim,border:`1px solid ${g.border}`,borderRadius:2,padding:"10px 11px" }}>
              <div style={{ fontFamily:FONT_MONO,fontSize:9.5,fontWeight:600,color:g.color,marginBottom:7,letterSpacing:".05em" }}>{g.label.toUpperCase()}</div>
              <div style={{ fontFamily:FONT_DISPLAY,fontSize:22,fontWeight:700,color:g.color,fontVariantNumeric:"tabular-nums",lineHeight:1 }}>{total}</div>
              <div style={{ fontFamily:FONT_MONO,fontSize:8.5,color:C.sub,marginTop:3 }}>SKU</div>
              {urgent>0 && <div style={{ fontFamily:FONT_UI,fontSize:10,color:C.rose,fontWeight:700,marginTop:6 }}>{urgent} butuh perhatian</div>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}


import React from "react";
import { C, FONT_MONO, FONT_UI } from "../theme.js";
// ─── Filter (tipe + fase) dalam satu lembar ──────────────────────────────────
export function FilterSheet({ filterType, setFilterType, phaseF, setPhaseF, pc, onClose }) {
  const chip = (active, label, onClick) => (
    <button key={label} onClick={onClick} style={{ background:active?C.text:C.card, border:`1px solid ${active?C.text:C.line}`, color:active?C.bg:C.sub, padding:"9px 13px", borderRadius:2, fontFamily:FONT_UI, fontSize:12, fontWeight:700, cursor:"pointer", minHeight:38 }}>{label}</button>
  );
  const lab = t => <div style={{ fontFamily:FONT_MONO, fontSize:9, color:C.sub, fontWeight:600, letterSpacing:".08em", margin:"4px 0 8px" }}>{t}</div>;
  return (
    <div onClick={onClose} style={{ position:"fixed", inset:0, zIndex:350, background:"rgba(20,21,15,.55)", display:"flex", alignItems:"flex-end" }}>
      <div onClick={e=>e.stopPropagation()} style={{ width:"100%", background:C.bgSoft, borderRadius:"3px 3px 0 0", padding:"14px 12px 28px", borderTop:`1px solid ${C.lineHi}` }}>
        <div style={{ width:36, height:3, background:C.lineHi, borderRadius:1, margin:"0 auto 14px" }}/>
        {lab("TIPE BARANG")}
        <div style={{ display:"flex", gap:7, flexWrap:"wrap", marginBottom:16 }}>
          {[{k:"all",l:"Semua"},{k:"lokal",l:"Lokal"},{k:"impor",l:"Impor"}].map(f=>chip(filterType===f.k, f.l, ()=>setFilterType(f.k)))}
        </div>
        {lab("FASE")}
        <div style={{ display:"flex", gap:7, flexWrap:"wrap", marginBottom:18 }}>
          {[{k:"all",l:"Semua"},{k:"end",l:`Tarik / retur ${pc.pull + pc.expired}`},{k:"pending_md",l:`Update harga ${pc.pending_md}`},{k:"done_md",l:`Sudah MD ${pc.done_md}`},{k:"sold_out",l:`Habis ${pc.sold_out}`}].map(f=>chip(phaseF===f.k, f.l, ()=>setPhaseF(f.k)))}
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 2fr", gap:8 }}>
          <button onClick={()=>{ setFilterType("all"); setPhaseF("all"); }} style={{ background:"transparent", border:`1px solid ${C.lineHi}`, color:C.sub, padding:12, borderRadius:2, fontWeight:700, fontSize:12.5, cursor:"pointer", fontFamily:FONT_UI }}>Reset</button>
          <button onClick={onClose} style={{ background:C.accent, border:`1px solid ${C.accent}`, color:C.onAccent, padding:12, borderRadius:2, fontWeight:700, fontSize:12.5, cursor:"pointer", fontFamily:FONT_UI }}>Selesai</button>
        </div>
      </div>
    </div>
  );
}


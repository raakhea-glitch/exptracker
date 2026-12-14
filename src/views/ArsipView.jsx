import React from "react";
import { C, FONT_DISPLAY, FONT_UI, FONT_MONO } from "../theme.js";
import { Pill, LocBadge } from "../components/ui.jsx";
// ─── Arsip — barang yang disembunyikan dari board (habis terjual / manual) ─────
export function ArsipView({ items, onRestore, onDel }) {
  const list = [...items].sort((a,b)=>String(b.archivedAt||"").localeCompare(String(a.archivedAt||"")));
  const fmt  = iso => iso ? new Date(iso).toLocaleDateString("id-ID",{day:"numeric",month:"short"}) : "—";
  return (
    <div>
      <div style={{ display:"flex", alignItems:"baseline", justifyContent:"space-between", marginBottom:10, padding:"0 2px" }}>
        <div style={{ fontFamily:FONT_DISPLAY, fontWeight:700, fontSize:19, letterSpacing:"-.03em", color:C.text }}>Arsip</div>
        <div style={{ fontFamily:FONT_MONO, fontSize:9.5, color:C.sub }}>{list.length} BARANG</div>
      </div>
      <div style={{ fontFamily:FONT_UI, fontSize:11, color:C.sub, marginBottom:10, padding:"0 2px" }}>Tidak dihitung di Hari Ini, widget, dan peringatan.</div>
      {list.length===0 ? (
        <div style={{ textAlign:"center", padding:"44px 20px", background:"transparent", borderRadius:2, border:`1px dashed ${C.lineHi}` }}>
          <div style={{ fontFamily:FONT_DISPLAY, fontSize:16, fontWeight:600, color:C.text, letterSpacing:"-.02em" }}>Arsip kosong.</div>
          <div style={{ fontFamily:FONT_UI, fontSize:11.5, color:C.sub, marginTop:5 }}>Barang markdown yang habis otomatis masuk ke sini.</div>
        </div>
      ) : (
        <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
          {list.map(it=>(
            <div key={it.id} style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:3, padding:"12px 13px" }}>
              <div style={{ display:"flex", gap:5, flexWrap:"wrap", marginBottom:6 }}>
                {it.archiveReason==="habis"
                  ? <Pill ch="Habis terjual" color={C.orange} dim={C.orangeDim} bdr={C.orangeBorder}/>
                  : <Pill ch="Diarsipkan manual" color={C.faint} dim="transparent" bdr={C.line}/>}
                {it.gondola && <LocBadge gondola={it.gondola} section={it.section}/>}
              </div>
              <div style={{ fontFamily:FONT_DISPLAY, fontWeight:600, fontSize:15, color:C.text, lineHeight:1.25, letterSpacing:"-.015em" }}>{it.name}</div>
              <div style={{ fontFamily:FONT_MONO, fontSize:9.5, color:C.sub, marginTop:3 }}>{it.barcode}</div>
              <div style={{ fontFamily:FONT_MONO, fontSize:10, color:C.sub, marginTop:6, fontVariantNumeric:"tabular-nums" }}>
                EXP {it.expDate} ({it.days>=0 ? `H-${it.days}` : `+${-it.days} HARI`}) · QTY {it.qty} · ARSIP {fmt(it.archivedAt)}
              </div>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:7, marginTop:10 }}>
                <button onClick={()=>onRestore(it.id)} style={{ background:"transparent", border:`1px solid ${C.accentBorder}`, color:C.accent, padding:"9px", borderRadius:2, fontSize:12, fontWeight:700, cursor:"pointer", minHeight:40, fontFamily:FONT_UI }}>Kembalikan</button>
                <button onClick={()=>onDel(it.id)} style={{ background:"transparent", border:`1px solid ${C.roseBorder}`, color:C.rose, padding:"9px", borderRadius:2, fontSize:12, fontWeight:600, cursor:"pointer", minHeight:40, fontFamily:FONT_UI }}>Hapus</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}


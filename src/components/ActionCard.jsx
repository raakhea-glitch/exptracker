import React, { useState } from "react";
import { C, FONT_DISPLAY, FONT_UI, FONT_MONO, getMDC } from "../theme.js";
import { GONDOLAS } from "../lib/sections.js";
import { fmtRp } from "../lib/utils.js";
import { normBarcode } from "../lib/sap.js";
import { Ic } from "./icons.jsx";
import { Pill, LocBadge, QtyPicker } from "./ui.jsx";
import { ExpiryTab } from "./ExpiryTab.jsx";
// ─── Action Card ───────────────────────────────────────────────────────────────
const fmtExpShort = d => {
  if (!d) return "—";
  const dt = new Date(d+"T00:00:00");
  if (isNaN(dt)) return d;
  const o = { day:"numeric", month:"short" };
  if (dt.getFullYear() !== new Date().getFullYear()) o.year = "2-digit";
  return dt.toLocaleDateString("id-ID", o);
};

export function ActionCard({ item, showAction, sapMap, onSyncSap, onArchive, onMd, onQty, onPull, onRet, onBatalRetur, onEdit, onDel }) {
  const [open, setOpen] = useState(false);
  const mdc = item.md.tier ? getMDC()[item.md.tier] : null;
  const urg = item.urg;
  const g   = item.gondola ? GONDOLAS[item.gondola] : null;
  const hasDisc = item.md.pct > 0 && item.days >= 0;

  // Satu sinyal per kartu: merah = keluar rak · kuning = update harga · biru = retur
  const tone = (item.phase==="pull" || item.phase==="expired") ? C.rose
    : item.phase==="return" ? C.purple
    : item.phase==="pending_md" ? C.amber
    : item.phase==="sold_out" ? C.orange
    : C.green;
  const toneDim = tone===C.rose ? C.roseDim : tone===C.purple ? C.purpleDim : tone===C.amber ? C.amberDim : tone===C.orange ? C.orangeDim : C.greenDim;
  const toneBorder = tone===C.rose ? C.roseBorder : tone===C.purple ? C.purpleBorder : tone===C.amber ? C.amberBorder : tone===C.orange ? C.orangeBorder : C.greenBorder;
  const action = {
    pending_md: item.needsUpgrade ? `Diskon naik ke ${item.md.pct}%` : `Update harga −${item.md.pct}%`,
    done_md:    "Sudah markdown",
    sold_out:   "Stok markdown habis",
    pull:       "Tarik atau retur",
    return:     "Kembalikan ke supplier",
    expired:    "Sudah expired",
  }[item.phase] || item.urg.tag;

  const isEnd = item.phase==="pull" || item.phase==="expired";
  const gr    = (sapMap && !item.pulled && !item.returned) ? sapMap.get(normBarcode(item.barcode)) : null;
  const sapD  = gr ? gr.sap - gr.app : 0;
  const multi = !!gr && gr.items.length > 1;
  const toggle = () => setOpen(x=>!x);

  return (
    <div style={{ background:C.card, border:`1px solid ${toneBorder}`, borderRadius:3, overflow:"hidden" }}>
      <div style={{ padding:"12px 12px 8px", display:"flex", gap:11, alignItems:"flex-start" }}>
        <button type="button" onClick={toggle} aria-label="Buka detail barang" style={{ padding:0, background:"none", border:"none", cursor:"pointer" }}>
          <ExpiryTab days={item.days} color={tone} dim={toneDim} border={toneBorder} size={56}/>
        </button>

        <div style={{ flex:1, minWidth:0, cursor:"pointer" }} onClick={toggle}>
          <div style={{
            fontFamily:FONT_MONO, fontSize:9, fontWeight:600, letterSpacing:".07em",
            color:tone, textTransform:"uppercase", marginBottom:3, whiteSpace:"nowrap",
            overflow:"hidden", textOverflow:"ellipsis",
          }}>{showAction ? action : item.urg.tag}</div>
          <div style={{
            fontFamily:FONT_DISPLAY, fontWeight:600, fontSize:16, color:C.text,
            lineHeight:1.16, letterSpacing:"-.02em",
          }}>{item.name}</div>
          <div style={{ display:"flex", alignItems:"center", gap:6, marginTop:5, flexWrap:"wrap" }}>
            {g && <span style={{ fontFamily:FONT_MONO, fontSize:9.5, fontWeight:700, color:g.color, background:g.dim, border:`1px solid ${g.border}`, borderRadius:2, padding:"2px 5px" }}>{item.section||item.gondola}</span>}
            <span style={{ fontFamily:FONT_MONO, fontSize:9.5, color:C.sub }}>exp {fmtExpShort(item.expDate)}</span>
            {item.qty===0 && <Pill ch="Habis" color={C.rose} dim={C.roseDim} bdr={C.roseBorder}/>}
          </div>
        </div>

        <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:4, flexShrink:0 }}>
          {item.orig>0 && (
            <div style={{ fontFamily:FONT_MONO, fontSize:12.5, textAlign:"right", lineHeight:1.2 }}>
              {hasDisc
                ? <><span style={{ display:"block", color:C.faint, textDecoration:"line-through", fontSize:9.5 }}>{fmtRp(item.orig)}</span><span style={{ color:C.text, fontWeight:700 }}>{fmtRp(item.disc)}</span></>
                : <span style={{ color:C.sub }}>{fmtRp(item.orig)}</span>
              }
            </div>
          )}
          <button type="button" onClick={toggle} aria-expanded={open} style={{ background:"none", border:"none", padding:2, color:C.faint, cursor:"pointer", display:"flex" }}>
            <span style={{ transform: open ? "rotate(90deg)" : "none", transition:"transform .15s" }}>{Ic.chevR}</span>
          </button>
        </div>
      </div>

      {/* Qty · SAP dalam satu baris */}
      <div style={{ padding:"0 12px 10px 67px", display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
        <QtyPicker qty={item.qty} onChange={v=>onQty(item.id,v)}/>
        {gr && sapD===0 && (
          <span style={{ fontFamily:FONT_MONO, fontSize:9.5, fontWeight:600, color:C.green, whiteSpace:"nowrap" }}>SAP OK{multi ? ` · ${gr.items.length} exp` : ""}</span>
        )}
        {gr && sapD!==0 && (
          <>
            <Pill ch={`SAP ${gr.sap} · selisih ${sapD>0?"+":"−"}${Math.abs(sapD)}${multi ? ` · ${gr.items.length} exp` : ""}`} color={C.amber} dim={C.amberDim} bdr={C.amberBorder}/>
            <button onClick={()=>{ onSyncSap(gr.alloc); if(navigator.vibrate) navigator.vibrate(30); }} style={{ background:"transparent", border:`1px solid ${C.amberBorder}`, color:C.amber, borderRadius:2, padding:"4px 8px", fontSize:10.5, fontWeight:700, cursor:"pointer", minHeight:28 }}>
              {multi ? "samakan" : "samakan qty"}
            </button>
          </>
        )}
      </div>

      {/* Tarik / Retur langsung di kartu */}
      {isEnd && (
        <div style={{ padding:"0 12px 12px", display:"grid", gridTemplateColumns:"1fr 1fr", gap:7 }}>
          <button onClick={()=>onPull(item.id, item.name)} style={{ background:C.accent, border:"1px solid "+C.accent, color:C.onAccent, padding:"10px", borderRadius:2, fontSize:12.5, fontWeight:700, cursor:"pointer", minHeight:44 }}>
            Sudah ditarik
          </button>
          <button onClick={()=>onRet(item.id, item.name)} style={{ background:"transparent", border:`1px solid ${C.purpleBorder}`, color:C.purple, padding:"10px", borderRadius:2, fontSize:12.5, fontWeight:700, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", gap:6, minHeight:44 }}>
            {Ic.ret} Sudah diretur
          </button>
        </div>
      )}

      {/* Expanded actions */}
      {open && (
        <div style={{ padding:"13px 12px 13px", borderTop:`1px dashed ${C.line}`, background:C.bgSoft, display:"flex", flexDirection:"column", gap:8 }}>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"10px 12px" }}>
            {[
              ["Exp", new Date(item.expDate+"T00:00:00").toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"})],
              ["Harga normal", item.orig>0 ? fmtRp(item.orig) : "belum diisi"],
              ["Harga diskon", hasDisc ? `${fmtRp(item.disc)} (−${item.md.pct}%)` : "—"],
              ["Barcode", item.barcode || "—"],
              ["Diinput", item.addedAt ? new Date(item.addedAt).toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"2-digit"}) : "—"],
            ].map(([k,v])=>(
              <div key={k}>
                <div style={{ fontFamily:FONT_MONO, fontSize:8.5, color:C.faint, fontWeight:500, letterSpacing:".06em", textTransform:"uppercase" }}>{k}</div>
                <div style={{ fontFamily:FONT_UI, fontSize:12, color:C.text, fontWeight:600, fontVariantNumeric:"tabular-nums", marginTop:2 }}>{v}</div>
              </div>
            ))}
          </div>
          {item.notes && <div style={{ fontFamily:FONT_UI, fontSize:11.5, color:C.sub, background:C.cardHi, borderRadius:2, padding:"8px 10px", lineHeight:1.5 }}>{item.notes}</div>}
          <div style={{ display:"flex", gap:5, flexWrap:"wrap" }}>
            <Pill ch={urg.tag} color={urg.color} dim={`${urg.color}20`} bdr={`${urg.color}40`}/>
            {item.gondola && <LocBadge gondola={item.gondola} section={item.section}/>}
            {mdc && <Pill ch={<>{Ic.tag}−{item.md.pct}%</>} color={mdc.t} dim={mdc.d} bdr={mdc.b}/>}
          </div>
          {item.phase==="pending_md" && (
            <button onClick={()=>onMd(item.id, item.md.pct)} style={{ width:"100%", background:C.accent, border:"none", color:C.onAccent, padding:"11px", borderRadius:2, fontSize:12.5, fontWeight:700, display:"flex", alignItems:"center", justifyContent:"center", gap:7, cursor:"pointer", minHeight:44 }}>
              {Ic.check} Tandai sudah dimarkdown −{item.md.pct}%
            </button>
          )}
          {item.phase==="done_md" && (
            <button onClick={()=>onMd(item.id)} style={{ width:"100%", background:"transparent", border:`1px solid ${C.greenBorder}`, color:C.green, padding:"10px", borderRadius:2, fontSize:12, fontWeight:600, cursor:"pointer", minHeight:40 }}>
              Batalkan markdown
            </button>
          )}
          {item.needsUpgrade && (
            <div style={{ background:C.amberDim, border:`1px solid ${C.amberBorder}`, borderRadius:2, padding:"9px 12px" }}>
              <div style={{ fontFamily:FONT_UI, fontSize:12, fontWeight:700, color:C.amber }}>Diskon naik ke {item.md.pct}%</div>
              <div style={{ fontFamily:FONT_UI, fontSize:11, color:C.sub, marginTop:2, lineHeight:1.4 }}>Perlu update harga di rak — ceklis ulang setelah label diganti.</div>
            </div>
          )}
          {item.needsUpgrade && (
            <button onClick={()=>onMd(item.id, item.md.pct)} style={{ width:"100%", background:C.amber, border:"none", color:C.onAccent, padding:"10px", borderRadius:2, fontSize:12, fontWeight:700, cursor:"pointer", minHeight:40 }}>
              Sudah update harga ke −{item.md.pct}%
            </button>
          )}
          {item.phase==="sold_out" && (
            <div style={{ background:C.orangeDim, border:`1px solid ${C.orangeBorder}`, borderRadius:2, padding:"10px 12px", fontFamily:FONT_UI, fontSize:11.5, color:C.orange, textAlign:"center", fontWeight:600 }}>
              Stok markdown habis terjual
            </div>
          )}
          <button onClick={()=>onArchive(item.id)} style={{ width:"100%", background:"transparent", border:`1px solid ${C.line}`, color:C.sub, padding:"9px", borderRadius:2, fontSize:11.5, fontWeight:600, cursor:"pointer" }}>
            Arsipkan (sembunyikan dari board)
          </button>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:7 }}>
            <button onClick={()=>onEdit(item)} style={{ background:"transparent", border:`1px solid ${C.line}`, color:C.sub, padding:"9px", borderRadius:2, fontSize:11.5, fontWeight:600, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", gap:5 }}>
              {Ic.edit} Edit
            </button>
            <button onClick={()=>onDel(item.id)} style={{ background:"transparent", border:`1px solid ${C.roseBorder}`, color:C.rose, padding:"9px", borderRadius:2, fontSize:11.5, fontWeight:600, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", gap:5 }}>
              {Ic.trash} Hapus
            </button>
          </div>
        </div>
      )}
    </div>
  );
}


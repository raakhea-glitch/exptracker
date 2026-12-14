import React from "react";
import { C, FONT_DISPLAY, FONT_UI, FONT_MONO } from "../theme.js";
import { Ic } from "./icons.jsx";
// ─── Today board — one work order, three queues ──────────────────────────────
function QueueRow({ code, label, detail, count, tone, dim, border, onClick }) {
  const live = count > 0;
  return (
    <button
      type="button"
      onClick={live ? onClick : undefined}
      disabled={!live}
      style={{
        width:"100%", display:"grid", gridTemplateColumns:"32px 1fr auto", alignItems:"center",
        gap:10, padding:"11px 15px", background:"transparent", border:"none",
        borderTop:`1px dashed ${C.line}`, color:C.text, textAlign:"left",
        cursor:live?"pointer":"default", opacity:live?1:.48, minHeight:58,
      }}
    >
      <span style={{
        width:28, height:28, display:"inline-flex", alignItems:"center", justifyContent:"center",
        fontFamily:FONT_MONO, fontSize:11, fontWeight:700, color:tone,
        background:dim, border:`1px solid ${border}`, borderRadius:2,
      }}>{code}</span>
      <span style={{ minWidth:0 }}>
        <span style={{ display:"block", fontFamily:FONT_UI, fontSize:12.5, fontWeight:700, lineHeight:1.25 }}>{label}</span>
        <span style={{ display:"block", fontFamily:FONT_UI, fontSize:10.5, color:C.sub, lineHeight:1.35, marginTop:2 }}>{detail}</span>
      </span>
      <span style={{ display:"flex", alignItems:"center", gap:7 }}>
        <span style={{ fontFamily:FONT_MONO, fontSize:19, fontWeight:700, color:live?tone:C.faint, fontVariantNumeric:"tabular-nums" }}>{count}</span>
        {live && <span style={{ color:C.faint, display:"flex" }}>{Ic.chevR}</span>}
      </span>
    </button>
  );
}

export function TodayBoard({ items, onNavigate }) {
  const stamp = new Date().toLocaleDateString("id-ID",{weekday:"short",day:"numeric",month:"short"}).replace(/\./g,"").toUpperCase();
  const live = items; // items sudah hanya berisi barang aktif (bukan arsip/pulled/returned)
  const expired = live.filter(i=>i.days < 0);
  const pull = live.filter(i=>i.phase === "pull");
  const md = live.filter(i=>i.phase === "pending_md");
  const done = live.filter(i=>i.phase === "done_md" || i.phase === "sold_out");
  const tarik = expired.length + pull.length;
  const total = tarik + md.length;
  const safe = total === 0;
  const upgrade = md.filter(i=>i.needsUpgrade).length;

  return (
    <section style={{
      background:C.card, border:`1px solid ${C.line}`, borderRadius:4,
      marginBottom:14, overflow:"hidden",
    }}>
      <div style={{ padding:"13px 15px 12px", display:"flex", alignItems:"flex-start", justifyContent:"space-between", gap:12 }}>
        <div style={{ minWidth:0 }}>
          <div style={{ fontFamily:FONT_MONO, fontSize:9.5, fontWeight:500, color:C.sub, letterSpacing:".08em" }}>
            {stamp} <span style={{ color:C.faint }}>·</span> DAFTAR KERJA
          </div>
          <h2 style={{
            fontFamily:FONT_DISPLAY, fontSize:22, fontWeight:700, lineHeight:1.08,
            letterSpacing:"-.035em", margin:"6px 0 0", color:C.text, textWrap:"balance",
          }}>
            {safe ? "Rak aman hari ini." : `${total} barang perlu tindakan.`}
          </h2>
          <p style={{ fontFamily:FONT_UI, fontSize:11.5, lineHeight:1.45, color:C.sub, margin:"5px 0 0", maxWidth:245 }}>
            {safe ? "Tidak ada yang mendesak. Cek lagi besok sebelum toko buka." : "Mulai dari tanggal terdekat. Tap antrean untuk memfilter daftar."}
          </p>
        </div>
        <div style={{
          flexShrink:0, minWidth:54, padding:"7px 8px 6px", textAlign:"center",
          background:safe?C.greenDim:C.accentDim,
          border:`1px solid ${safe?C.greenBorder:C.accentBorder}`,
          borderRadius:2,
        }}>
          <div style={{
            fontFamily:FONT_DISPLAY, fontSize:26, fontWeight:700, lineHeight:.9,
            color:safe?C.green:C.accent, fontVariantNumeric:"tabular-nums",
          }}>{total}</div>
          <div style={{
            fontFamily:FONT_MONO, fontSize:7.5, fontWeight:700, letterSpacing:".1em",
            color:safe?C.green:C.accent, marginTop:4,
          }}>{safe ? "AMAN" : "AKSI"}</div>
        </div>
      </div>

      <QueueRow
        code="T" label="Tarik atau retur"
        detail={tarik ? `${expired.length} sudah lewat · ${pull.length} masuk H-7` : "Tidak ada barang yang harus keluar rak"}
        count={tarik} tone={C.rose} dim={C.roseDim} border={C.roseBorder}
        onClick={()=>onNavigate("end")}
      />
      <QueueRow
        code="M" label="Update harga rak"
        detail={md.length ? `${upgrade ? `${upgrade} diskon naik · ` : ""}tandai setelah label diganti` : "Semua harga rak sudah sesuai"}
        count={md.length} tone={C.amber} dim={C.amberDim} border={C.amberBorder}
        onClick={()=>onNavigate("pending_md")}
      />
      <QueueRow
        code="✓" label="Sudah markdown"
        detail={done.length ? "Tinggal tunggu H-7, lalu tarik" : "Belum ada barang yang selesai dimarkdown"}
        count={done.length} tone={C.green} dim={C.greenDim} border={C.greenBorder}
        onClick={()=>onNavigate("done_md")}
      />

      <div style={{
        display:"flex", alignItems:"center", justifyContent:"space-between", gap:10,
        padding:"8px 15px", background:C.bgSoft, borderTop:`1px solid ${C.line}`,
        fontFamily:FONT_MONO, fontSize:9.5, color:C.sub,
      }}>
        <span>{live.length} barang aktif</span>
        <span>{expired.length ? `${expired.length} lewat tanggal` : "tidak ada yang lewat"}</span>
      </div>
    </section>
  );
}


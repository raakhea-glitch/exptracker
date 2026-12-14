import React, { useState } from "react";
import { C, FONT_DISPLAY, FONT_UI, FONT_MONO } from "../theme.js";
import { GONDOLAS } from "../lib/sections.js";
import { getDays } from "../lib/expiry.js";
import { LocBadge } from "../components/ui.jsx";
import { Ic } from "../components/icons.jsx";
// ─── Laporan View ─────────────────────────────────────────────────────────────
export function LaporanView({ items, onBatalRetur }) {
  const [bulan, setBulan] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
  });

  const fmtBulan = b => new Date(b+"-01").toLocaleDateString("id-ID",{month:"long",year:"numeric"});
  const fmtTgl   = s => s ? new Date(s).toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"}) : "-";
  const fmtRp2   = n => "Rp "+Number(n).toLocaleString("id-ID");

  // Semua bulan yang ada data
  const allMonths = [...new Set(items.flatMap(i => {
    const ms = [];
    if (i.pulledAt)   ms.push(i.pulledAt.slice(0,7));
    if (i.returnedAt) ms.push(i.returnedAt.slice(0,7));
    if (i.addedAt)    ms.push(i.addedAt.slice(0,7));
    return ms;
  }))].sort().reverse();

  if (!allMonths.length) allMonths.push(bulan);

  // Filter item berdasarkan bulan dipilih
  const inMonth = (dateStr) => dateStr && dateStr.slice(0,7) === bulan;

  const pulled   = items.filter(i => inMonth(i.pulledAt));
  const returned = items.filter(i => inMonth(i.returnedAt));
  const expired  = items.filter(i => {
    const d = getDays(i.expDate);
    return d < 0 && inMonth(i.addedAt);
  });

  // Nilai total diretur (diselamatkan)
  const nilaiRetur = returned.reduce((s,i) => s+(parseFloat(i.price)||0)*(parseInt(i.qty)||1), 0);
  // Nilai total ditarik (loss)
  const nilaiTarik = pulled.reduce((s,i) => s+(parseFloat(i.price)||0)*(parseInt(i.qty)||1), 0);

  // Per gondola breakdown
  const gondolaBreakdown = Object.entries(GONDOLAS).map(([k,g]) => ({
    k, g,
    ditarik:   pulled.filter(i=>i.gondola===k).length,
    diretur:   returned.filter(i=>i.gondola===k).length,
    tanpaLokasi: pulled.filter(i=>!i.gondola).length,
  }));

  // Chart data — tarik vs retur per minggu dalam bulan
  const getWeek = dateStr => {
    if (!dateStr) return null;
    const d = new Date(dateStr);
    return Math.ceil(d.getDate() / 7);
  };
  const weekData = [1,2,3,4,5].map(w => ({
    w,
    label: `Minggu ${w}`,
    tarik:  pulled.filter(i=>getWeek(i.pulledAt)===w).length,
    retur:  returned.filter(i=>getWeek(i.returnedAt)===w).length,
  })).filter(w => w.tarik > 0 || w.retur > 0);

  const maxBar = Math.max(...weekData.map(w=>Math.max(w.tarik,w.retur)), 1);

  // Share laporan sebagai teks
  const shareReport = () => {
    const text = `📊 *LAPORAN EKSPIRASI — ${fmtBulan(bulan)}*

` +
      `🚨 Ditarik dari rak : ${pulled.length} item
` +
      `🔄 Diretur supplier : ${returned.length} item
` +
      `💀 Expired          : ${expired.length} item
` +
      `💰 Nilai diretur    : ${fmtRp2(nilaiRetur)}

` +
      `*Per Gondola:*
` +
      gondolaBreakdown.map(g=>
        `${g.g.label}: ${g.ditarik} ditarik, ${g.diretur} diretur`
      ).join("\n") +
      "\n\n_Dibuat dari ExpTracker_";

    if (navigator.share) {
      navigator.share({ title:"Laporan ExpTracker", text });
    } else {
      navigator.clipboard?.writeText(text);
      alert("Laporan disalin ke clipboard!");
    }
  };

  return (
    <div>
      {/* Pilih bulan */}
      <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:14 }}>
        <div style={{ fontFamily:FONT_DISPLAY,fontWeight:700,fontSize:19,letterSpacing:"-.03em",color:C.text }}>Laporan bulanan</div>
        <select value={bulan} onChange={e=>setBulan(e.target.value)} style={{ background:C.card,border:`1px solid ${C.line}`,borderRadius:2,padding:"7px 11px",color:C.text,fontSize:12,cursor:"pointer" }}>
          {allMonths.map(m=>(
            <option key={m} value={m}>{fmtBulan(m)}</option>
          ))}
        </select>
      </div>

      {/* Summary cards */}
      <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:9,marginBottom:12 }}>
        {[
          { l:"Ditarik dari rak", v:pulled.length,   ic:Ic.alert, c:C.rose,   sub:"item" },
          { l:"Diretur supplier", v:returned.length, ic:Ic.ret, c:C.purple, sub:"item" },
          { l:"Expired",          v:expired.length,  ic:Ic.close, c:C.slate,  sub:"item" },
          { l:"Nilai diretur",    v:fmtRp2(nilaiRetur), ic:Ic.tag, c:C.green, sub:"diselamatkan" },
        ].map(s=>(
          <div key={s.l} style={{ background:C.card,border:`1px solid ${C.line}`,borderRadius:2,padding:"12px 12px" }}>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:10 }}>
              <span style={{ fontFamily:FONT_MONO,fontSize:8.5,color:C.sub,letterSpacing:".06em" }}>{s.l.toUpperCase()}</span>
              <span style={{ color:s.c,display:"flex",opacity:.85 }}>{s.ic}</span>
            </div>
            <div style={{ fontFamily:FONT_DISPLAY,fontSize:s.v.toString().startsWith("Rp")?17:24,fontWeight:700,color:s.c,lineHeight:1,fontVariantNumeric:"tabular-nums",letterSpacing:"-.03em" }}>{s.v}</div>
            <div style={{ fontFamily:FONT_MONO,fontSize:8.5,color:C.sub,marginTop:4 }}>{s.sub}</div>
          </div>
        ))}
      </div>

      {/* Tabel per Gondola */}
      <div style={{ background:C.card,border:`1px solid ${C.line}`,borderRadius:3,padding:"14px",marginBottom:12 }}>
        <div style={{ fontFamily:FONT_DISPLAY,fontWeight:700,fontSize:15,letterSpacing:"-.02em",color:C.text,marginBottom:12 }}>Breakdown per gondola</div>
        <div style={{ display:"grid",gridTemplateColumns:"auto 1fr 1fr 1fr",gap:"8px 12px",alignItems:"center" }}>
          <div style={{ fontFamily:FONT_MONO,fontSize:8.5,color:C.sub,letterSpacing:".04em" }}>GONDOLA</div>
          <div style={{ fontFamily:FONT_MONO,fontSize:8.5,color:C.sub,textAlign:"center" }}>TARIK</div>
          <div style={{ fontFamily:FONT_MONO,fontSize:8.5,color:C.sub,textAlign:"center" }}>RETUR</div>
          <div style={{ fontFamily:FONT_MONO,fontSize:8.5,color:C.sub,textAlign:"center" }}>TOTAL</div>
          {Object.entries(GONDOLAS).map(([k,g])=>{
            const dit = pulled.filter(i=>i.gondola===k).length;
            const dir = returned.filter(i=>i.gondola===k).length;
            return (
              <React.Fragment key={k}>
                <div style={{ fontFamily:FONT_UI,fontWeight:700,fontSize:12,color:g.color }}>{g.label}</div>
                <div style={{ textAlign:"center",fontFamily:FONT_MONO,fontWeight:600,fontSize:13,color:dit>0?C.rose:C.faint }}>{dit}</div>
                <div style={{ textAlign:"center",fontFamily:FONT_MONO,fontWeight:600,fontSize:13,color:dir>0?C.purple:C.faint }}>{dir}</div>
                <div style={{ textAlign:"center",fontFamily:FONT_MONO,fontWeight:600,fontSize:13,color:C.text }}>{dit+dir}</div>
              </React.Fragment>
            );
          })}
          <div style={{ fontSize:11,color:C.faint,gridColumn:"1/-1",borderTop:`1px solid ${C.line}`,paddingTop:8,marginTop:4 }}>
            {pulled.filter(i=>!i.gondola).length > 0 && `*${pulled.filter(i=>!i.gondola).length} item tanpa lokasi gondola`}
          </div>
        </div>
      </div>

      {/* Bar Chart minggu */}
      {weekData.length > 0 && (
        <div style={{ background:C.card,border:`1px solid ${C.line}`,borderRadius:3,padding:"14px",marginBottom:12 }}>
          <div style={{ fontFamily:FONT_DISPLAY,fontWeight:700,fontSize:15,letterSpacing:"-.02em",color:C.text,marginBottom:14 }}>Aktivitas per minggu</div>
          <div style={{ display:"flex",alignItems:"flex-end",gap:10,height:120,paddingBottom:4 }}>
            {weekData.map(w=>(
              <div key={w.w} style={{ flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:3,height:"100%",justifyContent:"flex-end" }}>
                <div style={{ width:"100%",display:"flex",gap:2,alignItems:"flex-end",height:100,justifyContent:"center" }}>
                  {/* Bar tarik */}
                  <div style={{ flex:1,background:C.rose,borderRadius:"4px 4px 0 0",height:`${(w.tarik/maxBar)*100}%`,minHeight:w.tarik>0?4:0,transition:"height .4s" }}/>
                  {/* Bar retur */}
                  <div style={{ flex:1,background:C.purple,borderRadius:"4px 4px 0 0",height:`${(w.retur/maxBar)*100}%`,minHeight:w.retur>0?4:0,transition:"height .4s" }}/>
                </div>
                <div style={{ fontFamily:FONT_MONO,fontSize:9,color:C.sub }}>{w.label.replace("Minggu ","M")}</div>
                <div style={{ fontFamily:FONT_MONO,fontSize:8.5,color:C.sub }}>{w.tarik>0?`${w.tarik}↑`:""}{w.retur>0?` ${w.retur}↩`:""}</div>
              </div>
            ))}
          </div>
          <div style={{ display:"flex",gap:14,marginTop:8,justifyContent:"center" }}>
            <div style={{ display:"flex",alignItems:"center",gap:5 }}>
              <div style={{ width:10,height:10,borderRadius:3,background:C.rose }}/>
              <span style={{ fontSize:11,color:C.faint }}>Ditarik</span>
            </div>
            <div style={{ display:"flex",alignItems:"center",gap:5 }}>
              <div style={{ width:10,height:10,borderRadius:3,background:C.purple }}/>
              <span style={{ fontSize:11,color:C.faint }}>Diretur</span>
            </div>
          </div>
        </div>
      )}

      {/* Riwayat list */}
      <div style={{ background:C.card,border:`1px solid ${C.line}`,borderRadius:3,padding:"14px",marginBottom:12 }}>
        <div style={{ fontWeight:700,fontSize:12.5,color:C.sub,marginBottom:12 }}>Riwayat Tindakan</div>
        {[...pulled.map(i=>({...i,_aksi:"tarik",_tgl:i.pulledAt})),
          ...returned.map(i=>({...i,_aksi:"retur",_tgl:i.returnedAt}))
        ].sort((a,b)=>new Date(b._tgl)-new Date(a._tgl)).length === 0 ? (
          <div style={{ textAlign:"center",padding:"20px 0",color:C.faint,fontSize:12.5 }}>
            Belum ada riwayat di bulan {fmtBulan(bulan)}
          </div>
        ) : (
          [...pulled.map(i=>({...i,_aksi:"tarik",_tgl:i.pulledAt})),
           ...returned.map(i=>({...i,_aksi:"retur",_tgl:i.returnedAt}))
          ].sort((a,b)=>new Date(b._tgl)-new Date(a._tgl)).map((item,idx)=>(
            <div key={idx} style={{ display:"flex",alignItems:"center",gap:10,padding:"9px 0",borderBottom:idx<([...pulled.map(i=>({...i,_aksi:"tarik",_tgl:i.pulledAt})),...returned.map(i=>({...i,_aksi:"retur",_tgl:i.returnedAt}))].length-1)?`1px solid ${C.line}`:"none" }}>
              <div style={{ width:32,height:32,borderRadius:16,background:item._aksi==="tarik"?C.roseDim:C.purpleDim,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,fontSize:14,color:item._aksi==="tarik"?C.rose:C.purple }}>
                {item._aksi==="tarik"?Ic.alert:Ic.ret}
              </div>
              <div style={{ flex:1,minWidth:0 }}>
                <div style={{ fontWeight:600,fontSize:13,color:C.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap" }}>{item.name}</div>
                <div style={{ fontSize:10.5,color:C.faint,marginTop:1 }}>
                  {item._aksi==="tarik"?"Ditarik dari rak":"Diretur ke supplier"} · {fmtTgl(item._tgl)}
                  {item.returNote && <span style={{ color:C.sub }}> · {item.returNote}</span>}
                </div>
              </div>
              {item.gondola && <LocBadge gondola={item.gondola} section={item.section}/>}
              {item._aksi==="retur" && onBatalRetur && (
                <button onClick={()=>onBatalRetur(item.id)} style={{ background:"transparent",border:`1px solid ${C.line}`,color:C.faint,padding:"4px 9px",borderRadius:2,fontSize:10.5,fontWeight:600,cursor:"pointer",flexShrink:0,whiteSpace:"nowrap" }}>
                  Batal
                </button>
              )}
            </div>
          ))
        )}
      </div>

      {/* Share button */}
      <button onClick={shareReport} style={{ width:"100%",background:C.accent,border:"none",color:C.onAccent,padding:"13px",borderRadius:2,fontWeight:700,fontSize:14,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",gap:8,marginBottom:16 }}>
        Bagikan Laporan
      </button>
    </div>
  );
}



import React, { useState, useMemo, useRef } from "react";
import { C, FONT_DISPLAY, FONT_MONO } from "../theme.js";
import { fmtRp } from "../lib/utils.js";
import { SAP_KEY, loadSap, saveSap, sapCompare, parseSapFile } from "../lib/sap.js";
import { Ic } from "./icons.jsx";
export function SapImportModal({ onClose, items=[], onChanged, onSyncAll, onSyncNames, onSyncPrices }) {
  const [sap, setSap]   = useState(loadSap);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg]   = useState(null);
  const fileRef = useRef(null);
  const cmp = useMemo(()=>sapCompare(sap, items), [sap, items]);

  const syncNames = () => {
    if (!cmp.nameDiff.length) return;
    if (!confirm(`Ganti nama ${cmp.nameDiff.length} barang mengikuti SAP?\n\nNama lama akan tertimpa.`)) return;
    onSyncNames?.(cmp.nameDiff.map(d=>({ id:d.item.id, name:d.sap })));
    setMsg({ ok:true, txt:`${cmp.nameDiff.length} nama barang disamakan dengan SAP` });
    if (navigator.vibrate) navigator.vibrate([40,30,40]);
  };

  const syncPrices = () => {
    if (!cmp.priceDiff.length) return;
    if (!confirm(`Ganti harga ${cmp.priceDiff.length} barang mengikuti SAP?\n\nHarga lama akan tertimpa.`)) return;
    onSyncPrices?.(cmp.priceDiff.map(d=>({ id:d.item.id, price:d.sap })));
    setMsg({ ok:true, txt:`${cmp.priceDiff.length} harga disamakan dengan SAP` });
    if (navigator.vibrate) navigator.vibrate([40,30,40]);
  };

  const syncAll = () => {
    if (!cmp.diff.length) return;
    if (!confirm(`Samakan qty ${cmp.diff.length} barang dengan data SAP?`)) return;
    onSyncAll?.(cmp.diff.flatMap(d=>d.alloc));
    setMsg({ ok:true, txt:`${cmp.diff.length} barang disamakan dengan SAP` });
    if (navigator.vibrate) navigator.vibrate([40,30,40]);
  };

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true); setMsg(null);
    try {
      const { rows, count, skipped, priced } = await parseSapFile(file);
      if (!count) throw new Error("Tidak ada baris barang yang terbaca");
      const data = { updatedAt:new Date().toISOString(), fileName:file.name, count, priced, skipped, rows };
      if (!saveSap(data)) throw new Error("Penyimpanan HP penuh — file terlalu besar");
      setSap(data);
      onChanged?.();
      setMsg({ ok:true, txt:`Berhasil — ${count} barang terbaca, ${priced} punya harga${skipped?` · ${skipped} baris dilewati (barcode tidak valid)`:""}` });
      if (navigator.vibrate) navigator.vibrate(40);
    } catch (err) {
      setMsg({ ok:false, txt: err.message || "Gagal membaca file" });
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  };

  const clearSap = () => {
    if (!confirm("Hapus data stok SAP dari app?")) return;
    try { localStorage.removeItem(SAP_KEY); } catch {}
    setSap(null); setMsg(null); onChanged?.();
  };

  return (
    <div style={{ position:"fixed",inset:0,zIndex:400,background:"rgba(20,21,15,.55)",display:"flex",alignItems:"flex-end" }}>
      <div style={{ width:"100%",maxHeight:"90vh",overflowY:"auto",background:C.bgSoft,borderRadius:"3px 3px 0 0",padding:"14px 12px 32px",borderTop:`1px solid ${C.lineHi}` }}>
        <div style={{ width:36,height:3,background:C.lineHi,borderRadius:1,margin:"0 auto 14px" }}/>
        <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:14,padding:"0 2px" }}>
          <span style={{ fontFamily:FONT_DISPLAY,fontWeight:700,fontSize:21,letterSpacing:"-.035em",color:C.text }}>Import Stok SAP</span>
          <button onClick={onClose} aria-label="Tutup" style={{ background:"transparent",border:`1px solid ${C.lineHi}`,color:C.sub,width:36,height:36,borderRadius:2,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center" }}>{Ic.close}</button>
        </div>

        <div style={{ background:C.accentDim, border:`1px solid ${C.accentBorder}`, borderRadius:2, padding:"11px 13px", marginBottom:14, fontSize:12, color:C.sub, lineHeight:1.6 }}>
          Upload file stok on display dari SAP (.xls / .xlsx / .csv). Setelah itu, saat scan atau ketik barcode di form Tambah Barang, <b style={{color:C.accent}}>nama, qty, dan harga terisi otomatis</b>.
        </div>

        {sap ? (
          <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:2, padding:"12px 14px", marginBottom:14 }}>
            <div style={{ fontSize:10.5, color:C.faint, marginBottom:4 }}>DATA SAAT INI</div>
            <div style={{ fontSize:14, fontWeight:700, color:C.text }}>{sap.count.toLocaleString("id-ID")} barang{sap.priced!=null && <span style={{ fontSize:11.5, fontWeight:600, color:C.sub }}> · {sap.priced.toLocaleString("id-ID")} punya harga</span>}</div>
            <div style={{ fontSize:11.5, color:C.sub, marginTop:3 }}>
              {sap.fileName} · diimport {new Date(sap.updatedAt).toLocaleString("id-ID",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}
            </div>
            {new Date(sap.updatedAt).toDateString() !== new Date().toDateString() && (
              <div style={{ fontSize:11.5, color:C.amber, marginTop:7, fontWeight:600 }}>
                Data bukan dari hari ini — import ulang file SAP terbaru agar qty akurat.
              </div>
            )}
          </div>
        ) : (
          <div style={{ fontSize:12, color:C.faint, textAlign:"center", padding:"10px 0 16px" }}>Belum ada data SAP yang diimport.</div>
        )}

        {sap && (cmp.same.length+cmp.diff.length+cmp.missing.length)>0 && (
          <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:2, padding:"12px 14px", marginBottom:14 }}>
            <div style={{ fontSize:10.5, color:C.faint, marginBottom:8 }}>SINKRON DENGAN BARANG DI APP</div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:8, textAlign:"center" }}>
              <div style={{ background:C.greenDim, borderRadius:2, padding:"8px 4px" }}>
                <div style={{ fontSize:18, fontWeight:800, color:C.green }}>{cmp.same.length}</div>
                <div style={{ fontSize:10.5, color:C.sub }}>Cocok</div>
              </div>
              <div style={{ background:C.amberDim, borderRadius:2, padding:"8px 4px" }}>
                <div style={{ fontSize:18, fontWeight:800, color:C.amber }}>{cmp.diff.length}</div>
                <div style={{ fontSize:10.5, color:C.sub }}>Selisih</div>
              </div>
              <div style={{ background:C.cardHi, borderRadius:2, padding:"8px 4px" }}>
                <div style={{ fontSize:18, fontWeight:800, color:C.sub }}>{cmp.missing.length}</div>
                <div style={{ fontSize:10.5, color:C.sub }}>Tak ada di SAP</div>
              </div>
            </div>
            {cmp.diff.length>0 && (
              <>
                <div style={{ maxHeight:200, overflowY:"auto", marginTop:10, display:"flex", flexDirection:"column", gap:5 }}>
                  {cmp.diff.map(d=>(
                    <div key={d.key} style={{ display:"flex", justifyContent:"space-between", gap:8, fontSize:11.5, color:C.text, background:C.cardHi, borderRadius:2, padding:"6px 9px" }}>
                      <span style={{ overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", minWidth:0 }}>{d.name}{d.items.length>1 && <span style={{ color:C.faint }}> · {d.items.length} exp</span>}</span>
                      <span style={{ color:C.amber, fontWeight:700, whiteSpace:"nowrap" }}>app {d.app} → SAP {d.sap}</span>
                    </div>
                  ))}
                </div>
                {cmp.diff.some(d=>d.items.length>1) && (
                  <div style={{ fontSize:10.5, color:C.faint, marginTop:8, lineHeight:1.5 }}>
                    Barcode dengan beberapa exp: qty SAP adalah total semua batch. Selisih turun dikurangi dari exp terlama dulu.
                  </div>
                )}
                <button onClick={syncAll} style={{ width:"100%", marginTop:10, background:C.amber, border:"none", color:C.onAccent, padding:12, borderRadius:2, fontWeight:700, fontSize:13, cursor:"pointer" }}>
                  Samakan semua ({cmp.diff.length}) dengan SAP
                </button>
              </>
            )}
            {cmp.diff.length===0 && cmp.same.length>0 && (
              <div style={{ fontSize:11.5, color:C.green, marginTop:9, fontWeight:600, textAlign:"center" }}>✓ Semua qty yang cocok barcode sudah sama dengan SAP</div>
            )}
          </div>
        )}

        {sap && cmp.nameDiff.length>0 && (
          <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:2, padding:"12px 14px", marginBottom:14 }}>
            <div style={{ fontSize:10.5, color:C.faint, marginBottom:8 }}>NAMA BERBEDA DENGAN SAP ({cmp.nameDiff.length})</div>
            <div style={{ maxHeight:200, overflowY:"auto", display:"flex", flexDirection:"column", gap:5 }}>
              {cmp.nameDiff.map(d=>(
                <div key={d.item.id} style={{ fontSize:11.5, background:C.cardHi, borderRadius:2, padding:"6px 9px", lineHeight:1.4 }}>
                  <div style={{ color:C.faint, textDecoration:"line-through" }}>{d.cur}</div>
                  <div style={{ color:C.text, fontWeight:600 }}>{d.sap}</div>
                </div>
              ))}
            </div>
            <button onClick={syncNames} style={{ width:"100%", marginTop:10, background:"transparent", border:`1px solid ${C.accentBorder}`, color:C.accent, padding:12, borderRadius:2, fontWeight:700, fontSize:13, cursor:"pointer" }}>
              Samakan nama ({cmp.nameDiff.length}) dengan SAP
            </button>
          </div>
        )}

        {sap && cmp.priceDiff.length>0 && (
          <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:2, padding:"12px 14px", marginBottom:14 }}>
            <div style={{ fontSize:10.5, color:C.faint, marginBottom:8 }}>HARGA BERBEDA DENGAN SAP ({cmp.priceDiff.length})</div>
            <div style={{ maxHeight:200, overflowY:"auto", display:"flex", flexDirection:"column", gap:5 }}>
              {cmp.priceDiff.map(d=>(
                <div key={d.item.id} style={{ display:"flex", justifyContent:"space-between", gap:8, fontSize:11.5, background:C.cardHi, borderRadius:2, padding:"6px 9px" }}>
                  <span style={{ color:C.text, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", minWidth:0 }}>{d.item.name}</span>
                  <span style={{ color:C.amber, fontWeight:700, whiteSpace:"nowrap", fontVariantNumeric:"tabular-nums" }}>{d.cur>0 ? fmtRp(d.cur) : "kosong"} → {fmtRp(d.sap)}</span>
                </div>
              ))}
            </div>
            <button onClick={syncPrices} style={{ width:"100%", marginTop:10, background:"transparent", border:`1px solid ${C.accentBorder}`, color:C.accent, padding:12, borderRadius:2, fontWeight:700, fontSize:13, cursor:"pointer" }}>
              Samakan harga ({cmp.priceDiff.length}) dengan SAP
            </button>
          </div>
        )}

        {msg && (
          <div style={{ background:msg.ok?C.greenDim:C.roseDim, border:`1px solid ${msg.ok?C.greenBorder:C.roseBorder}`, borderRadius:2, padding:"9px 12px", marginBottom:14, fontSize:12, color:msg.ok?C.green:C.rose, fontWeight:600 }}>
            {msg.txt}
          </div>
        )}

        <input ref={fileRef} type="file" accept=".xls,.xlsx,.csv" onChange={handleFile} style={{ display:"none" }}/>
        <button onClick={()=>fileRef.current?.click()} disabled={busy} style={{ width:"100%", background:C.accent, border:"none", color:C.onAccent, padding:13, borderRadius:2, fontWeight:700, fontSize:14, cursor:busy?"wait":"pointer", opacity:busy?.6:1, marginBottom:8 }}>
          {busy ? "Membaca file..." : (sap ? "Ganti dengan file baru" : "Pilih file SAP")}
        </button>
        {sap && (
          <button onClick={clearSap} style={{ width:"100%", background:"transparent", border:`1px solid ${C.line}`, color:C.faint, padding:11, borderRadius:2, fontSize:12.5, cursor:"pointer" }}>
            Hapus data SAP
          </button>
        )}

        <div style={{ marginTop:16, fontSize:11, color:C.faint, lineHeight:1.7 }}>
          <b style={{color:C.sub}}>Kolom yang dibaca:</b> <code style={{background:C.cardHi,padding:"1px 5px",borderRadius:4}}>barcode</code>, <code style={{background:C.cardHi,padding:"1px 5px",borderRadius:4}}>Article Description</code>, <code style={{background:C.cardHi,padding:"1px 5px",borderRadius:4}}>qty</code>. Baris header boleh tidak di baris pertama.
        </div>
      </div>
    </div>
  );
}


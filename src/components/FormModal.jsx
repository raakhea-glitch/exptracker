import React, { useState, useMemo, useRef } from "react";
import { C, FONT_DISPLAY, FONT_UI, FONT_MONO, getMDC } from "../theme.js";
import { getDays, getMd } from "../lib/expiry.js";
import { fmtRp } from "../lib/utils.js";
import { normBarcode, sapLookup, loadSap } from "../lib/sap.js";
import { Ic } from "./icons.jsx";
import { BarcodeScanner } from "./BarcodeScanner.jsx";
import { GondolaPicker } from "./GondolaPicker.jsx";
// ─── Form Modal ────────────────────────────────────────────────────────────────
export function FormModal({ initial, onSave, onClose, allItems=[] }) {
  const [f, setF] = useState(initial);
  const [showScanner,  setShowScanner]  = useState(false);
  const [isListening,  setIsListening]  = useState(false);
  const recognRef = useRef(null);

  const startVoice = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { alert("Browser tidak support input suara. Coba Chrome di Android."); return; }
    const r = new SR();
    r.lang = "id-ID";
    r.interimResults = false;
    r.maxAlternatives = 1;
    r.onstart  = () => { setIsListening(true); if(navigator.vibrate) navigator.vibrate(30); };
    r.onend    = () => setIsListening(false);
    r.onerror  = () => setIsListening(false);
    r.onresult = (e) => {
      const txt = e.results[0][0].transcript;
      set("name", txt);
      setIsListening(false);
    };
    recognRef.current = r;
    r.start();
  };

  const stopVoice = () => {
    recognRef.current?.stop();
    setIsListening(false);
  };
  const [forceAdd,   setForceAdd]   = useState(false);
  const [formErr,    setFormErr]    = useState(null);
  const sap = useMemo(()=>loadSap(), []);
  const set = (k,v) => {
    setFormErr(null);
    setF(p=>{
      const next = { ...p, [k]:v };
      // Barang baru: begitu barcode cocok dengan data SAP, nama & qty terisi otomatis
      if (k==="barcode" && !p.id) {
        const hit = sapLookup(sap, v);
        if (hit) {
          next.name = hit.name;
          // qty SAP = total semua exp → kurangi qty batch lain yang sudah tercatat
          const other = allItems.filter(i=>normBarcode(i.barcode)===normBarcode(v) && !i.pulled && !i.returned && !i.archived).reduce((a,i)=>a+(parseInt(i.qty)||0),0);
          next.qty = String(Math.max(0, (parseInt(hit.qty)||0) - other));
          if (hit.price>0 && !(parseFloat(p.price)>0)) next.price = String(hit.price);
        }
      }
      return next;
    });
    if (k==="barcode") setForceAdd(false); // reset saat barcode berubah
  };
  const sapHit = sapLookup(sap, f.barcode);

  // Cek duplikat barcode
  // Hanya dianggap dobel kalau barcode DAN exp sama. Barcode sama + exp beda = batch baru (boleh langsung).
  const bcKey = normBarcode(f.barcode.trim());
  const sameBarcode = f.barcode.trim().length > 0
    ? allItems.filter(i => normBarcode(i.barcode)===bcKey && i.id!==(initial.id||null) && !i.pulled && !i.returned && !i.archived)
    : [];
  const dupItem = !forceAdd ? (sameBarcode.find(i => !f.expDate || i.expDate===f.expDate) || null) : null;
  const otherBatches = f.expDate ? sameBarcode.filter(i => i.expDate!==f.expDate) : [];
  const existingQty  = sameBarcode.reduce((a,i)=>a+(parseInt(i.qty)||0), 0);
  const days   = f.expDate ? getDays(f.expDate) : null;
  const rawMdPrev = days!==null ? getMd(days, f.isImport) : null;
  const isH30Prev = days!==null && days>=0 && days<=30;
  // Kalau toggle "Bisa Retur" aktif, skip semua preview diskon — tampilkan info retur H-30 saja
  const mdPrev = rawMdPrev;

  const submit = () => {
    if (!f.barcode.trim()) { setFormErr("Barcode belum diisi."); return; }
    if (!f.name.trim())    { setFormErr("Nama barang belum diisi."); return; }
    if (!f.expDate)        { setFormErr("Tanggal exp belum diisi."); return; }
    setFormErr(null);
    onSave({ ...f, canReturn:false, qty:parseInt(f.qty)||0, price:parseFloat(f.price)||0 });
  };

  return (
    <>
      {showScanner && (
        <BarcodeScanner
          onResult={code => { set("barcode", code); setShowScanner(false); }}
          onClose={() => setShowScanner(false)}
        />
      )}
      <div style={{ position:"fixed",inset:0,zIndex:300,background:"rgba(20,21,15,.55)",display:"flex",alignItems:"flex-end" }}>
        <div style={{ width:"100%",maxHeight:"94vh",overflowY:"auto",background:C.bgSoft,borderRadius:"3px 3px 0 0",padding:"14px 12px 36px",borderTop:`1px solid ${C.lineHi}` }}>
          <div style={{ width:36,height:3,background:C.lineHi,borderRadius:1,margin:"0 auto 14px" }}/>
          <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16,padding:"0 2px" }}>
            <span style={{ fontFamily:FONT_DISPLAY,fontWeight:700,fontSize:22,letterSpacing:"-.035em",color:C.text }}>{f.id?"Edit barang":"Tambah barang"}</span>
            <button onClick={onClose} aria-label="Tutup" style={{ background:"transparent",border:`1px solid ${C.lineHi}`,color:C.sub,width:36,height:36,borderRadius:2,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center" }}>{Ic.close}</button>
          </div>

          {/* Tipe */}
          <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:14 }}>
            {[{v:false,l:"Lokal",s:"Diskon 30–70%",c:C.green},{v:true,l:"Impor",s:"Diskon 70% di H-30",c:C.purple}].map(t=>(
              <div key={t.v} onClick={()=>set("isImport",t.v)} style={{ padding:"11px 12px",borderRadius:2,border:`1.5px solid ${f.isImport===t.v?t.c:C.line}`,background:f.isImport===t.v?`${t.c}15`:"transparent",cursor:"pointer" }}>
                <div style={{ fontWeight:700,fontSize:13,color:f.isImport===t.v?t.c:C.sub }}>{t.l}</div>
                <div style={{ fontSize:10,color:C.faint,marginTop:2 }}>{t.s}</div>
              </div>
            ))}
          </div>

          <div style={{ display:"grid",gap:11,marginBottom:11 }}>
            <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:8 }}>
              <div>
                <div style={{ fontSize:10.5,color:C.sub,marginBottom:5,fontWeight:600 }}>Barcode</div>
                <div style={{ display:"flex",gap:7 }}>
                  <input value={f.barcode} onChange={e=>set("barcode",e.target.value)} placeholder="Scan / ketik" style={{ flex:1,minWidth:0,background:C.bg,border:`1px solid ${C.line}`,borderRadius:2,padding:"10px 11px",color:C.text,fontSize:12.5,fontFamily:FONT_MONO }}/>
                  <button type="button" onClick={()=>setShowScanner(true)} style={{ width:42,height:42,background:C.accent,border:"none",borderRadius:2,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,color:C.onAccent }} title="Pindai barcode">
                    {Ic.camera}
                  </button>
                </div>
                {sapHit && (
                  <div style={{ fontSize:10.5, color:C.green, marginTop:5, fontWeight:600 }}>
                    ✓ Data SAP: stok {sapHit.qty}{sapHit.price>0 && ` · harga ${fmtRp(sapHit.price)}`}{existingQty>0 && !f.id && ` (total semua exp; batch lain sudah ${existingQty})`}
                    {f.id && String(sapHit.qty)!==String(f.qty) && (
                      <button type="button" onClick={()=>setF(p=>({...p,qty:String(sapHit.qty)}))} style={{ marginLeft:8, background:"transparent", border:`1px solid ${C.greenBorder}`, color:C.green, borderRadius:2, padding:"1px 7px", fontSize:10, cursor:"pointer" }}>
                        pakai qty SAP
                      </button>
                    )}
                  </div>
                )}
                {sap && !sapHit && f.barcode.trim().length>=8 && (
                  <div style={{ fontSize:10.5, color:C.amber, marginTop:5 }}>Tidak ada di data SAP — isi manual</div>
                )}
              </div>

              {/* Duplicate barcode warning */}
              {dupItem && (
                <div style={{ gridColumn:"1/-1", background:C.amberDim, border:`1px solid ${C.amberBorder}`, borderRadius:2, padding:"11px 13px" }}>
                  <div style={{ display:"flex", alignItems:"flex-start", gap:10 }}>
                    <div style={{ flexShrink:0, color:C.amber, paddingTop:1 }}>{Ic.alert}</div>
                    <div style={{ flex:1 }}>
                      <div style={{ fontWeight:700, fontSize:12.5, color:C.amber, marginBottom:4 }}>
                        Barcode dan exp ini sudah ada di sistem!
                      </div>
                      <div style={{ fontSize:12, color:C.text, fontWeight:600, marginBottom:2 }}>{dupItem.name}</div>
                      <div style={{ fontSize:11, color:C.sub, marginBottom:8 }}>
                        Exp: {dupItem.expDate && new Date(dupItem.expDate).toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"})}
                        {dupItem.gondola ? ` · ${dupItem.section||dupItem.gondola}` : ""}
                        {" · "}{getDays(dupItem.expDate) >= 0 ? `Sisa ${getDays(dupItem.expDate)} hari` : "Sudah expired"}
                      </div>
                      <div style={{ display:"flex", gap:7 }}>
                        <button onClick={()=>setForceAdd(true)} style={{ flex:1, background:"transparent", border:`1px solid ${C.amberBorder}`, color:C.amber, padding:"7px", borderRadius:2, fontSize:11.5, fontWeight:700, cursor:"pointer" }}>
                          Tetap Tambah (Beda Batch)
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {!dupItem && otherBatches.length>0 && (
                <div style={{ gridColumn:"1/-1", background:C.cardHi, border:`1px solid ${C.line}`, borderRadius:2, padding:"9px 12px", fontSize:11.5, color:C.sub, lineHeight:1.5 }}>
                  Barcode ini sudah ada dengan exp lain: {otherBatches.map(i=>`${new Date(i.expDate).toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"2-digit"})} (${i.qty} pcs)`).join(", ")}. Barang ini dicatat sebagai <b style={{ color:C.text }}>batch baru</b>.
                </div>
              )}

              <div>
                <div style={{ fontSize:10.5,color:C.sub,marginBottom:5,fontWeight:600 }}>Tanggal exp</div>
                <input type="date" value={f.expDate} onChange={e=>set("expDate",e.target.value)} style={{ width:"100%",background:C.bg,border:`1px solid ${C.line}`,borderRadius:2,padding:"10px 11px",color:C.text,fontSize:12.5,fontFamily:FONT_MONO,colorScheme:document.documentElement.dataset.theme==="dark"?"dark":"light" }}/>
              </div>
            </div>

            <div>
              <div style={{ fontSize:10.5,color:C.sub,marginBottom:5,fontWeight:600 }}>Nama barang</div>
              <div style={{ display:"flex", gap:7 }}>
                <input
                  value={f.name}
                  onChange={e=>set("name",e.target.value)}
                  placeholder={isListening?"Mendengarkan...":"Nama produk"}
                  style={{ flex:1, background:isListening?`${C.rose}18`:C.bg, border:`1px solid ${isListening?C.rose:C.line}`, borderRadius:2, padding:"10px 11px", color:C.text, fontSize:14, transition:"all .2s" }}
                />
                <button
                  type="button"
                  onClick={isListening ? stopVoice : startVoice}
                  style={{ width:44, height:44, borderRadius:2, border:`1px solid ${isListening?C.rose:C.line}`, background:isListening?C.roseDim:C.cardHi, color:isListening?C.rose:C.sub, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, fontSize:20, transition:"all .2s", animation:isListening?"micPulse 1s ease-in-out infinite":"none" }}
                  title={isListening?"Tap untuk stop":"Tap untuk input suara"}
                >
                  {Ic.mic}
                </button>
              </div>
              {isListening && (
                <div style={{ display:"flex", alignItems:"center", gap:6, marginTop:5 }}>
                  <div style={{ display:"flex", gap:2 }}>
                    {[0,1,2,3].map(i=>(
                      <div key={i} style={{ width:3, background:C.rose, borderRadius:2, animation:`voiceBar .6s ease-in-out ${i*0.12}s infinite alternate`, minHeight:3 }}/>
                    ))}
                  </div>
                  <span style={{ fontSize:11, color:C.rose, fontWeight:600 }}>Sedang mendengarkan — ucapkan nama barang</span>
                </div>
              )}
            </div>

            <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:8 }}>
              <div>
                <div style={{ fontSize:10.5,color:C.sub,marginBottom:5,fontWeight:600 }}>Harga normal</div>
                <input type="number" value={f.price} onChange={e=>set("price",e.target.value)} placeholder="0" style={{ width:"100%",background:C.bg,border:`1px solid ${C.line}`,borderRadius:2,padding:"10px 11px",color:C.text,fontSize:12.5,fontFamily:FONT_MONO }}/>
              </div>
              <div>
                <div style={{ fontSize:10.5,color:C.sub,marginBottom:5,fontWeight:600 }}>Qty / stok</div>
                <input type="number" value={f.qty} onChange={e=>set("qty",e.target.value)} min="0" placeholder="1" style={{ width:"100%",background:C.bg,border:`1px solid ${C.line}`,borderRadius:2,padding:"10px 11px",color:C.text,fontSize:12.5,fontFamily:FONT_MONO }}/>
              </div>
            </div>

            <div style={{ background:C.bg,border:`1px solid ${C.line}`,borderRadius:2,padding:"12px 13px" }}>
              <GondolaPicker gondola={f.gondola||null} section={f.section||null} onChange={(g,s)=>setF(p=>({...p,gondola:g,section:s}))}/>
            </div>

            {/* Warning tanggal backdate / expired */}
            {days !== null && days < 0 && (
              <div style={{ background:C.roseDim,border:`1px solid ${C.roseBorder}`,borderRadius:2,padding:"10px 13px",display:"flex",alignItems:"center",gap:8 }}>
                <span style={{ color:C.rose, display:"inline-flex" }}>{Ic.alert}</span>
                <div>
                  <div style={{ fontSize:12.5,color:C.rose,fontWeight:700 }}>Tanggal sudah lewat!</div>
                  <div style={{ fontSize:11,color:C.sub,marginTop:2 }}>Barang sudah expired {Math.abs(days)} hari lalu. Pastikan tanggal benar.</div>
                </div>
              </div>
            )}
            {mdPrev?.pct>0 && days!==null && days>=0 && (
              <div style={{ background:getMDC()[mdPrev.tier].d,border:`1px solid ${getMDC()[mdPrev.tier].b}`,borderRadius:2,padding:"10px 13px",display:"flex",alignItems:"center",gap:8 }}>
                <span style={{ color:getMDC()[mdPrev.tier].t }}>{Ic.tag}</span>
                <span style={{ fontSize:12.5,color:getMDC()[mdPrev.tier].t,fontWeight:700 }}>
                  Otomatis diskon {mdPrev.pct}%{f.price>0&&` — ${fmtRp(f.price*(1-mdPrev.pct/100))}`}
                </span>
              </div>
            )}

          </div>

          {formErr && (
            <div role="alert" style={{ background:C.roseDim, border:`1px solid ${C.roseBorder}`, borderRadius:2, padding:"9px 12px", marginTop:10, fontSize:12, color:C.rose, fontWeight:600 }}>
              {formErr}
            </div>
          )}

          <div style={{ display:"grid",gridTemplateColumns:"1fr auto",gap:8,marginTop:6,position:"sticky",bottom:0,background:C.bgSoft,paddingTop:10 }}>
            <button onClick={submit} disabled={!!dupItem} style={{ background:dupItem?C.slateDim:C.accent,border:`1px solid ${dupItem?C.slateBorder:C.accent}`,color:dupItem?C.sub:C.onAccent,padding:13,borderRadius:2,fontWeight:700,fontSize:13.5,cursor:dupItem?"not-allowed":"pointer",opacity:dupItem?.7:1,fontFamily:FONT_UI }}>
              {f.id?"Simpan perubahan":"Tambah barang"}
            </button>
            <button onClick={onClose} style={{ background:"transparent",border:`1px solid ${C.line}`,color:C.sub,padding:"13px 18px",borderRadius:2,fontSize:12.5,cursor:"pointer",fontFamily:FONT_UI }}>
              Batal
            </button>
          </div>
        </div>
      </div>
    </>
  );
}



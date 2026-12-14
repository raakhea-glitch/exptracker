import React, { useState, useEffect, useMemo, useRef } from "react";
import { enrich } from "./lib/expiry.js";
import { loadSap, sapGroups, applyQty } from "./lib/sap.js";
import { GONDOLAS, SECTIONS } from "./lib/sections.js";
import { load, persist } from "./lib/storage.js";
import { TG_KEY_LASTSENT, getTgConfig, sendTelegram, buildDailySummary } from "./lib/telegram.js";
import { FONT_DISPLAY, FONT_UI, FONT_MONO, C, setTheme } from "./theme.js";
import { Ic } from "./components/icons.jsx";
import { TodayBoard } from "./components/TodayBoard.jsx";
import { ActionCard } from "./components/ActionCard.jsx";
import { FormModal } from "./components/FormModal.jsx";
import { GondolaMapView } from "./components/GondolaMapView.jsx";
import { SplashScreen } from "./components/SplashScreen.jsx";
import { TelegramSetupModal } from "./components/TelegramSetupModal.jsx";
import { SapImportModal } from "./components/SapImportModal.jsx";
import { FilterSheet } from "./components/FilterSheet.jsx";
import { Analytics } from "./views/Analytics.jsx";
import { LaporanView } from "./views/LaporanView.jsx";
import { CatatanView } from "./views/CatatanView.jsx";
import { JadwalCekView } from "./views/JadwalCekView.jsx";
import { ArsipView } from "./views/ArsipView.jsx";

// ─── ROOT ────────────────────────────────────────────────────────────────────
const BLANK = { barcode:"",name:"",expDate:"",canReturn:false,isImport:false,price:"",qty:"1",gondola:null,section:null };

export default function App() {
  const [isDark,     setIsDark]     = useState(()=>{ try{return localStorage.getItem("exptheme")==="dark"}catch{return false} });
  const [showMore,   setShowMore]   = useState(false);
  const [showTgSetup,setShowTgSetup]= useState(false);
  const [showSap,    setShowSap]    = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [sap,        setSap]        = useState(loadSap);
  const [showSplash, setShowSplash] = useState(true);
  const [raw,        setRaw]        = useState(load);
  const [formData, setFormData] = useState(null);
  const [search,   setSearch]   = useState("");
  const [tab,      setTab]      = useState("today");
  const [filterG,  setFilterG]  = useState(null);
  const [filterS,  setFilterS]  = useState(null);
  const [filterType,setFilterType]=useState("all");
  const [phaseF,   setPhaseF]   = useState("all");
  const [sortBy,   setSortBy]   = useState("urgency");
  const [toast,    setToast]    = useState(null);

  useEffect(()=>persist(raw),[raw]);

  // Apply theme
  setTheme(isDark);
  useEffect(()=>{
    document.documentElement.dataset.theme = isDark ? "dark" : "light";
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", isDark ? "#151611" : "#E9E6D9");
  }, [isDark]);
  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    try { localStorage.setItem("exptheme", next?"dark":"light"); } catch{}
  };
  const t_ = (m,type="ok") => { setToast({m,type}); setTimeout(()=>setToast(null),2400); };

  const headRef = useRef(null);
  const [headH, setHeadH] = useState(104);
  useEffect(()=>{
    const m = () => { if (headRef.current) setHeadH(headRef.current.offsetHeight); };
    m(); window.addEventListener("resize", m);
    return ()=>window.removeEventListener("resize", m);
  },[showSplash, showMore]);

  const allItems = useMemo(()=>raw.map(enrich),[raw]);
  const sapMap   = useMemo(()=>{ const m = new Map(); for (const g of sapGroups(sap, raw).groups) m.set(g.key, g); return m; },[sap, raw]);
  // Board, widget, peta, dan analitik hanya menghitung barang yang masih ada di rak:
  // bukan arsip, bukan yang sudah ditarik/diretur (mereka pindah ke Laporan/Arsip).
  const items    = useMemo(()=>allItems.filter(i=>!i.archived && !i.pulled && !i.returned),[allItems]);

  // Sekali saat app dibuka: barang markdown yang sudah habis (qty 0) langsung diarsipkan
  useEffect(()=>{
    setRaw(p=>{
      let changed = false;
      const now = new Date().toISOString();
      const next = p.map(i=>{
        if (i.archived || i.pulled || i.returned) return i;
        if (enrich(i).phase!=="sold_out") return i;
        changed = true;
        return { ...i, archived:true, archivedAt:now, archiveReason:"habis" };
      });
      return changed ? next : p;
    });
  },[]);

  // Auto-kirim ringkasan Telegram sekali per hari saat app dibuka
  useEffect(() => {
    const { token, chatId } = getTgConfig();
    if (!token || !chatId) return;
    const today = new Date().toISOString().slice(0,10);
    let lastSent = null;
    try { lastSent = localStorage.getItem(TG_KEY_LASTSENT); } catch {}
    if (lastSent === today) return; // sudah kirim hari ini

    const timer = setTimeout(async () => {
      const msg = buildDailySummary(items);
      const res = await sendTelegram(msg);
      if (res.ok) {
        try { localStorage.setItem(TG_KEY_LASTSENT, today); } catch {}
      }
    }, 2500); // delay biar tidak ganggu splash screen

    return () => clearTimeout(timer);
  }, [items]);

  const openAdd  = ()    => setFormData({...BLANK});
  // Edit hanya membawa field mentah yang bisa diubah form. Field turunan dari enrich()
  // (days, md, urg, phase, orig, ...) tidak boleh ikut tersimpan ke localStorage.
  const openEdit = item => setFormData({
    id:item.id, barcode:item.barcode||"", name:item.name||"", expDate:item.expDate||"",
    isImport:!!item.isImport, price:item.price||"", qty:String(item.qty??1),
    gondola:item.gondola||null, section:item.section||null,
    markedDown:!!item.markedDown, lastMdPct:item.lastMdPct??null,
  });
  const close    = ()    => setFormData(null);

  const saveItem = data => {
    if(navigator.vibrate) navigator.vibrate(35);
    const now = new Date().toISOString();
    if (data.id) {
      setRaw(p=>p.map(i=>i.id===data.id?{...i,...data,updatedAt:now}:i));
      t_("Perubahan disimpan");
    } else {
      setRaw(p=>[{...data,id:Date.now(),markedDown:false,addedAt:now,updatedAt:now},...p]);
      t_("Barang ditambahkan");
    }
    close();
  };

  const onMd  = (id, pct) => {
    setRaw(p=>p.map(i=>{
      if (i.id!==id) return i;
      const next = !i.markedDown;
      return { ...i, markedDown:next, lastMdPct: next ? (pct||0) : null };
    }));
    if(navigator.vibrate) navigator.vibrate(40);
    t_("Status markdown diperbarui");
  };
  const onQty = (id,v)=>{
    const it = raw.find(i=>i.id===id);
    if (it && v===0 && it.markedDown && (parseInt(it.qty)||0)>0) t_("Habis — dipindah ke Arsip");
    // applyQty mencatat soldOutAt saat markdown baru habis (auto-arsip 3 hari kemudian)
    setRaw(p=>p.map(i=>i.id===id ? applyQty(i,v) : i));
  };
  // Samakan qty banyak barang sekaligus dengan SAP (lewati yang sudah ditarik/diretur)
  const onArchive = id => {
    const now = new Date().toISOString();
    setRaw(p=>p.map(i=>i.id===id?{...i,archived:true,archivedAt:now,archiveReason:"manual"}:i));
    if(navigator.vibrate) navigator.vibrate(30);
    t_("Dipindah ke Arsip");
  };
  const onRestore = id => {
    setRaw(p=>p.map(i=>i.id===id?{...i,archived:false,archivedAt:null,archiveReason:null}:i));
    if(navigator.vibrate) navigator.vibrate(30);
    t_("Dikembalikan ke board");
  };
  const onSyncPrices = pairs => {
    const m = new Map(pairs.map(x=>[x.id,x.price]));
    const now = new Date().toISOString();
    setRaw(p=>p.map(i=> (m.has(i.id) && !i.pulled && !i.returned) ? { ...i, price:m.get(i.id), updatedAt:now } : i));
    t_(`${pairs.length} harga disamakan dengan SAP`);
  };
  const onSyncNames = pairs => {
    const m = new Map(pairs.map(x=>[x.id,x.name]));
    const now = new Date().toISOString();
    setRaw(p=>p.map(i=> (m.has(i.id) && !i.pulled && !i.returned) ? { ...i, name:m.get(i.id), updatedAt:now } : i));
    t_(`${pairs.length} nama barang disamakan dengan SAP`);
  };
  const onSyncSap = pairs => {
    const m = new Map(pairs.map(x=>[x.id,x.qty]));
    setRaw(p=>p.map(i=> (m.has(i.id) && !i.pulled && !i.returned) ? applyQty(i, m.get(i.id)) : i));
    t_(`${pairs.length} barang disamakan dengan SAP`);
  };
  const onPull= (id, name) => {
    if (!confirm(`Tarik "${name}" dari rak?\n\nBarang akan dipindah ke riwayat dan tidak muncul di board lagi.`)) return;
    setRaw(p=>p.map(i=>i.id===id?{...i,pulled:true,pulledAt:new Date().toISOString()}:i));
    if(navigator.vibrate) navigator.vibrate([40,30,40]);
    t_("Ditandai sudah ditarik");
  };
  const onRet = (id, name) => {
    const alasan = prompt(`Alasan retur "${name}":\n(opsional, tekan OK untuk skip)`);
    if (alasan === null) return; // cancel/batal
    setRaw(p=>p.map(i=>i.id===id?{...i,returned:true,returnedAt:new Date().toISOString(),returNote:alasan||""}:i));
    if(navigator.vibrate) navigator.vibrate([40,30,40]);
    t_("Ditandai sudah diretur");
  };

  const onBatalRetur = id => {
    if (!confirm("Batalkan retur barang ini?")) return;
    setRaw(p=>p.map(i=>i.id===id?{...i,returned:false,returnedAt:null,returNote:""}:i));
    t_("Retur dibatalkan");
  };
  const onToggleCatat = id => {
    setRaw(p=>p.map(i=>i.id===id?{...i,dicatat:!i.dicatat}:i));
    if(navigator.vibrate) navigator.vibrate(25);
  };
  const onDel = id  => { if(!confirm("Hapus barang ini?"))return; setRaw(p=>p.filter(i=>i.id!==id)); t_("Barang dihapus"); };

  const cardProps = { showAction: sortBy!=="urgency", sapMap, onSyncSap, onArchive, onMd, onQty, onPull, onRet, onBatalRetur, onEdit:openEdit, onDel };

  // Handle widget tap → switch to "all" tab with correct filter
  const handleWidgetNav = (type, urgLevel) => {
    setTab("all");
    setFilterG(null); setFilterS(null);
    setFilterType("all");
    if (type.startsWith("gondola_")) {
      // Filter by gondola
      const g = type.replace("gondola_", "");
      setFilterG(g); setFilterS(null);
      setPhaseF("all");
    } else if (type === "end") {
      // Satu antrean untuk expired + siap tarik
      setPhaseF("end");
      setSortBy("urgency");
    } else if (type === "all" && urgLevel) {
      // Kritis — filter urgency level >= 3
      setPhaseF("all");
      setSortBy("urgency");
    } else {
      setPhaseF(type);
      setSortBy("urgency");
    }
  };
  const handleGondolaFilter = (g, s) => { setFilterG(g); setFilterS(s); setTab("all"); };

  const visible = useMemo(()=>{
    let arr = items;
    if (search) { const q=search.toLowerCase(); arr=arr.filter(i=>i.name.toLowerCase().includes(q)||i.barcode.toLowerCase().includes(q)||(i.section||"").toLowerCase().includes(q)); }
    if (filterType==="lokal") arr=arr.filter(i=>!i.isImport);
    if (filterType==="impor") arr=arr.filter(i=>i.isImport);
    if (filterG!==null) arr=arr.filter(i=>i.gondola===filterG);
    if (filterS!==null) arr=arr.filter(i=>i.section===filterS);
    if (phaseF==="end")  arr=arr.filter(i=>i.phase==="pull" || i.phase==="expired");
    else if (phaseF!=="all") arr=arr.filter(i=>i.phase===phaseF);
    // Barang yang sudah ditarik/diretur sudah dikeluarkan dari `items` (lihat definisinya di atas),
    // dan expired lama tetap ditampilkan supaya hitungan "Hari Ini" = isi daftar.
    // Markdown habis (qty=0) → langsung diarsipkan lewat flag `archived` (lihat applyQty); barang arsip sudah dikeluarkan dari `items`
    if (tab==="today")   arr=arr.filter(i=>i.urg.level>=1);
    return [...arr].sort((a,b)=>{
      if (sortBy==="urgency") return b.urg.level-a.urg.level||a.days-b.days;
      if (sortBy==="exp")     return a.days-b.days;
      if (sortBy==="qty")     return a.qty-b.qty;
      if (sortBy==="gondola") return (a.gondola||"Z").localeCompare(b.gondola||"Z")||(a.section||"").localeCompare(b.section||"");
      return a.name.localeCompare(b.name);
    });
  },[items,search,filterType,filterG,filterS,phaseF,tab,sortBy]);

  // Pengelompokan: "Per gondola" → per sub-bagian · "Prioritas" → per jenis tindakan (judul menggantikan teks aksi di tiap kartu)
  const groups = useMemo(()=>{
    if (sortBy==="gondola") {
      const out = [];
      for (const it of visible) {
        const key = it.gondola ? `${it.gondola}|${it.section||""}` : "none";
        const last = out[out.length-1];
        if (last && last.key===key) last.items.push(it);
        else out.push({ mode:"g", key, gondola:it.gondola, section:it.section, items:[it] });
      }
      return out;
    }
    if (sortBy==="urgency") {
      const defs = [
        { key:"pull",   title:"Tarik atau retur sekarang", tone:"rose",  test:i=>i.phase==="pull"||i.phase==="expired" },
        { key:"md",     title:"Update harga rak",          tone:"amber", test:i=>i.phase==="pending_md" },
        { key:"done",   title:"Sudah markdown",            tone:"sub",   test:i=>i.phase==="done_md"||i.phase==="sold_out" },
        { key:"normal", title:"Pantau",                    tone:"faint", test:()=>true },
      ];
      const out = defs.map(d=>({ mode:"u", key:d.key, title:d.title, tone:d.tone, items:[] }));
      for (const it of visible) { const di = defs.findIndex(d=>d.test(it)); out[di].items.push(it); }
      return out.filter(g=>g.items.length>0);
    }
    return null;
  },[visible, sortBy]);

  const pc = useMemo(()=>({
    pending_md:items.filter(i=>i.phase==="pending_md").length,
    done_md:items.filter(i=>i.phase==="done_md").length,
    sold_out:items.filter(i=>i.phase==="sold_out").length,
    pull:items.filter(i=>i.phase==="pull").length,
    return:items.filter(i=>i.phase==="return").length,
    expired:items.filter(i=>i.phase==="expired").length,
    skip_md:items.filter(i=>i.skipMd).length, // retur items in markdown period
  }),[items]);

  const activeGLabel = filterG ? (filterS ? `${filterG} · ${filterS}` : `Gondola ${filterG}`) : null;

  return (
    <div onClick={()=>setShowMore(false)} style={{ minHeight:"100vh",background:C.bg,fontFamily:FONT_UI,color:C.text,paddingBottom:84,transition:"background .2s,color .2s" }}>
      {showSplash && <SplashScreen onDone={()=>setShowSplash(false)}/>}
      <style>{`
        @keyframes fi{from{opacity:0;transform:translateX(-50%) translateY(-8px)}to{opacity:1;transform:translateX(-50%) translateY(0)}}
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:.35}}
        *{box-sizing:border-box} input,button,select{outline:none;font-family:inherit}
        ::-webkit-scrollbar{width:4px;height:4px} ::-webkit-scrollbar-thumb{background:${C.lineHi};border-radius:1px}
        button{-webkit-tap-highlight-color:transparent}
        button:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:2px solid ${C.accent};outline-offset:2px}
        input[type=date]::-webkit-calendar-picker-indicator{filter:${isDark?"invert(.75)":"invert(0)"}}
        ::placeholder{color:${C.sub};opacity:.72}
      `}</style>

      {toast && (
        <div style={{ position:"fixed",top:14,left:"50%",transform:"translateX(-50%)",zIndex:999,background:C.card,color:toast.type==="err"?C.rose:C.text,border:`1px solid ${toast.type==="err"?C.roseBorder:C.lineHi}`,padding:"9px 14px",borderRadius:2,fontFamily:FONT_UI,fontSize:12,fontWeight:600,animation:"fi .2s",whiteSpace:"nowrap",boxShadow:"0 8px 24px rgba(20,21,15,.14)" }}>
          {toast.m}
        </div>
      )}

      {formData && <FormModal initial={formData} onSave={saveItem} onClose={close} allItems={raw}/>}
      {showTgSetup && <TelegramSetupModal onClose={()=>setShowTgSetup(false)}/>}
      {showFilter && <FilterSheet filterType={filterType} setFilterType={setFilterType} phaseF={phaseF} setPhaseF={setPhaseF} pc={pc} onClose={()=>setShowFilter(false)}/>}
      {showSap && <SapImportModal items={raw} onChanged={()=>setSap(loadSap())} onSyncAll={onSyncSap} onSyncNames={onSyncNames} onSyncPrices={onSyncPrices} onClose={()=>setShowSap(false)}/>}

      {/* ── Header ── */}
      <div ref={headRef} style={{ background:C.bg, borderBottom:`1px solid ${C.lineHi}`, padding:"10px 16px 0", position:"sticky", top:0, zIndex:100 }}>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:10, marginBottom:8 }}>
          <div style={{ display:"flex", alignItems:"center", gap:9, minWidth:0 }}>
            <div style={{
              width:38, height:38, background:C.accent, borderRadius:2, flexShrink:0,
              display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:3,
            }}>
              <span style={{ fontFamily:FONT_MONO, fontSize:8.5, fontWeight:700, letterSpacing:".08em", color:C.onAccent, lineHeight:1 }}>EXP</span>
              <span style={{ display:"flex", alignItems:"flex-end", gap:1.5, height:7 }}>
                {[2,4,2,5,3,2,4,2].map((h,i)=><span key={i} style={{ width:1.5, height:h, background:C.onAccent, opacity:.9 }}/>)}
              </span>
            </div>
            <div style={{ minWidth:0 }}>
              <div style={{ fontFamily:FONT_DISPLAY, fontWeight:700, fontSize:17, letterSpacing:"-.035em", lineHeight:1 }}>ExpTracker</div>
              <div style={{ fontFamily:FONT_MONO, fontSize:8.5, fontWeight:500, color:C.sub, letterSpacing:".11em", marginTop:4 }}>CEK KEDALUWARSA</div>
            </div>
          </div>
          <div style={{ display:"flex", gap:6, flexShrink:0 }}>
            <button onClick={toggleTheme} aria-label="Ganti tema" style={{ background:"transparent", border:`1px solid ${C.lineHi}`, color:C.sub, width:40, height:40, borderRadius:2, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
              {isDark?Ic.sun:Ic.moon}
            </button>
            <button onClick={openAdd} style={{ background:C.accent, border:`1px solid ${C.accent}`, color:C.onAccent, padding:"0 12px", height:40, borderRadius:2, fontWeight:700, fontSize:12.5, display:"flex", alignItems:"center", gap:5, cursor:"pointer", fontFamily:FONT_UI }}>
              {Ic.plus} Tambah
            </button>
          </div>
        </div>
        <div style={{ display:"flex", gap:0, margin:"0 -16px", padding:"0 16px", borderTop:`1px solid ${C.line}` }}>
          {[{k:"today",l:"Hari Ini"},{k:"all",l:"Semua"},{k:"laporan",l:"Laporan"},{k:"catatan",l:"Catat"}].map(t=>(
            <button key={t.k} onClick={()=>{ setTab(t.k); setFilterG(null); setFilterS(null); setShowMore(false); }} style={{
              flex:1, background:"transparent", border:"none",
              borderBottom:`2px solid ${tab===t.k?C.accent:"transparent"}`,
              color:tab===t.k?C.text:C.sub, padding:"9px 0 8px", fontSize:11.5,
              fontWeight:700, cursor:"pointer", fontFamily:FONT_UI, letterSpacing:".01em",
            }}>{t.l}</button>
          ))}
          <div style={{ position:"relative" }} onClick={e=>e.stopPropagation()}>
            <button onClick={()=>setShowMore(p=>!p)} aria-label="Menu lainnya" style={{ background:"transparent", border:"none", borderBottom:`2px solid ${showMore?C.accent:"transparent"}`, color:showMore?C.accent:C.sub, padding:"8px 8px 6px", fontSize:17, fontWeight:700, cursor:"pointer", lineHeight:1 }}>⋮</button>
            {showMore && (
              <div style={{ position:"absolute",top:"calc(100% + 6px)",right:0,background:C.card,border:`1px solid ${C.lineHi}`,borderRadius:3,padding:4,zIndex:300,minWidth:168,boxShadow:"0 10px 28px rgba(20,21,15,.18)" }}>
                {[{k:"gondola",l:"Gondola"},{k:"analytics",l:"Analitik"},{k:"jadwal",l:"Jadwal Cek"},{k:"arsip",l:`Arsip${allItems.filter(i=>i.archived).length?` (${allItems.filter(i=>i.archived).length})`:""}`}].map(t=>(
                  <button key={t.k} onClick={()=>{ setTab(t.k); setShowMore(false); }} style={{ display:"block",width:"100%",background:tab===t.k?C.accentDim:"transparent",border:"none",color:tab===t.k?C.accent:C.text,padding:"10px 11px",borderRadius:2,fontSize:12.5,fontWeight:600,textAlign:"left",cursor:"pointer" }}>{t.l}</button>
                ))}
                <div style={{ height:1, background:C.line, margin:"4px 2px" }}/>
                <button onClick={()=>{ setShowTgSetup(true); setShowMore(false); }} style={{ display:"block",width:"100%",background:"transparent",border:"none",color:C.text,padding:"10px 11px",borderRadius:2,fontSize:12.5,fontWeight:600,textAlign:"left",cursor:"pointer" }}>Notifikasi Telegram</button>
                <button onClick={()=>{ setShowSap(true); setShowMore(false); }} style={{ display:"block",width:"100%",background:"transparent",border:"none",color:C.text,padding:"10px 11px",borderRadius:2,fontSize:12.5,fontWeight:600,textAlign:"left",cursor:"pointer" }}>Import Stok SAP</button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div style={{ padding:"12px 12px 0" }}>

        {tab==="gondola" && <GondolaMapView items={items} onFilter={handleGondolaFilter}/>}
        {tab==="analytics" && <Analytics items={items}/>}
        {tab==="jadwal" && <JadwalCekView/>}
        {tab==="arsip" && <ArsipView items={allItems.filter(i=>i.archived)} onRestore={onRestore} onDel={onDel}/>}
        {tab==="catatan" && <CatatanView items={raw.map(enrich)} onEdit={openEdit} onToggleCatat={onToggleCatat}/>}
        {tab==="laporan" && <LaporanView items={raw} onBatalRetur={onBatalRetur}/>}

        {(tab==="today"||tab==="all") && (
          <>
            {tab==="today" && <TodayBoard items={items} onNavigate={handleWidgetNav}/>}

            {activeGLabel && (
              <div style={{ display:"flex",alignItems:"center",gap:8,background:C.accentDim,border:`1px solid ${C.accentBorder}`,borderRadius:2,padding:"8px 10px",marginBottom:9 }}>
                <span style={{ color:C.accent }}>{Ic.pin}</span>
                <span style={{ fontFamily:FONT_UI,fontSize:11.5,color:C.accent,fontWeight:700 }}>{activeGLabel}</span>
                <button onClick={()=>{setFilterG(null);setFilterS(null);}} aria-label="Hapus filter gondola" style={{ marginLeft:"auto",background:"none",border:"none",color:C.sub,cursor:"pointer",fontSize:15,lineHeight:1 }}>{Ic.close}</button>
              </div>
            )}

            <div style={{ position:"relative",marginBottom:9 }}>
              <div style={{ position:"absolute",left:11,top:"50%",transform:"translateY(-50%)",color:C.sub,pointerEvents:"none" }}>{Ic.search}</div>
              <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Cari nama, barcode, atau sub-bagian" style={{ width:"100%",background:C.card,border:`1px solid ${C.lineHi}`,borderRadius:2,padding:"11px 12px 11px 34px",color:C.text,fontFamily:FONT_UI,fontSize:12.5 }}/>
            </div>

            <div style={{ display:"flex",gap:5,marginBottom:7,overflowX:"auto",paddingBottom:2 }}>
              <button onClick={()=>{setFilterG(null);setFilterS(null);}} style={{ background:!filterG?C.text:C.card,border:`1px solid ${!filterG?C.text:C.line}`,color:!filterG?C.bg:C.sub,padding:"6px 10px",borderRadius:2,fontFamily:FONT_UI,fontSize:11,fontWeight:700,whiteSpace:"nowrap",flexShrink:0,cursor:"pointer" }}>
                Semua gondola
              </button>
              {Object.entries(GONDOLAS).map(([k,g])=>{
                const cnt = items.filter(i=>i.gondola===k).length;
                const urgCnt = items.filter(i=>i.gondola===k&&i.urg.level>=2).length;
                return (
                  <button key={k} onClick={()=>{setFilterG(k);setFilterS(null);}} style={{ background:filterG===k?g.dim:C.card,border:`1px solid ${filterG===k?g.border:C.line}`,color:filterG===k?g.color:C.sub,padding:"6px 10px",borderRadius:2,fontFamily:FONT_UI,fontSize:11,fontWeight:700,whiteSpace:"nowrap",flexShrink:0,cursor:"pointer",display:"flex",alignItems:"center",gap:5 }}>
                    {k}
                    {cnt>0&&<span style={{ fontFamily:FONT_MONO,fontSize:9.5,opacity:.8 }}>{cnt}</span>}
                    {urgCnt>0&&<span style={{ width:5,height:5,borderRadius:1,background:C.rose }}/>}
                  </button>
                );
              })}
            </div>

            {filterG && (
              <div style={{ display:"flex",gap:5,marginBottom:7,overflowX:"auto",paddingBottom:2 }}>
                <button onClick={()=>setFilterS(null)} style={{ background:"transparent",border:`1px solid ${!filterS?C.lineHi:"transparent"}`,color:!filterS?C.text:C.sub,padding:"4px 9px",borderRadius:2,fontFamily:FONT_UI,fontSize:10.5,fontWeight:600,whiteSpace:"nowrap",flexShrink:0,cursor:"pointer" }}>
                  Semua {filterG}
                </button>
                {SECTIONS[filterG].map(s=>{
                  const cnt=items.filter(i=>i.gondola===filterG&&i.section===s).length;
                  const g=GONDOLAS[filterG];
                  return (
                    <button key={s} onClick={()=>setFilterS(s)} style={{ background:filterS===s?g.dim:"transparent",border:`1px solid ${filterS===s?g.border:"transparent"}`,color:filterS===s?g.color:C.sub,padding:"4px 9px",borderRadius:2,fontFamily:FONT_UI,fontSize:10.5,fontWeight:600,whiteSpace:"nowrap",flexShrink:0,cursor:"pointer" }}>
                      {s}{cnt>0&&` ${cnt}`}
                    </button>
                  );
                })}
              </div>
            )}

            <div style={{ display:"flex",alignItems:"center",gap:8,marginBottom:9 }}>
              <span style={{ fontFamily:FONT_MONO,fontSize:9.5,color:C.sub,fontVariantNumeric:"tabular-nums" }}>{visible.length} BARANG</span>
              <div style={{ marginLeft:"auto",display:"flex",gap:6,alignItems:"center" }}>
                <button onClick={()=>setShowFilter(true)} style={{ background:(filterType!=="all"||phaseF!=="all")?C.accentDim:C.card,border:`1px solid ${(filterType!=="all"||phaseF!=="all")?C.accentBorder:C.line}`,borderRadius:2,padding:"5px 9px",color:(filterType!=="all"||phaseF!=="all")?C.accent:C.sub,fontFamily:FONT_UI,fontSize:10.5,fontWeight:700,cursor:"pointer" }}>
                  Filter{(filterType!=="all"||phaseF!=="all") ? ` · ${(filterType!=="all"?1:0)+(phaseF!=="all"?1:0)}` : ""}
                </button>
                <select value={sortBy} onChange={e=>setSortBy(e.target.value)} style={{ background:C.card,border:`1px solid ${C.line}`,borderRadius:2,padding:"5px 7px",color:C.sub,fontFamily:FONT_UI,fontSize:10.5,cursor:"pointer" }}>
                  <option value="urgency">Prioritas</option>
                  <option value="exp">Exp terdekat</option>
                  <option value="gondola">Per gondola (A→D)</option>
                  <option value="qty">Stok terendah</option>
                  <option value="name">Nama A-Z</option>
                </select>
              </div>
            </div>

            {(filterType!=="all"||phaseF!=="all") && (
              <div style={{ display:"flex",gap:5,flexWrap:"wrap",marginBottom:9 }}>
                {filterType!=="all" && (
                  <button onClick={()=>setFilterType("all")} style={{ background:C.cardHi,border:`1px solid ${C.line}`,color:C.text,padding:"4px 8px",borderRadius:2,fontFamily:FONT_UI,fontSize:10.5,fontWeight:600,cursor:"pointer" }}>
                    Tipe: {filterType==="lokal"?"Lokal":"Impor"} ✕
                  </button>
                )}
                {phaseF!=="all" && (
                  <button onClick={()=>setPhaseF("all")} style={{ background:C.cardHi,border:`1px solid ${C.line}`,color:C.text,padding:"4px 8px",borderRadius:2,fontFamily:FONT_UI,fontSize:10.5,fontWeight:600,cursor:"pointer" }}>
                    Fase: {({pending_md:"Update harga",done_md:"Sudah MD",sold_out:"Habis",pull:"Tarik",expired:"Expired",end:"Tarik / retur"})[phaseF]||phaseF} ✕
                  </button>
                )}
              </div>
            )}

            {visible.length===0 ? (
              <div style={{ textAlign:"center",padding:"44px 20px",background:"transparent",borderRadius:2,border:`1px dashed ${C.lineHi}` }}>
                <div style={{ fontFamily:FONT_DISPLAY,fontSize:16,fontWeight:600,color:C.text,letterSpacing:"-.02em" }}>
                  {tab==="today"?"Tidak ada yang mendesak.":raw.length===0?"Belum ada barang.":"Tidak ada hasil."}
                </div>
                <div style={{ fontFamily:FONT_UI,fontSize:11.5,color:C.sub,marginTop:5 }}>
                  {tab==="today"?"Rak aman hari ini. Cek lagi besok.":raw.length===0?"Ketuk Tambah untuk mencatat barang pertama.":"Coba kata kunci atau filter lain."}
                </div>
              </div>
            ) : (
              <div style={{ display:"flex",flexDirection:"column",gap:8 }}>
                {groups
                  ? groups.map(gr=>{
                      let title, sub=null, col;
                      if (gr.mode==="g") {
                        const gd = gr.gondola ? GONDOLAS[gr.gondola] : null;
                        title = gd ? (gr.section||gr.gondola) : "Belum ada lokasi";
                        sub   = gd && gr.section ? gd.label : null;
                        col   = gd ? gd.color : C.sub;
                      } else { title = gr.title; col = C[gr.tone]; }
                      return (
                        <div key={gr.key} style={{ display:"flex", flexDirection:"column", gap:8, marginBottom:4 }}>
                          <div style={{ position:"sticky", top:headH, zIndex:20, background:C.bg, padding:"8px 2px 6px", display:"flex", alignItems:"baseline", gap:8, borderBottom:`1px solid ${col}` }}>
                            <span style={{ fontFamily:FONT_DISPLAY, fontWeight:700, fontSize:15, color:col, letterSpacing:"-.025em" }}>{title}</span>
                            {sub && <span style={{ fontFamily:FONT_MONO, fontSize:8.5, color:C.sub, letterSpacing:".06em", textTransform:"uppercase" }}>{sub}</span>}
                            <span style={{ marginLeft:"auto", fontFamily:FONT_MONO, fontSize:9, color:C.sub, fontVariantNumeric:"tabular-nums" }}>{gr.items.length} BARANG</span>
                          </div>
                          {gr.items.map(item=><ActionCard key={item.id} item={item} {...cardProps}/>)}
                        </div>
                      );
                    })
                  : visible.map(item=><ActionCard key={item.id} item={item} {...cardProps}/>)}
              </div>
            )}
          </>
        )}
      </div>

    </div>
  );
}

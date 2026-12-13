import React, { useState, useEffect, useMemo, useRef } from "react";

// ─── Gondola config ────────────────────────────────────────────────────────
const GONDOLAS = {
  A: { label:"Gondola A", color:"var(--g-a)", dim:"var(--g-a-dim)", border:"var(--g-a-border)" },
  B: { label:"Gondola B", color:"var(--g-b)", dim:"var(--g-b-dim)", border:"var(--g-b-border)" },
  C: { label:"Gondola C", color:"var(--g-c)", dim:"var(--g-c-dim)", border:"var(--g-c-border)" },
  D: { label:"Gondola D", color:"var(--g-d)", dim:"var(--g-d-dim)", border:"var(--g-d-border)" },
};
const SECTIONS_KEY = "expt_sections";
const DEFAULT_SECTIONS = {
  A: ["A1","A2","A3","A4","A5","A6","A7","A8","A9","A10"],
  B: ["B1","B2","B3","B4","B5","B6","B7","B8","B9","B10","B11","B12"],
  C: ["C1","C2","C3","C4","C5","C6","C7","C8","C9","C10","C11","C12","C13"],
  D: ["D1","D2","D3","D4","D5","D6","D7","D8","D9","D10","D11","D12"],
};
const SECTIONS_VERSION = 2; // naikkan angka ini kalau DEFAULT_SECTIONS diubah lagi nanti
const SECTIONS_VERSION_KEY = "expt_sections_version";
function loadSections() {
  try {
    const savedVersion = parseInt(localStorage.getItem(SECTIONS_VERSION_KEY)||"0");
    if (savedVersion < SECTIONS_VERSION) {
      localStorage.setItem(SECTIONS_VERSION_KEY, String(SECTIONS_VERSION));
      // Jangan timpa sub-bagian custom yang sudah ada sejak sebelum versioning.
      // Default hanya ditulis kalau user memang belum pernah menyimpan SECTIONS_KEY.
      const existing = localStorage.getItem(SECTIONS_KEY);
      if (!existing) {
        localStorage.setItem(SECTIONS_KEY, JSON.stringify(DEFAULT_SECTIONS));
        return { ...DEFAULT_SECTIONS };
      }
    }
    const raw = localStorage.getItem(SECTIONS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { ...DEFAULT_SECTIONS };
}
function saveSections(s) {
  try { localStorage.setItem(SECTIONS_KEY, JSON.stringify(s)); } catch {}
}
// SECTIONS jadi variable mutable — di-refresh oleh SectionsProvider di App root
let SECTIONS = loadSections();

// ─── Business logic ────────────────────────────────────────────────────────
function getDays(expDate) {
  const t = new Date(); t.setHours(0,0,0,0);
  const e = new Date(expDate); e.setHours(0,0,0,0);
  return Math.ceil((e - t) / 86400000);
}
function getMd(days, isImport) {
  if (days < 0) return { pct:0, tier:null };
  if (isImport) return days <= 30 ? { pct:70, tier:"md70", noRetur:true } : { pct:0, tier:null };
  if (days <= 30) return { pct:70, tier:"md70", noRetur:true };
  if (days <= 60) return { pct:50, tier:"md50", noRetur:false };
  if (days <= 90) return { pct:30, tier:"md30", noRetur:false };
  return { pct:0, tier:null };
}
function getUrgency(days) {
  if (days < 0)   return { level:5, tag:"Expired",  color:"#64748B" };
  if (days <= 3)   return { level:4, tag:"Kritis",   color:"#FB7185" };
  if (days <= 7)   return { level:3, tag:"Tarik",    color:"#FB923C" };
  if (days <= 30)  return { level:2, tag:"Markdown", color:"#FBBF24" };
  if (days <= 90)  return { level:1, tag:"Pantau",   color:"#60A5FA" };
  return                { level:0, tag:"Aman",     color:"#34D399" };
}
function enrich(item) {
  const days = getDays(item.expDate);
  const urg  = getUrgency(days);
  const qty  = parseInt(item.qty) || 0;
  const orig = parseFloat(item.price) || 0;

  // Barang "Bisa Retur" (toggle ON) sepenuhnya skip alur markdown.
  // Tidak ada diskon 30/50/70% sama sekali — dianggap barang normal
  // sampai masuk H-30, baru dianggap harus diretur ke supplier.
  const isReturnItem = false; // retur kini diputuskan di akhir (tombol Tarik / Retur), bukan saat input
  const rawMd = getMd(days, item.isImport);
  const md = isReturnItem ? { pct:0, tier:null } : rawMd;

  const effRetur = isReturnItem;
  const isH30 = days >= 0 && days <= 30; // window H-30, sama seperti tier md70

  // Auto-upgrade: tier naik dari saat diceklis → perlu update harga lagi (hanya utk barang non-retur)
  const needsUpgrade = !!(item.markedDown && md.pct > 0
    && item.lastMdPct != null && md.pct > item.lastMdPct);

  let phase = "normal";
  if (days < 0)                                       phase = effRetur ? "return" : "expired";
  else if (days <= 7)                                 phase = "pull";
  else if (isReturnItem && isH30)                      phase = "return";   // barang retur & H-30 → langsung Retur
  else if (isReturnItem)                              phase = "normal";    // barang retur & belum H-30 → normal, skip markdown total
  else if (item.markedDown && qty===0 && !needsUpgrade) phase = "sold_out";
  else if (item.markedDown && !needsUpgrade)          phase = "done_md";
  else if (md.pct > 0)                                phase = "pending_md";
  return { ...item, days, md, urg, phase, qty, orig, effRetur, skipMd: isReturnItem, needsUpgrade,
    disc: orig>0 ? orig*(1-md.pct/100) : 0 };
}

// ─── Storage ────────────────────────────────────────────────────────────────
const SK = "expt_v8";
const OLD_KEYS = ["expt_v7","expt_v6","expt_v5","expt_v4"];
const load = () => {
  try {
    const cur = localStorage.getItem(SK);
    if (cur) return JSON.parse(cur);
    // Migrasi otomatis dari key versi lama jika ada
    for (const k of OLD_KEYS) {
      const old = localStorage.getItem(k);
      if (old) {
        const parsed = JSON.parse(old);
        localStorage.setItem(SK, old); // simpan ke key baru
        return parsed;
      }
    }
    return [];
  } catch { return []; }
};
const persist = d  => { try { localStorage.setItem(SK, JSON.stringify(d)); } catch {} };

// ─── Jadwal Cek Gondola — storage & helper ───────────────────────────────────
const CHECK_SCHEDULE_KEY = "expt_check_schedule"; // { "A1": ["mon","tue",...], ... }
const CHECK_LOG_KEY      = "expt_check_log";      // { "2026-07-10": { "A1": true, ... } }

const DAY_KEYS = ["sun","mon","tue","wed","thu","fri","sat"];
const DAY_LABELS = { sun:"Min", mon:"Sen", tue:"Sel", wed:"Rab", thu:"Kam", fri:"Jum", sat:"Sab" };
// Fungsi (bukan konstanta) supaya selalu mengikuti SECTIONS terbaru saat sub-bagian ditambah/dihapus.
const allSectionsFlat = () => Object.entries(SECTIONS).flatMap(([g,secs])=>secs.map(s=>({gondola:g, section:s})));

function loadCheckSchedule() {
  let saved = null;
  try {
    const raw = localStorage.getItem(CHECK_SCHEDULE_KEY);
    if (raw) saved = JSON.parse(raw);
  } catch {}
  // Default semua hari. Sub-bagian baru otomatis dijadwalkan (tidak "hilang"),
  // dan entri sub-bagian yang sudah dihapus dibuang.
  const def = {};
  allSectionsFlat().forEach(({section}) => {
    def[section] = saved && Array.isArray(saved[section]) ? saved[section] : [...DAY_KEYS];
  });
  return def;
}
function saveCheckSchedule(sched) {
  try { localStorage.setItem(CHECK_SCHEDULE_KEY, JSON.stringify(sched)); } catch {}
}

// Tanggal lokal (bukan UTC) supaya jam 00.00–07.00 WIB tidak terbaca sebagai kemarin
const ymd = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
function todayKey() {
  return ymd(new Date()); // YYYY-MM-DD
}
function todayDayCode() {
  return DAY_KEYS[new Date().getDay()];
}
function loadCheckLog() {
  try {
    const raw = localStorage.getItem(CHECK_LOG_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}
function saveCheckLog(log) {
  try { localStorage.setItem(CHECK_LOG_KEY, JSON.stringify(log)); } catch {}
}

// Jadwal bulanan otomatis: { month:"2026-12", cycles:2, dates:[...], plan:{ "2026-12-08":["A1","A2"] } }
const CHECK_PLAN_KEY = "expt_check_plan";
function loadCheckPlan() {
  try { const p = JSON.parse(localStorage.getItem(CHECK_PLAN_KEY)); return p && p.plan ? p : null; } catch { return null; }
}
function saveCheckPlan(p) {
  try { if (p) localStorage.setItem(CHECK_PLAN_KEY, JSON.stringify(p)); else localStorage.removeItem(CHECK_PLAN_KEY); } catch {}
}
// Sebar semua sub-bagian ke hari masuk: urut rak fisik (A→D) supaya satu hari = rak yang berdekatan.
// cycles>1: putaran berikutnya digeser (N/cycles hari) supaya rak yang sama tidak dicek di hari berdekatan.
function buildCheckPlan(dates, cycles, sectionsByG) {
  const sec = Object.keys(sectionsByG).flatMap(g=>sectionsByG[g]);
  const N = dates.length, S = sec.length;
  const plan = {}; dates.forEach(d=>{ plan[d] = []; });
  if (!N || !S) return plan;
  for (let k=0; k<cycles; k++) {
    const shift = Math.floor(k*N/cycles);
    sec.forEach((name,i)=>{
      const day = plan[dates[(Math.floor(i*N/S) + shift) % N]];
      if (!day.includes(name)) day.push(name);
    });
  }
  dates.forEach(d=>{ plan[d].sort((a,b)=>sec.indexOf(a)-sec.indexOf(b)); });
  return plan;
}

// ─── Utils ────────────────────────────────────────────────────────────────────
const fmtRp = n => "Rp "+Number(n).toLocaleString("id-ID");
const fmtD  = d => new Date(d).toLocaleDateString("id-ID",{day:"numeric",month:"short"});
const todayStr = () => new Date().toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long"});

// ─── Design tokens — label rak / stockroom ledger ───────────────────────────
const FONT_DISPLAY = `"Bricolage Grotesque","Gantari",system-ui,sans-serif`;
const FONT_UI      = `"Gantari",system-ui,-apple-system,"Segoe UI",sans-serif`;
const FONT_MONO    = `"JetBrains Mono",ui-monospace,"Consolas",monospace`;

const DARK = {
  bg:"#151611", bgSoft:"#1B1D17", card:"#20221B", cardHi:"#292C24",
  line:"rgba(244,240,228,.10)", lineHi:"rgba(244,240,228,.17)",
  text:"#F1EEE3", sub:"#B0B1A2", faint:"#85877A", onAccent:"#151611",
  accent:"#E36B4B", accentDim:"rgba(227,107,75,.14)", accentBorder:"rgba(227,107,75,.36)",
  purple:"#8EB0C4", purpleDim:"rgba(142,176,196,.13)", purpleBorder:"rgba(142,176,196,.34)",
  green:"#86C7A3",  greenDim:"rgba(134,199,163,.13)",  greenBorder:"rgba(134,199,163,.34)",
  amber:"#E3B45A",  amberDim:"rgba(227,180,90,.14)",   amberBorder:"rgba(227,180,90,.36)",
  orange:"#E08A57", orangeDim:"rgba(224,138,87,.14)",  orangeBorder:"rgba(224,138,87,.34)",
  rose:"#F08C7E",   roseDim:"rgba(240,140,126,.14)",   roseBorder:"rgba(240,140,126,.36)",
  blue:"#9ABACB",   blueDim:"rgba(154,186,203,.13)",   blueBorder:"rgba(154,186,203,.34)",
  slate:"#A1A392",  slateDim:"rgba(161,163,146,.12)",  slateBorder:"rgba(161,163,146,.28)",
};
const LIGHT = {
  bg:"#E9E6D9", bgSoft:"#E1DDCE", card:"#F7F4E9", cardHi:"#EFEBDD",
  line:"#D2CCBB", lineHi:"#BEB7A5",
  text:"#1A1B16", sub:"#5D5E53", faint:"#6F7064", onAccent:"#F7F4E9",
  accent:"#C23A1D", accentDim:"rgba(194,58,29,.10)", accentBorder:"rgba(194,58,29,.30)",
  purple:"#36546B", purpleDim:"rgba(54,84,107,.10)", purpleBorder:"rgba(54,84,107,.30)",
  green:"#2C6A4A",  greenDim:"rgba(44,106,74,.10)",   greenBorder:"rgba(44,106,74,.28)",
  amber:"#946200",  amberDim:"rgba(148,98,0,.12)",    amberBorder:"rgba(148,98,0,.30)",
  orange:"#A94E16", orangeDim:"rgba(169,78,22,.11)",  orangeBorder:"rgba(169,78,22,.30)",
  rose:"#B3261E",   roseDim:"rgba(179,38,30,.10)",    roseBorder:"rgba(179,38,30,.30)",
  blue:"#2E5A77",   blueDim:"rgba(46,90,119,.10)",    blueBorder:"rgba(46,90,119,.30)",
  slate:"#6B6C60",  slateDim:"rgba(107,108,96,.10)",  slateBorder:"rgba(107,108,96,.28)",
};

// C is set at runtime based on theme (default dark)
let C = DARK;
const setTheme = (isDark) => { C = isDark ? DARK : LIGHT; };
const getMDC = () => ({
  md30:{ t:C.amber,  d:C.amberDim,  b:C.amberBorder },
  md50:{ t:C.orange, d:C.orangeDim, b:C.orangeBorder },
  md70:{ t:C.rose,   d:C.roseDim,   b:C.roseBorder },
});

// ─── Icons (thin, consistent stroke) ─────────────────────────────────────────
const Ic = {
  mic:    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/></svg>,
  sun:    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>,
  moon:   <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>,
  plus:   <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>,
  search: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16" y2="16"/></svg>,
  trash:  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6h16Z"/></svg>,
  edit:   <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4Z"/></svg>,
  check:  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>,
  alert:  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/></svg>,
  tag:    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8Z"/><circle cx="7" cy="7" r="1"/></svg>,
  ret:    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><polyline points="1 4 1 10 7 10"/><path d="M3.5 15a9 9 0 1 0 .5-3.5"/></svg>,
  chart:  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>,
  pin:    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M21 10c0 6-9 12-9 12S3 16 3 10a9 9 0 0 1 18 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>,
  map:    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>,
  close:  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>,
  home:   <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 9.5 12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/></svg>,
  globe:  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18Z"/></svg>,
  camera: <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2Z"/><circle cx="12" cy="13" r="4"/></svg>,
  chevR:  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>,
  bag:    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/></svg>,
};

// ─── Micro components ─────────────────────────────────────────────────────────
function Pill({ ch, color, dim, bdr, solid }) {
  return (
    <span style={{
      background: solid ? color : dim, color: solid ? C.onAccent : color,
      border: solid ? "none" : `1px solid ${bdr}`,
      borderRadius:2, padding:"3px 7px", fontSize:10, fontWeight:700,
      display:"inline-flex", alignItems:"center", gap:4, whiteSpace:"nowrap", flexShrink:0,
      letterSpacing:".1px",
    }}>{ch}</span>
  );
}

function LocBadge({ gondola, section }) {
  if (!gondola) return null;
  const g = GONDOLAS[gondola];
  return (
    <span style={{ background:g.dim,color:g.color,border:`1px solid ${g.border}`,borderRadius:2,padding:"2px 6px",fontFamily:FONT_MONO,fontSize:9.5,fontWeight:600,display:"inline-flex",alignItems:"center",gap:4,flexShrink:0 }}>
      {section||gondola}
    </span>
  );
}

function Toggle({ on, onChange, disabled, color=C.purple }) {
  return (
    <div onClick={()=>!disabled&&onChange(!on)} style={{ width:38,height:22,borderRadius:2,position:"relative",cursor:disabled?"default":"pointer",background:on?color:C.cardHi,border:`1px solid ${on?color:C.lineHi}`,transition:"background .2s",opacity:disabled?.4:1,flexShrink:0 }}>
      <div style={{ width:14,height:14,borderRadius:1,background:on?C.onAccent:C.sub,position:"absolute",top:3,left:on?19:3,transition:"left .18s" }}/>
    </div>
  );
}

function QtyPicker({ qty, onChange, accent=C.accent }) {
  const q = parseInt(qty)||0;
  const btn = (label,fn) => (
    <button onClick={fn} aria-label={label==="–"?"Kurangi qty":"Tambah qty"} style={{ width:28,height:28,borderRadius:2,background:C.cardHi,border:`1px solid ${C.lineHi}`,color:C.text,fontSize:15,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",fontWeight:500,lineHeight:1 }}>{label}</button>
  );
  return (
    <div style={{ display:"flex",alignItems:"center",gap:1 }}>
      {btn("–",()=>onChange(Math.max(0,q-1)))}
      <div style={{ minWidth:32,textAlign:"center",fontFamily:FONT_MONO,fontSize:12.5,fontWeight:600,color:q===0?C.rose:C.text,fontVariantNumeric:"tabular-nums" }}>{q}</div>
      {btn("+",()=>onChange(q+1))}
    </div>
  );
}

// ─── Signature element: label tanggal ─────────────────────────────────────────
// A shelf-label date tab. The day count is the thing you read from the aisle.
function ExpiryTab({ days, color, dim, border, size=56 }) {
  const expired = days < 0;
  const late = days < -1;
  return (
    <div style={{
      width:size, minHeight:size, flexShrink:0, display:"flex", flexDirection:"column",
      alignItems:"center", justifyContent:"center", background:dim,
      border:`1px solid ${border}`, borderRadius:3, textAlign:"center",
    }}>
      <div style={{
        fontFamily:FONT_MONO, fontSize:expired?11:(days>99?14:19), fontWeight:700,
        color, lineHeight:1, letterSpacing:"-.06em", fontVariantNumeric:"tabular-nums",
      }}>
        {expired ? "EXP" : days>99 ? "99+" : `H-${days}`}
      </div>
      <div style={{
        fontFamily:FONT_MONO, fontSize:7.5, color:C.sub, letterSpacing:".06em",
        marginTop:4, textTransform:"uppercase",
      }}>
        {expired ? (late ? "lewat" : "hari ini") : "hari"}
      </div>
    </div>
  );
}

// ─── Barcode Scanner ───────────────────────────────────────────────────────────
function BarcodeScanner({ onResult, onClose }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [error, setError] = useState(null);
  const [scanning, setScanning] = useState(false);

  useEffect(() => { startCamera(); return () => stopCamera(); }, []);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode:"environment", width:{ideal:1280}, height:{ideal:720} }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
        setScanning(true);
        scanFrame();
      }
    } catch(e) {
      setError("Tidak bisa akses kamera. Izinkan akses kamera di browser.");
    }
  };
  const stopCamera = () => { if (streamRef.current) streamRef.current.getTracks().forEach(t=>t.stop()); };

  const scanFrame = () => {
    if (!videoRef.current) return;
    if (!("BarcodeDetector" in window)) {
      stopCamera();
      setError("Browser tidak mendukung scan otomatis. Ketik manual atau gunakan Chrome di Android.");
      return;
    }
    const detector = new window.BarcodeDetector({ formats:["ean_13","ean_8","code_128","code_39","qr_code","upc_a","upc_e"] });
    const detect = async () => {
      if (!videoRef.current) return; // komponen sudah ditutup → hentikan loop
      if (videoRef.current.readyState !== 4) { requestAnimationFrame(detect); return; }
      try {
        const codes = await detector.detect(videoRef.current);
        if (codes.length > 0) { if(navigator.vibrate) navigator.vibrate(80); stopCamera(); onResult(codes[0].rawValue); return; }
      } catch(e) {}
      requestAnimationFrame(detect);
    };
    // Langsung mulai loop: jangan tunggu event "playing" yang bisa saja sudah lewat.
    detect();
  };

  return (
    <div style={{ position:"fixed",inset:0,zIndex:500,background:"#000",display:"flex",flexDirection:"column" }}>
      <div style={{ padding:"16px",display:"flex",alignItems:"center",justifyContent:"space-between",background:"rgba(8,9,13,.7)",backdropFilter:"blur(8px)" }}>
        <span style={{ fontWeight:700,fontSize:15,color:"#fff",display:"flex",alignItems:"center",gap:8 }}>{Ic.camera} Pindai Barcode</span>
        <button onClick={()=>{stopCamera();onClose();}} style={{ background:"rgba(255,255,255,.12)",border:"none",color:"#fff",width:32,height:32,borderRadius:16,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center" }}>{Ic.close}</button>
      </div>

      <div style={{ flex:1,position:"relative",overflow:"hidden" }}>
        <video ref={videoRef} style={{ width:"100%",height:"100%",objectFit:"cover" }} playsInline muted/>
        {scanning && !error && (
          <div style={{ position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center" }}>
            <div style={{ position:"absolute",inset:0,background:"rgba(0,0,0,.45)" }}/>
            <div style={{ position:"relative",width:"74%",maxWidth:300,aspectRatio:"3/2",zIndex:10,boxShadow:"0 0 0 2000px rgba(0,0,0,.45)",borderRadius:3 }}>
              {[0,1,2,3].map(i=>(
                <div key={i} style={{ position:"absolute",width:22,height:22,
                  top:i<2?-2:undefined, bottom:i>=2?-2:undefined,
                  left:i%2===0?-2:undefined, right:i%2===1?-2:undefined,
                  borderTop:i<2?`3px solid ${C.accent}`:undefined,
                  borderBottom:i>=2?`3px solid ${C.accent}`:undefined,
                  borderLeft:i%2===0?`3px solid ${C.accent}`:undefined,
                  borderRight:i%2===1?`3px solid ${C.accent}`:undefined,
                  borderRadius:2,
                }}/>
              ))}
              <div style={{ position:"absolute",left:0,right:0,height:2,background:C.accent,boxShadow:`0 0 10px ${C.accent}`,animation:"scanline 1.6s ease-in-out infinite" }}/>
            </div>
          </div>
        )}
        {error && (
          <div style={{ position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",flexDirection:"column",gap:14,padding:28,textAlign:"center" }}>
            <div style={{ width:48,height:48,borderRadius:24,background:C.roseDim,display:"flex",alignItems:"center",justifyContent:"center" }}>{Ic.alert}</div>
            <div style={{ color:C.rose,fontWeight:600,fontSize:13.5,lineHeight:1.5 }}>{error}</div>
            <button onClick={()=>{stopCamera();onClose();}} style={{ background:C.accent,border:"none",color:C.onAccent,padding:"10px 22px",borderRadius:2,fontWeight:700,cursor:"pointer",fontSize:13 }}>Ketik Manual</button>
          </div>
        )}
      </div>

      {scanning && !error && (
        <div style={{ padding:"16px",textAlign:"center",background:"rgba(8,9,13,.7)",backdropFilter:"blur(8px)" }}>
          <div style={{ color:C.sub,fontSize:12.5 }}>Arahkan kamera ke barcode produk</div>
        </div>
      )}
      <style>{`@keyframes scanline{0%{top:0%}50%{top:calc(100% - 2px)}100%{top:0%}}`}</style>
    </div>
  );
}

// ─── Gondola Picker (in form) ───────────────────────────────────────────────────
function GondolaPicker({ gondola, section, onChange }) {
  return (
    <div>
      <div style={{ fontSize:10.5,color:C.sub,fontWeight:600,marginBottom:8,letterSpacing:".3px" }}>LOKASI GONDOLA</div>
      <div style={{ display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:6,marginBottom:8 }}>
        {Object.entries(GONDOLAS).map(([key,g])=>(
          <div key={key} onClick={()=>onChange(key, SECTIONS[key][0])} style={{ padding:"9px 4px",borderRadius:2,border:`1.5px solid ${gondola===key?g.color:C.line}`,background:gondola===key?g.dim:"transparent",cursor:"pointer",textAlign:"center",transition:"all .15s" }}>
            <div style={{ fontSize:13,fontWeight:800,color:gondola===key?g.color:C.sub }}>{key}</div>
          </div>
        ))}
      </div>
      {gondola && (
        <div>
          <div style={{ fontSize:10,color:C.faint,marginBottom:6 }}>Sub-bagian {gondola}</div>
          <div style={{ display:"flex",gap:6,flexWrap:"wrap" }}>
            {SECTIONS[gondola].map(s=>{
              const g = GONDOLAS[gondola];
              return (
                <div key={s} onClick={()=>onChange(gondola,s)} style={{ padding:"6px 13px",borderRadius:2,border:`1px solid ${section===s?g.color:C.line}`,background:section===s?g.dim:"transparent",cursor:"pointer",fontSize:12,fontWeight:600,color:section===s?g.color:C.sub }}>
                  {s}
                </div>
              );
            })}
            <div onClick={()=>onChange(gondola,null)} style={{ padding:"6px 13px",borderRadius:2,border:`1px solid ${!section?C.lineHi:C.line}`,cursor:"pointer",fontSize:12,color:C.faint }}>
              Semua {gondola}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Gondola Map View ────────────────────────────────────────────────────────
const DENAH_KEY = "expt_denah_photo";
const DENAH_PINS_KEY = "expt_denah_pins"; // { "D1": {x:12.5, y:8.3}, ... } dalam persen

function loadDenahPins() {
  try { const raw = localStorage.getItem(DENAH_PINS_KEY); return raw ? JSON.parse(raw) : {}; } catch { return {}; }
}
function saveDenahPins(pins) {
  try { localStorage.setItem(DENAH_PINS_KEY, JSON.stringify(pins)); } catch {}
}

function DenahUpload() {
  const [photo, setPhoto]   = useState(()=>{ try{return localStorage.getItem(DENAH_KEY);}catch{return null;} });
  const [showFull, setShowFull] = useState(false);
  const [pins, setPins]     = useState(loadDenahPins);
  const [pinMode, setPinMode] = useState(false); // mode tandai posisi
  const [pinTarget, setPinTarget] = useState(""); // nama sub-bagian yang lagi ditandai
  const [checkLog, setCheckLog] = useState(loadCheckLog);
  const fileRef = useRef(null);
  const imgRef = useRef(null);

  const today = todayKey();
  const todayLog = checkLog[today] || {};

  useEffect(()=>saveCheckLog(checkLog), [checkLog]);

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try { localStorage.setItem(DENAH_KEY, reader.result); } catch {}
      setPhoto(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const removePhoto = () => {
    if (!confirm("Hapus foto denah? Semua titik yang sudah ditandai juga akan hilang.")) return;
    try { localStorage.removeItem(DENAH_KEY); localStorage.removeItem(DENAH_PINS_KEY); } catch {}
    setPhoto(null); setPins({});
  };

  // Tap di foto saat mode pin aktif → simpan koordinat
  const handleImageTap = (e) => {
    if (!pinMode || !pinTarget) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    const next = { ...pins, [pinTarget]: { x, y } };
    setPins(next);
    saveDenahPins(next);
    if(navigator.vibrate) navigator.vibrate(25);
  };

  const removePin = (section) => {
    const next = { ...pins };
    delete next[section];
    setPins(next);
    saveDenahPins(next);
  };

  const toggleCheckFromDenah = (section) => {
    setCheckLog(prev => {
      const dayData = { ...(prev[today]||{}) };
      dayData[section] = !dayData[section];
      if(navigator.vibrate) navigator.vibrate(30);
      return { ...prev, [today]: dayData };
    });
  };

  // Semua sub-bagian dari semua gondola, buat pilihan target pin
  const allSections = Object.entries(SECTIONS).flatMap(([g,secs])=>secs.map(s=>({gondola:g,section:s})));
  const unpinnedSections = allSections.filter(({section})=>!pins[section]);

  return (
    <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:3, padding:"13px 14px", marginBottom:14 }}>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:photo?10:0, flexWrap:"wrap", gap:6 }}>
        <div style={{ fontWeight:700, fontSize:12.5, color:C.sub }}>Denah Gondola</div>
        <div style={{ display:"flex", gap:6 }}>
          <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} style={{ display:"none" }}/>
          <button onClick={()=>fileRef.current?.click()} style={{ background:C.accentDim, border:`1px solid ${C.accentBorder}`, color:C.accent, padding:"6px 12px", borderRadius:2, fontSize:11.5, fontWeight:600, cursor:"pointer" }}>
            {photo ? "Ganti" : "+ Upload Foto"}
          </button>
          {photo && (
            <>
              <button onClick={()=>{setPinMode(p=>!p); setPinTarget("");}} style={{ background:pinMode?C.amberDim:"transparent", border:`1px solid ${pinMode?C.amberBorder:C.line}`, color:pinMode?C.amber:C.faint, padding:"6px 12px", borderRadius:2, fontSize:11.5, fontWeight:600, cursor:"pointer" }}>
                {pinMode ? "✓ Selesai Tandai" : "Tandai Posisi"}
              </button>
              <button onClick={removePhoto} style={{ background:"transparent", border:`1px solid ${C.line}`, color:C.faint, padding:"6px 12px", borderRadius:2, fontSize:11.5, cursor:"pointer" }}>
                Hapus
              </button>
            </>
          )}
        </div>
      </div>

      {/* Mode pin: pilih target section dulu */}
      {photo && pinMode && (
        <div style={{ background:C.amberDim, border:`1px solid ${C.amberBorder}`, borderRadius:2, padding:"10px 12px", marginBottom:10 }}>
          {pinTarget ? (
            <div style={{ fontSize:12, color:C.amber, fontWeight:600 }}>
              Tap posisi <b>{pinTarget}</b> di foto di bawah
            </div>
          ) : (
            <div>
              <div style={{ fontSize:11.5, color:C.amber, fontWeight:600, marginBottom:7 }}>Pilih sub-bagian yang mau ditandai:</div>
              <div style={{ display:"flex", gap:5, flexWrap:"wrap" }}>
                {unpinnedSections.length===0 ? (
                  <span style={{ fontSize:11.5, color:C.faint }}>✓ Semua sub-bagian sudah ditandai posisinya</span>
                ) : unpinnedSections.map(({gondola,section})=>(
                  <button key={section} onClick={()=>setPinTarget(section)} style={{ background:GONDOLAS[gondola].dim, border:`1px solid ${GONDOLAS[gondola].border}`, color:GONDOLAS[gondola].color, padding:"5px 11px", borderRadius:2, fontSize:11, fontWeight:700, cursor:"pointer" }}>
                    {section}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {photo && (
        <div style={{ position:"relative", borderRadius:2, overflow:"hidden" }}>
          <img
            ref={imgRef}
            src={photo}
            onClick={pinMode ? handleImageTap : ()=>setShowFull(true)}
            style={{ width:"100%", display:"block", cursor:pinMode?"crosshair":"pointer" }}
            alt="Denah gondola"
          />
          {/* Overlay pins */}
          {Object.entries(pins).map(([section, pos]) => {
            const gondola = section.match(/^[A-Z]/)?.[0];
            const g = GONDOLAS[gondola];
            const isChecked = !!todayLog[section];
            return (
              <div
                key={section}
                onClick={(e)=>{ e.stopPropagation(); if(pinMode){removePin(section);} else {toggleCheckFromDenah(section);} }}
                style={{
                  position:"absolute", left:`${pos.x}%`, top:`${pos.y}%`, transform:"translate(-50%,-50%)",
                  width:26, height:26, borderRadius:2, cursor:"pointer",
                  background: isChecked ? C.green : (g?.color||C.accent),
                  border:"2px solid rgba(255,255,255,.9)",
                  display:"flex", alignItems:"center", justifyContent:"center",
                  fontSize:9.5, fontWeight:900, color:C.onAccent,
                  boxShadow:"0 2px 8px rgba(0,0,0,.4)",
                  transition:"background .2s",
                }}
                title={section}
              >
                {isChecked ? "✓" : section.replace(/^[A-Z]/,"")}
              </div>
            );
          })}
        </div>
      )}

      {!photo && (
        <div style={{ fontSize:11.5, color:C.faint, textAlign:"center", padding:"14px 0" }}>
          Belum ada foto denah. Upload untuk referensi visual layout gondola.
        </div>
      )}

      {photo && !pinMode && Object.keys(pins).length>0 && (
        <div style={{ fontSize:10.5, color:C.faint, marginTop:8, textAlign:"center" }}>
          Tap kotak di denah untuk tandai sudah dicek — otomatis sinkron dengan tab Jadwal Cek
        </div>
      )}

      {showFull && !pinMode && (
        <div onClick={()=>setShowFull(false)} style={{ position:"fixed", inset:0, zIndex:600, background:"rgba(0,0,0,.9)", display:"flex", alignItems:"center", justifyContent:"center", padding:20 }}>
          <img src={photo} style={{ maxWidth:"100%", maxHeight:"90vh", borderRadius:2 }} alt="Denah gondola full"/>
        </div>
      )}
    </div>
  );
}

function GondolaMapView({ items, onFilter }) {
  return (
    <div style={{ marginBottom:16 }}>
      <DenahUpload/>
      <div style={{ fontFamily:FONT_DISPLAY, fontWeight:700,fontSize:19,letterSpacing:"-.03em",color:C.text,marginBottom:11,display:"flex",alignItems:"center",gap:7 }}>{Ic.map} Peta gondola</div>
      <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:10 }}>
        {Object.entries(GONDOLAS).map(([gKey,g])=>{
          const gItems = items.filter(i=>i.gondola===gKey);
          const urgent = gItems.filter(i=>i.urg.level>=2);
          const sections = SECTIONS[gKey];
          return (
            <div key={gKey} style={{ background:C.card,border:`1px solid ${C.line}`,borderRadius:3,overflow:"hidden" }}>
              <div style={{ padding:"10px 12px",display:"flex",alignItems:"center",justifyContent:"space-between",borderBottom:`1px solid ${C.line}` }}>
                <span style={{ fontFamily:FONT_MONO, fontWeight:600,fontSize:11,color:g.color,letterSpacing:".04em" }}>{g.label.toUpperCase()}</span>
                <div style={{ display:"flex",gap:5,alignItems:"center" }}>
                  {urgent.length>0 && <Pill ch={urgent.length} color={C.rose} dim={C.roseDim} bdr={C.roseBorder}/>}
                  <span style={{ fontSize:10,color:C.faint,fontWeight:600 }}>{gItems.length}</span>
                </div>
              </div>
              <div style={{ padding:"7px 9px",display:"flex",flexDirection:"column",gap:3 }}>
                {sections.map(sec=>{
                  const sItems = gItems.filter(i=>i.section===sec);
                  const sUrgent = sItems.filter(i=>i.urg.level>=2);
                  const hasKritis = sItems.some(i=>i.urg.level>=3);
                  if (!sItems.length) return (
                    <div key={sec} style={{ display:"flex",justifyContent:"space-between",padding:"5px 8px" }}>
                      <span style={{ fontFamily:FONT_MONO, fontSize:11,color:C.faint,opacity:.5 }}>{sec}</span>
                      <span style={{ fontFamily:FONT_MONO, fontSize:10,color:C.faint,opacity:.4 }}>—</span>
                    </div>
                  );
                  return (
                    <div key={sec} onClick={()=>onFilter(gKey,sec)} style={{ display:"flex",alignItems:"center",justifyContent:"space-between",padding:"6px 8px",borderRadius:2,background:hasKritis?C.roseDim:sUrgent.length?C.amberDim:"transparent",cursor:"pointer" }}>
                      <span style={{ fontFamily:FONT_MONO, fontSize:11,fontWeight:600,color:hasKritis?C.rose:sUrgent.length?C.amber:g.color }}>{sec}</span>
                      <div style={{ display:"flex",alignItems:"center",gap:6 }}>
                        <span style={{ fontFamily:FONT_MONO, fontSize:10,color:C.sub }}>{sItems.length}</span>
                        <span style={{ color:C.faint }}>{Ic.chevR}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}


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

function TodayBoard({ items, onNavigate }) {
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

// ─── Analytics ────────────────────────────────────────────────────────────────
function Analytics({ items }) {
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

// ─── Action Card ───────────────────────────────────────────────────────────────
const fmtExpShort = d => {
  if (!d) return "—";
  const dt = new Date(d+"T00:00:00");
  if (isNaN(dt)) return d;
  const o = { day:"numeric", month:"short" };
  if (dt.getFullYear() !== new Date().getFullYear()) o.year = "2-digit";
  return dt.toLocaleDateString("id-ID", o);
};

function ActionCard({ item, showAction, sapMap, onSyncSap, onArchive, onMd, onQty, onPull, onRet, onBatalRetur, onEdit, onDel }) {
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

// ─── Form Modal ────────────────────────────────────────────────────────────────
function FormModal({ initial, onSave, onClose, allItems=[] }) {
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


// ─── Laporan View ─────────────────────────────────────────────────────────────
function LaporanView({ items, onBatalRetur }) {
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


// ─── Catatan View — list sederhana buat referensi form kertas ─────────────────
function CatatanView({ items, onEdit, onToggleCatat }) {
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

// ─── Splash Screen ────────────────────────────────────────────────────────────
function SplashScreen({ onDone }) {
  const [phase, setPhase] = useState(0);
  // phase 0: label masuk · phase 1: barcode tercetak · phase 2: fade out
  useEffect(() => {
    const t1 = setTimeout(() => setPhase(1), 260);
    const t2 = setTimeout(() => setPhase(2), 1180);
    const t3 = setTimeout(() => onDone(), 1680);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, []);

  return (
    <div style={{
      position:"fixed", inset:0, zIndex:9999, background:C.bg,
      display:"flex", alignItems:"center", justifyContent:"center", padding:24,
      opacity: phase === 2 ? 0 : 1,
      transition: phase === 2 ? "opacity .45s ease" : "none",
    }}>
      <div style={{
        width:"100%", maxWidth:280, background:C.card, border:`1px solid ${C.lineHi}`,
        borderRadius:3, padding:"22px 20px 18px", position:"relative", overflow:"hidden",
        transform: phase === 2 ? "translateY(-6px)" : "translateY(0)",
        transition:"transform .45s ease",
      }}>
        <div style={{
          position:"absolute", top:0, left:0, height:4, width: phase>=1 ? "100%" : "0%",
          background:C.accent, transition:"width .55s cubic-bezier(.16,1,.3,1)",
        }}/>
        <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:18 }}>
          <div style={{
            width:34, height:34, background:C.accent, borderRadius:2, flexShrink:0,
            display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:2.5,
          }}>
            <span style={{ fontFamily:FONT_MONO, fontSize:8, fontWeight:700, letterSpacing:".08em", color:C.onAccent, lineHeight:1 }}>EXP</span>
            <span style={{ display:"flex", alignItems:"flex-end", gap:1.2, height:6 }}>
              {[2,4,2,5,3,2,4,2].map((h,i)=><span key={i} style={{ width:1.3, height:h, background:C.onAccent, opacity:.9 }}/>)}
            </span>
          </div>
          <div>
            <div style={{ fontFamily:FONT_DISPLAY, fontSize:25, fontWeight:700, letterSpacing:"-.045em", lineHeight:1, color:C.text }}>ExpTracker</div>
            <div style={{ fontFamily:FONT_MONO, fontSize:8.5, color:C.sub, letterSpacing:".12em", marginTop:5 }}>CEK KEDALUWARSA</div>
          </div>
        </div>

        <div style={{ height:22, display:"flex", alignItems:"flex-end", gap:2, overflow:"hidden", marginBottom:10 }}>
          {[5,9,3,12,6,4,10,7,3,11,5,8,4,12,6,3,9,5,7,4,10,6,3,8].map((h,i)=>(
            <span key={i} style={{
              width:i%3===0?2:1.5, height:h, background:C.text,
              transform: phase>=1 ? "scaleY(1)" : "scaleY(0)",
              transformOrigin:"bottom",
              transition:`transform .32s cubic-bezier(.16,1,.3,1) ${i*14}ms`,
            }}/>
          ))}
        </div>
        <div style={{ display:"flex", justifyContent:"space-between", fontFamily:FONT_MONO, fontSize:8.5, color:C.sub, letterSpacing:".06em" }}>
          <span>DATA LOKAL</span>
          <span>{phase>=1 ? "SIAP" : "MEMUAT"}</span>
        </div>
      </div>
      <style>{`
        @media (prefers-reduced-motion: reduce){
          *{transition-duration:.01ms !important; animation-duration:.01ms !important}
        }
      `}</style>
    </div>
  );
}


// ─── Telegram Notification ───────────────────────────────────────────────────
const TG_KEY_TOKEN = "expt_tg_token";
const TG_KEY_CHAT   = "expt_tg_chat";
const TG_KEY_LASTSENT = "expt_tg_lastsent";

function getTgConfig() {
  try {
    return {
      token: localStorage.getItem(TG_KEY_TOKEN) || "",
      chatId: localStorage.getItem(TG_KEY_CHAT) || "",
    };
  } catch { return { token:"", chatId:"" }; }
}
function saveTgConfig(token, chatId) {
  try {
    localStorage.setItem(TG_KEY_TOKEN, token);
    localStorage.setItem(TG_KEY_CHAT, chatId);
  } catch {}
}

async function sendTelegram(text) {
  const { token, chatId } = getTgConfig();
  if (!token || !chatId) return { ok:false, msg:"Token/Chat ID belum diset" };
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML" }),
    });
    const data = await res.json();
    if (!data.ok) return { ok:false, msg: data.description || "Gagal kirim" };
    return { ok:true };
  } catch(e) {
    return { ok:false, msg: e.message };
  }
}

// Pesan Telegram dikirim dengan parse_mode HTML → teks dari user wajib di-escape.
const escHtml = s => String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");

function buildDailySummary(items) {
  const kritis  = items.filter(i=>i.urg.level>=3 && i.days>=0);
  const md      = items.filter(i=>i.phase==="pending_md");
  const pull    = items.filter(i=>i.phase==="pull");
  const expired = items.filter(i=>i.days<0 && i.days>=-7);

  const fmtList = (arr, max=5) => arr.slice(0,max).map(i=>
    `• ${escHtml(i.name)}${i.gondola?` (${escHtml(i.section||i.gondola)})`:""} — ${i.days<0?"expired":`${i.days}h`}`
  ).join("\n") + (arr.length>max?`\n...dan ${arr.length-max} lainnya`:"");

  if (kritis.length===0 && md.length===0 && pull.length===0) {
    return `✅ <b>ExpTracker — Semua Aman</b>\n\nTidak ada barang yang perlu tindakan hari ini. 🎉`;
  }

  let msg = `📦 <b>ExpTracker — Ringkasan Harian</b>\n${new Date().toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long"})}\n\n`;

  if (pull.length) msg += `🚨 <b>Siap Tarik (${pull.length})</b>\n${fmtList(pull)}\n\n`;
  if (md.length)   msg += `🏷️ <b>Perlu Markdown (${md.length})</b>\n${fmtList(md)}\n\n`;
  if (expired.length) msg += `💀 <b>Expired (${expired.length})</b>\n${fmtList(expired,3)}\n\n`;

  msg += `<i>Buka ExpTracker untuk detail & aksi.</i>`;
  return msg;
}


// ─── Telegram Setup Modal ─────────────────────────────────────────────────────
function TelegramSetupModal({ onClose, onSaved }) {
  const cfg = getTgConfig();
  const [token, setToken]   = useState(cfg.token);
  const [chatId, setChatId] = useState(cfg.chatId);
  const [testing, setTesting] = useState(false);
  const [testMsg, setTestMsg] = useState(null);

  const save = () => {
    saveTgConfig(token.trim(), chatId.trim());
    onSaved?.();
    onClose();
  };

  const testSend = async () => {
    saveTgConfig(token.trim(), chatId.trim());
    setTesting(true);
    setTestMsg(null);
    const res = await sendTelegram("✅ <b>ExpTracker terhubung!</b>\n\nNotifikasi harian akan dikirim ke sini setiap kali kamu buka aplikasi.");
    setTesting(false);
    setTestMsg(res.ok ? { ok:true, txt:"Berhasil! Cek Telegram kamu." } : { ok:false, txt:res.msg||"Gagal kirim" });
  };

  return (
    <div style={{ position:"fixed",inset:0,zIndex:400,background:"rgba(20,21,15,.55)",display:"flex",alignItems:"flex-end" }}>
      <div style={{ width:"100%",maxHeight:"90vh",overflowY:"auto",background:C.bgSoft,borderRadius:"3px 3px 0 0",padding:"14px 12px 32px",borderTop:`1px solid ${C.lineHi}` }}>
        <div style={{ width:36,height:3,background:C.lineHi,borderRadius:1,margin:"0 auto 14px" }}/>
        <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16,padding:"0 2px" }}>
          <span style={{ fontFamily:FONT_DISPLAY,fontWeight:700,fontSize:21,letterSpacing:"-.035em",color:C.text }}>Notifikasi Telegram</span>
          <button onClick={onClose} aria-label="Tutup" style={{ background:"transparent",border:`1px solid ${C.lineHi}`,color:C.sub,width:36,height:36,borderRadius:2,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center" }}>{Ic.close}</button>
        </div>

        <div style={{ background:C.accentDim, border:`1px solid ${C.accentBorder}`, borderRadius:2, padding:"12px 13px", marginBottom:16, fontSize:12, color:C.sub, lineHeight:1.6 }}>
          Ringkasan barang yang perlu tindakan akan otomatis dikirim ke Telegram <b style={{color:C.accent}}>sekali sehari</b> saat kamu buka aplikasi ini.
        </div>

        <div style={{ display:"grid", gap:12, marginBottom:16 }}>
          <div>
            <div style={{ fontSize:10.5,color:C.sub,marginBottom:5,fontWeight:600 }}>Bot Token</div>
            <input value={token} onChange={e=>setToken(e.target.value)} placeholder="123456789:AAH..." style={{ width:"100%",background:C.bg,border:`1px solid ${C.line}`,borderRadius:2,padding:"10px 11px",color:C.text,fontSize:12.5,fontFamily:FONT_MONO }}/>
          </div>
          <div>
            <div style={{ fontSize:10.5,color:C.sub,marginBottom:5,fontWeight:600 }}>Chat ID</div>
            <input value={chatId} onChange={e=>setChatId(e.target.value)} placeholder="987654321" style={{ width:"100%",background:C.bg,border:`1px solid ${C.line}`,borderRadius:2,padding:"10px 11px",color:C.text,fontSize:12.5,fontFamily:FONT_MONO }}/>
          </div>
        </div>

        {testMsg && (
          <div style={{ background:testMsg.ok?C.greenDim:C.roseDim, border:`1px solid ${testMsg.ok?C.greenBorder:C.roseBorder}`, borderRadius:2, padding:"9px 12px", marginBottom:14, fontSize:12, color:testMsg.ok?C.green:C.rose, fontWeight:600 }}>
            {testMsg.txt}
          </div>
        )}

        <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:8 }}>
          <button onClick={testSend} disabled={!token||!chatId||testing} style={{ background:"transparent",border:`1px solid ${C.accentBorder}`,color:C.accent,padding:12,borderRadius:2,fontWeight:700,fontSize:13,cursor:token&&chatId?"pointer":"not-allowed",opacity:token&&chatId?1:.5 }}>
            {testing?"Mengirim...":"Test Kirim"}
          </button>
          <button onClick={save} disabled={!token||!chatId} style={{ background:C.accent,border:"none",color:C.onAccent,padding:12,borderRadius:2,fontWeight:700,fontSize:13,cursor:token&&chatId?"pointer":"not-allowed",opacity:token&&chatId?1:.5 }}>
            Simpan
          </button>
        </div>

        <div style={{ marginTop:16, fontSize:11, color:C.faint, lineHeight:1.7 }}>
          <b style={{color:C.sub}}>Belum punya bot?</b><br/>
          1. Chat <b>@BotFather</b> di Telegram, ketik /newbot<br/>
          2. Salin Token yang diberikan<br/>
          3. Chat bot kamu, buka <code style={{background:C.cardHi,padding:"1px 5px",borderRadius:4}}>api.telegram.org/bot[TOKEN]/getUpdates</code><br/>
          4. Cari tulisan <code style={{background:C.cardHi,padding:"1px 5px",borderRadius:4}}>chat id</code> di hasilnya — itu Chat ID kamu
        </div>
      </div>
    </div>
  );
}


// ─── Jadwal Cek Gondola View ──────────────────────────────────────────────────
function JadwalCekView() {
  const [schedule, setSchedule] = useState(loadCheckSchedule);
  const [checkLog, setCheckLog] = useState(loadCheckLog);
  const [editMode, setEditMode] = useState(false);
  const [editSections, setEditSections] = useState(false);
  const [selGondola, setSelGondola] = useState("A");
  const [sectionsVersion, setSectionsVersion] = useState(0); // trigger re-render saat SECTIONS berubah
  const [newSectionName, setNewSectionName] = useState("");
  const [plan, setPlan]         = useState(loadCheckPlan);
  const [showGen, setShowGen]   = useState(false);
  const [sel, setSel]           = useState([]);
  const [cycles, setCycles]     = useState(2);
  const [showAllPlan, setShowAllPlan] = useState(false);

  const today = todayKey();
  const todayDay = todayDayCode();
  const todayLog = checkLog[today] || {};

  // ── Jadwal bulanan ──
  const planActive = !!(plan && plan.month===today.slice(0,7));
  const planToday  = planActive ? (plan.plan[today] || []) : null;
  const isSchedToday = section => planActive ? planToday.includes(section) : (schedule[section]||[]).includes(todayDay);
  const remDates = useMemo(()=>{
    const out = []; const t = new Date(); t.setHours(0,0,0,0);
    for (const d = new Date(t); d.getMonth()===t.getMonth(); d.setDate(d.getDate()+1)) out.push(ymd(d));
    return out;
  },[today]);
  const totalSecs = Object.values(SECTIONS).reduce((a,x)=>a+x.length,0);
  const secG = (()=>{ const m={}; Object.entries(SECTIONS).forEach(([g,ss])=>ss.forEach(x=>{ m[x]=g; })); return m; })();
  const spreadTo = n => {
    const R = remDates.length; n = Math.max(1, Math.min(R, n));
    setSel(Array.from({length:n},(_,i)=>remDates[Math.floor((i+0.5)*R/n)]));
  };
  const openGen = () => {
    const base = planActive ? plan.dates.filter(d=>remDates.includes(d)) : remDates.filter(d=>new Date(d+"T00:00:00").getDay()!==0);
    setSel(base.length ? base : remDates);
    if (planActive) setCycles(plan.cycles || 2);
    setShowGen(true);
  };
  const toggleDate = d => setSel(p=>p.includes(d) ? p.filter(x=>x!==d) : [...p,d].sort());
  const makePlan = () => {
    if (!sel.length) return;
    const dates = [...sel].sort();
    setPlan({ month:dates[0].slice(0,7), cycles, dates, plan:buildCheckPlan(dates, cycles, SECTIONS), createdAt:new Date().toISOString() });
    setShowGen(false); setShowAllPlan(false);
    if (navigator.vibrate) navigator.vibrate([40,30,40]);
  };
  const clearPlan = () => { if (confirm("Hapus jadwal bulanan? Jadwal mingguan biasa dipakai lagi.")) setPlan(null); };

  const addSection = () => {
    const name = newSectionName.trim().toUpperCase();
    if (!name) return;
    if (SECTIONS[selGondola].includes(name)) { alert("Sub-bagian ini sudah ada"); return; }
    SECTIONS = { ...SECTIONS, [selGondola]: [...SECTIONS[selGondola], name] };
    saveSections(SECTIONS);
    // Sub-bagian baru langsung dijadwalkan semua hari (bisa diubah di mode "Atur Jadwal").
    setSchedule(prev => ({ ...prev, [name]: prev[name] || [...DAY_KEYS] }));
    setNewSectionName("");
    setSectionsVersion(v=>v+1);
  };

  const removeSection = (section) => {
    if (!confirm(`Hapus sub-bagian "${section}"?\n\nBarang yang ada di sub-bagian ini tidak akan terhapus, hanya kehilangan label lokasi.`)) return;
    SECTIONS = { ...SECTIONS, [selGondola]: SECTIONS[selGondola].filter(s=>s!==section) };
    saveSections(SECTIONS);
    // Bersihkan jadwal & rencana bulanan untuk section yang dihapus
    setSchedule(prev => { const next={...prev}; delete next[section]; return next; });
    setPlan(prev => prev ? { ...prev, plan: Object.fromEntries(Object.entries(prev.plan).map(([d,secs])=>[d, secs.filter(s=>s!==section)])) } : prev);
    setSectionsVersion(v=>v+1);
  };

  useEffect(()=>saveCheckSchedule(schedule), [schedule]);
  useEffect(()=>saveCheckPlan(plan), [plan]);
  useEffect(()=>saveCheckLog(checkLog), [checkLog]);

  // Bersihkan log lebih dari 14 hari biar tidak menumpuk
  useEffect(() => {
    const cutoff = Date.now() - 45*86400000; // simpan 45 hari supaya progres bulanan terlihat
    setCheckLog(prev => {
      const cleaned = {};
      Object.entries(prev).forEach(([date, val]) => {
        if (new Date(date).getTime() >= cutoff) cleaned[date] = val;
      });
      return cleaned;
    });
  }, []);

  const toggleCheck = (section) => {
    setCheckLog(prev => {
      const dayData = { ...(prev[today]||{}) };
      dayData[section] = !dayData[section];
      if(navigator.vibrate) navigator.vibrate(30);
      return { ...prev, [today]: dayData };
    });
  };

  const toggleScheduleDay = (section, day) => {
    setSchedule(prev => {
      const days = prev[section] || [];
      const next = days.includes(day) ? days.filter(d=>d!==day) : [...days, day];
      return { ...prev, [section]: next };
    });
  };

  // Sub-bagian yang dijadwalkan hari ini
  const scheduledToday = Object.entries(SECTIONS).flatMap(([g,secs])=>secs.map(s=>({gondola:g, section:s}))).filter(({section}) => isSchedToday(section));
  const checkedCount = scheduledToday.filter(({section}) => todayLog[section]).length;
  const totalToday = scheduledToday.length;
  const pct = totalToday>0 ? Math.round((checkedCount/totalToday)*100) : 100;

  return (
    <div key={sectionsVersion}>
      {/* Progress hari ini */}
      <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:3, padding:"14px 13px", marginBottom:10 }}>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:10 }}>
          <div>
            <div style={{ fontFamily:FONT_DISPLAY, fontSize:17, fontWeight:700, letterSpacing:"-.025em", color:C.text }}>Progress cek hari ini</div>
            <div style={{ fontFamily:FONT_MONO, fontSize:9, color:C.sub, marginTop:4, letterSpacing:".04em" }}>
              {new Date().toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long"}).toUpperCase()}
            </div>
          </div>
          <div style={{ textAlign:"right" }}>
            <div style={{ fontFamily:FONT_MONO, fontSize:20, fontWeight:600, color: pct===100?C.green:C.accent, fontVariantNumeric:"tabular-nums", lineHeight:1 }}>
              {checkedCount}/{totalToday}
            </div>
            <div style={{ fontFamily:FONT_MONO, fontSize:8.5, color:C.sub, marginTop:3 }}>SUB-BAGIAN</div>
          </div>
        </div>
        <div style={{ height:6, background:C.cardHi, borderRadius:1, overflow:"hidden" }}>
          <div style={{ height:"100%", width:`${pct}%`, background: pct===100?C.green:C.accent, borderRadius:1, transition:"width .4s" }}/>
        </div>
        {totalToday===0 && (
          <div style={{ fontSize:11.5, color:C.faint, marginTop:10, textAlign:"center" }}>
            {planActive ? "Hari ini bukan hari masuk di jadwal bulanan." : "Tidak ada sub-bagian dijadwalkan hari ini. Atur jadwal di bawah."}
          </div>
        )}
        {totalToday>0 && pct===100 && (
          <div style={{ fontSize:12, color:C.green, marginTop:10, textAlign:"center", fontWeight:600 }}>
            Semua sub-bagian hari ini sudah dicek!
          </div>
        )}
      </div>

      {/* Jadwal bulanan otomatis */}
      <div style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:3, padding:"14px 13px", marginBottom:10 }}>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:10 }}>
          <div>
            <div style={{ fontFamily:FONT_DISPLAY, fontSize:17, fontWeight:700, letterSpacing:"-.025em", color:C.text }}>Jadwal cek bulan ini</div>
            <div style={{ fontFamily:FONT_UI, fontSize:11, color:C.sub, marginTop:3 }}>
              {planActive ? `${plan.dates.length} hari masuk · tiap rak dicek ${plan.cycles}×` : "Belum ada jadwal bulanan"}
            </div>
          </div>
          <button onClick={showGen ? ()=>setShowGen(false) : openGen} style={{ background:showGen?"transparent":C.accent, border:showGen?`1px solid ${C.lineHi}`:"1px solid "+C.accent, color:showGen?C.sub:C.onAccent, padding:"8px 12px", borderRadius:2, fontSize:12, fontWeight:700, cursor:"pointer", whiteSpace:"nowrap", fontFamily:FONT_UI }}>
            {showGen ? "Tutup" : planActive ? "Buat ulang" : "Buat jadwal"}
          </button>
        </div>

        {showGen && (
          <div style={{ marginTop:14 }}>
            <div style={{ fontSize:11.5, color:C.sub, lineHeight:1.5, marginBottom:10 }}>
              Atur jumlah hari masuk, tanggalnya disebar rata. Tap tanggal untuk ubah manual (mis. hari libur).
            </div>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:12 }}>
              <span style={{ fontSize:12.5, color:C.sub, fontWeight:600 }}>Hari masuk bulan ini</span>
              <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                <button onClick={()=>spreadTo(sel.length-1)} style={{ width:38, height:38, borderRadius:2, background:C.cardHi, border:`1px solid ${C.line}`, color:C.text, fontSize:18, fontWeight:700, cursor:"pointer" }}>−</button>
                <span style={{ fontSize:22, fontWeight:800, color:C.text, minWidth:32, textAlign:"center", fontVariantNumeric:"tabular-nums" }}>{sel.length}</span>
                <button onClick={()=>spreadTo(sel.length+1)} style={{ width:38, height:38, borderRadius:2, background:C.cardHi, border:`1px solid ${C.line}`, color:C.text, fontSize:18, fontWeight:700, cursor:"pointer" }}>+</button>
              </div>
            </div>

            <div style={{ display:"grid", gridTemplateColumns:"repeat(7,1fr)", gap:5, marginBottom:12 }}>
              {DAY_KEYS.map(k=><div key={k} style={{ fontSize:9.5, color:C.faint, textAlign:"center", fontWeight:600 }}>{DAY_LABELS[k]}</div>)}
              {Array.from({length:new Date(remDates[0]+"T00:00:00").getDay()}).map((_,i)=><div key={"b"+i}/>)}
              {remDates.map(d=>{
                const on = sel.includes(d);
                return (
                  <button key={d} onClick={()=>toggleDate(d)} style={{ background:on?C.accent:C.cardHi, border:`1px solid ${on?C.accent:C.line}`, color:on?C.onAccent:C.sub, borderRadius:2, padding:"9px 0", fontSize:12.5, fontWeight:700, cursor:"pointer", fontVariantNumeric:"tabular-nums" }}>
                    {Number(d.slice(8))}
                  </button>
                );
              })}
            </div>

            <div style={{ fontSize:12.5, color:C.sub, fontWeight:600, marginBottom:7 }}>Tiap rak dicek berapa kali bulan ini?</div>
            <div style={{ display:"flex", gap:7, marginBottom:10 }}>
              {[1,2,3].map(n=>(
                <button key={n} onClick={()=>setCycles(n)} style={{ flex:1, background:cycles===n?C.accentDim:C.cardHi, border:`1.5px solid ${cycles===n?C.accentBorder:C.line}`, color:cycles===n?C.accent:C.sub, padding:"10px 0", borderRadius:2, fontSize:13, fontWeight:700, cursor:"pointer" }}>{n}×</button>
              ))}
            </div>
            <div style={{ fontSize:11.5, color:C.faint, lineHeight:1.5, marginBottom:12 }}>
              {totalSecs} sub-bagian × {cycles} = {totalSecs*cycles} pengecekan, sekitar <b style={{ color:C.text }}>{sel.length ? Math.ceil(totalSecs*cycles/sel.length) : 0} sub-bagian per hari</b>.
              {cycles===1 && " Sekali sebulan cukup rawan — barang bisa terlewat."}
              {cycles>=2 && " Rak yang sama dicek kira-kira tiap " + Math.max(1, Math.round(30/cycles)) + " hari."}
            </div>
            <button onClick={makePlan} disabled={!sel.length} style={{ width:"100%", background:C.accent, border:"none", color:C.onAccent, padding:13, borderRadius:2, fontWeight:700, fontSize:14, cursor:"pointer", opacity:sel.length?1:.4 }}>
              Buat Jadwal
            </button>
          </div>
        )}

        {!showGen && planActive && (()=>{
          const planDates = [...plan.dates].sort();
          const upcoming  = planDates.filter(d=>d>=today);
          const shown     = showAllPlan ? planDates : upcoming.slice(0,7);
          return (
            <div style={{ marginTop:12, display:"flex", flexDirection:"column", gap:7 }}>
              {shown.map(d=>{
                const secs = plan.plan[d] || [];
                const dt   = new Date(d+"T00:00:00");
                const isToday = d===today;
                const done = secs.filter(x=>checkLog[d] && checkLog[d][x]).length;
                return (
                  <div key={d} style={{ background:isToday?C.accentDim:C.cardHi, border:`1px solid ${isToday?C.accentBorder:C.line}`, borderRadius:2, padding:"10px 12px", opacity:d<today?.7:1 }}>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline", marginBottom:7 }}>
                      <span style={{ fontSize:12.5, fontWeight:700, color:isToday?C.accent:C.text }}>
                        {isToday?"Hari ini · ":""}{DAY_LABELS[DAY_KEYS[dt.getDay()]]} {dt.getDate()} {dt.toLocaleDateString("id-ID",{month:"short"})}
                      </span>
                      <span style={{ fontSize:11, color:(secs.length>0&&done===secs.length)?C.green:C.faint, fontVariantNumeric:"tabular-nums" }}>
                        {d<=today ? `${done}/${secs.length} dicek` : `${secs.length} rak`}
                      </span>
                    </div>
                    <div style={{ display:"flex", gap:5, flexWrap:"wrap" }}>
                      {secs.length===0 && <span style={{ fontSize:11, color:C.faint }}>—</span>}
                      {secs.map(x=>{
                        const gg = secG[x] ? GONDOLAS[secG[x]] : null;
                        const ok = !!(checkLog[d] && checkLog[d][x]);
                        return <span key={x} style={{ background:ok?C.greenDim:(gg?gg.dim:C.card), border:`1px solid ${ok?C.greenBorder:(gg?gg.border:C.line)}`, color:ok?C.green:(gg?gg.color:C.sub), borderRadius:2, padding:"3px 9px", fontSize:12, fontWeight:700 }}>{x}</span>;
                      })}
                    </div>
                  </div>
                );
              })}
              <div style={{ display:"flex", gap:8, marginTop:2 }}>
                <button onClick={()=>setShowAllPlan(v=>!v)} style={{ flex:1, background:"transparent", border:`1px solid ${C.line}`, color:C.sub, padding:"9px", borderRadius:2, fontSize:12, fontWeight:600, cursor:"pointer" }}>
                  {showAllPlan ? "Tampilkan 7 hari ke depan" : `Lihat semua (${planDates.length} hari)`}
                </button>
                <button onClick={clearPlan} style={{ background:"transparent", border:`1px solid ${C.roseBorder}`, color:C.rose, padding:"9px 14px", borderRadius:2, fontSize:12, fontWeight:600, cursor:"pointer" }}>Hapus</button>
              </div>
            </div>
          );
        })()}

        {!showGen && !planActive && (
          <div style={{ fontSize:11.5, color:C.faint, lineHeight:1.5, marginTop:10 }}>
            Masukkan berapa hari kamu masuk bulan ini, aplikasi membagi semua sub-bagian per hari. Sampai dibuat, jadwal mingguan di bawah yang dipakai.
          </div>
        )}
      </div>

      {/* Toggle edit mode */}
      <div style={{ display:"flex", justifyContent:"flex-end", gap:7, marginBottom:10 }}>
        <button onClick={()=>{setEditSections(p=>!p); setEditMode(false);}} style={{ background:editSections?C.accentDim:"transparent", border:`1px solid ${editSections?C.accentBorder:C.line}`, color:editSections?C.accent:C.sub, padding:"6px 13px", borderRadius:2, fontSize:12, fontWeight:600, cursor:"pointer" }}>
          {editSections ? "✓ Selesai" : "Atur Sub-Bagian"}
        </button>
        <button onClick={()=>{setEditMode(p=>!p); setEditSections(false);}} style={{ background:editMode?C.accentDim:"transparent", border:`1px solid ${editMode?C.accentBorder:C.line}`, color:editMode?C.accent:C.sub, padding:"6px 13px", borderRadius:2, fontSize:12, fontWeight:600, cursor:"pointer" }}>
          {editMode ? "✓ Selesai" : "Atur Jadwal"}
        </button>
      </div>

      {/* Gondola selector */}
      <div style={{ display:"flex", gap:6, marginBottom:12 }}>
        {Object.entries(GONDOLAS).map(([k,g])=>{
          const gSecs = SECTIONS[k];
          const gScheduledToday = gSecs.filter(s=>isSchedToday(s));
          const gCheckedToday = gScheduledToday.filter(s=>todayLog[s]).length;
          return (
            <button key={k} onClick={()=>setSelGondola(k)} style={{ flex:1, background:selGondola===k?g.dim:C.card, border:`1.5px solid ${selGondola===k?g.border:C.line}`, borderRadius:2, padding:"9px 6px", cursor:"pointer" }}>
              <div style={{ fontSize:14, fontWeight:800, color:selGondola===k?g.color:C.sub }}>{k}</div>
              {gScheduledToday.length>0 && (
                <div style={{ fontSize:9, color:gCheckedToday===gScheduledToday.length?C.green:C.faint, marginTop:2 }}>
                  {gCheckedToday}/{gScheduledToday.length}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* List sub-bagian untuk gondola terpilih */}
      {editSections ? (
        <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
          <div style={{ background:C.accentDim, border:`1px solid ${C.accentBorder}`, borderRadius:2, padding:"10px 12px", fontSize:11.5, color:C.sub, marginBottom:2 }}>
            Atur jumlah sub-bagian gondola <b style={{color:C.accent}}>{selGondola}</b> sesuai kondisi rak sebenarnya — bisa beda-beda tiap gondola.
          </div>
          {SECTIONS[selGondola].map(section => (
            <div key={section} style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:2, padding:"11px 13px", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
              <span style={{ fontFamily:FONT_MONO, fontWeight:700, fontSize:13, color:C.text }}>{section}</span>
              <button onClick={()=>removeSection(section)} style={{ background:C.roseDim, border:`1px solid ${C.roseBorder}`, color:C.rose, padding:"5px 11px", borderRadius:2, fontSize:11.5, fontWeight:600, cursor:"pointer" }}>
                Hapus
              </button>
            </div>
          ))}
          {/* Tambah baru */}
          <div style={{ display:"flex", gap:7, marginTop:4 }}>
            <input
              value={newSectionName}
              onChange={e=>setNewSectionName(e.target.value)}
              placeholder={`Nama baru, mis. ${selGondola}${SECTIONS[selGondola].length+1}`}
              style={{ flex:1, background:C.bg, border:`1px solid ${C.line}`, borderRadius:2, padding:"10px 12px", color:C.text, fontSize:13 }}
              onKeyDown={e=>{ if(e.key==="Enter") addSection(); }}
            />
            <button onClick={addSection} style={{ background:C.accent, border:"none", color:C.onAccent, padding:"10px 18px", borderRadius:2, fontWeight:700, fontSize:13, cursor:"pointer" }}>
              + Tambah
            </button>
          </div>
          {SECTIONS[selGondola].length===0 && (
            <div style={{ textAlign:"center", padding:"20px 0", color:C.faint, fontSize:12.5 }}>
              Belum ada sub-bagian di gondola {selGondola}. Tambahkan di atas.
            </div>
          )}
        </div>
      ) : (
      <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
        {SECTIONS[selGondola].map(section => {
          const isScheduledToday = isSchedToday(section);
          const isChecked = !!todayLog[section];
          const g = GONDOLAS[selGondola];

          if (editMode) {
            // Mode edit: tampilkan 7 toggle hari
            return (
              <div key={section} style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:3, padding:"12px 13px" }}>
                <div style={{ fontFamily:FONT_MONO, fontWeight:700, fontSize:13, color:C.text, marginBottom:9 }}>{section}</div>
                <div style={{ display:"flex", gap:5 }}>
                  {DAY_KEYS.map(day => {
                    const active = (schedule[section]||[]).includes(day);
                    return (
                      <button key={day} onClick={()=>toggleScheduleDay(section, day)} style={{ flex:1, background:active?g.dim:C.cardHi, border:`1px solid ${active?g.border:C.line}`, color:active?g.color:C.faint, padding:"7px 0", borderRadius:2, fontSize:10.5, fontWeight:700, cursor:"pointer" }}>
                        {DAY_LABELS[day]}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          }

          // Mode normal: checklist harian
          if (!isScheduledToday) return (
            <div key={section} style={{ background:C.card, border:`1px solid ${C.line}`, borderRadius:3, padding:"12px 13px", opacity:.4, display:"flex", alignItems:"center", justifyContent:"space-between" }}>
              <span style={{ fontFamily:FONT_MONO, fontWeight:700, fontSize:13, color:C.faint }}>{section}</span>
              <span style={{ fontFamily:FONT_UI, fontSize:10.5, color:C.faint }}>Tidak dijadwalkan hari ini</span>
            </div>
          );

          return (
            <div key={section} onClick={()=>toggleCheck(section)} style={{ background:isChecked?C.greenDim:C.card, border:`1.5px solid ${isChecked?C.greenBorder:C.line}`, borderRadius:3, padding:"13px 14px", display:"flex", alignItems:"center", gap:12, cursor:"pointer", transition:"all .15s" }}>
              <div style={{ width:26, height:26, borderRadius:2, border:`2px solid ${isChecked?C.green:C.line}`, background:isChecked?C.green:"transparent", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                {isChecked && <span style={{ color:C.onAccent, fontSize:15, fontWeight:900 }}>✓</span>}
              </div>
              <div style={{ flex:1 }}>
                <div style={{ fontFamily:FONT_MONO, fontWeight:700, fontSize:14, color:isChecked?C.green:C.text }}>{section}</div>
                <div style={{ fontFamily:FONT_UI, fontSize:10.5, color:C.sub, marginTop:1 }}>
                  {isChecked ? "Sudah dicek hari ini" : "Belum dicek — tap untuk tandai"}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      )}
    </div>
  );
}


// ─── SAP Stok On Display — lookup by barcode (konsep VLOOKUP) ─────────────────
const SAP_KEY = "expt_sap_stock"; // { updatedAt, fileName, count, rows:{ barcode:[nama, qty, article] } }
// Samakan format barcode: buang spasi/non-angka dan nol di depan (EAN-13 vs UPC-12)
const normBarcode = v => String(v ?? "").replace(/\D/g,"").replace(/^0+/,"");

function loadSap() {
  try { const raw = localStorage.getItem(SAP_KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
}
function saveSap(data) {
  try { localStorage.setItem(SAP_KEY, JSON.stringify(data)); return true; } catch { return false; }
}
function sapLookup(sap, barcode) {
  if (!sap || !barcode) return null;
  const key = normBarcode(barcode);
  if (!key) return null;
  const hit = sap.rows[key];
  return hit ? { name:hit[0], qty:hit[1], article:hit[2], price:hit[3]||0 } : null;
}

// Bagi qty SAP (total semua batch satu barcode) ke tiap batch:
// kalau turun → dikurangi dari exp TERLAMA dulu (batch lama terjual duluan); kalau naik → ditambah ke exp terbaru.
function allocSap(itemsAsc, S) {
  const qs = itemsAsc.map(i=>({ id:i.id, q:parseInt(i.qty)||0, orig:parseInt(i.qty)||0, archived:!!i.archived }));
  let delta = S - qs.reduce((a,x)=>a+x.q, 0);
  if (delta < 0) {
    for (const x of qs) { if (delta===0) break; const t = Math.min(x.q, -delta); x.q -= t; delta += t; }
  } else if (delta > 0) {
    const tgt = [...qs].reverse().find(x=>!x.archived) || qs[qs.length-1];
    tgt.q += delta;
  }
  return qs.filter(x=>x.q!==x.orig).map(x=>({ id:x.id, qty:x.q }));
}
// Kelompokkan barang per barcode lalu bandingkan total qty app dengan SAP (barang ditarik/diretur dilewati)
function sapGroups(sap, rawItems) {
  const out = { groups:[], missing:[], nameDiff:[], priceDiff:[] };
  if (!sap) return out;
  const byKey = new Map();
  for (const i of rawItems) {
    if (i.pulled || i.returned) continue;
    const hit = sapLookup(sap, i.barcode);
    if (!hit) { out.missing.push(i); continue; }
    const key = normBarcode(i.barcode);
    if (!byKey.has(key)) byKey.set(key, { key, hit, items:[] });
    byKey.get(key).items.push(i);
    const sp = parseInt(hit.price) || 0;
    if (sp > 0 && Math.round(parseFloat(i.price)||0) !== sp) out.priceDiff.push({ item:i, cur:parseFloat(i.price)||0, sap:sp });
    const sn = String(hit.name || "").trim();
    if (sn && sn.toLowerCase() !== String(i.name || "").trim().toLowerCase()) out.nameDiff.push({ item:i, cur:i.name, sap:sn });
  }
  for (const g of byKey.values()) {
    g.items.sort((a,b)=>String(a.expDate).localeCompare(String(b.expDate)));
    g.app   = g.items.reduce((a,i)=>a+(parseInt(i.qty)||0), 0);
    g.sap   = Math.max(0, parseInt(g.hit.qty)||0);
    g.name  = g.items[0].name;
    g.alloc = allocSap(g.items, g.sap);
    out.groups.push(g);
  }
  return out;
}
function sapCompare(sap, rawItems) {
  const r = sapGroups(sap, rawItems);
  return {
    same: r.groups.filter(g=>g.app===g.sap),
    diff: r.groups.filter(g=>g.app!==g.sap),
    missing: r.missing,
    nameDiff: r.nameDiff,
    priceDiff: r.priceDiff,
  };
}
// Ubah qty satu barang; isi soldOutAt kalau markdown baru habis (dipakai onQty & sinkron SAP)
function applyQty(i, v) {
  const cur = parseInt(i.qty) || 0;
  const justSoldOut = v===0 && i.markedDown && cur>0;
  const now = new Date().toISOString();
  const out = { ...i, qty:v, soldOutAt: justSoldOut ? now : (v>0 ? null : i.soldOutAt), updatedAt:now };
  if (justSoldOut) { out.archived = true; out.archivedAt = now; out.archiveReason = "habis"; }
  else if (v>0 && i.archived && i.archiveReason==="habis") { out.archived = false; out.archivedAt = null; out.archiveReason = null; } // restock → balik ke board
  return out;
}

// Baca file .xls / .xlsx / .csv — header dicari otomatis (tidak harus di baris 1)
async function parseSapFile(file) {
  const XLSX = await import("xlsx");
  const buf  = await file.arrayBuffer();
  const wb   = XLSX.read(buf, { type:"array" });
  const ws   = wb.Sheets[wb.SheetNames[0]];
  const grid = XLSX.utils.sheet_to_json(ws, { header:1, raw:true, defval:"" });

  const hIdx = grid.findIndex(r => r.some(cell => String(cell).trim().toLowerCase()==="barcode"));
  if (hIdx < 0) throw new Error('Kolom "barcode" tidak ditemukan di file ini');

  const head  = grid[hIdx].map(cell => String(cell).trim().toLowerCase());
  const cBar  = head.indexOf("barcode");
  const cArt  = head.findIndex(h => h==="article");
  const cName = head.findIndex(h => h.includes("description") || h.includes("nama"));
  const cQty  = head.findIndex(h => h==="qty" || h.includes("stok") || h.includes("stock"));
  // Kolom harga jual (abaikan kolom harga modal/beli kalau ada)
  const isModal = h => /modal|beli|cost|hpp/.test(h);
  let cPrice = head.findIndex(h => /harga|price/.test(h) && /jual/.test(h) && !isModal(h));
  if (cPrice < 0) cPrice = head.findIndex(h => /harga|price/.test(h) && !isModal(h));
  if (cName < 0) throw new Error('Kolom nama ("Article Description") tidak ditemukan');
  if (cQty  < 0) throw new Error('Kolom "qty" tidak ditemukan');

  const parsePrice = v => {
    if (typeof v === "number") return Math.round(v) || 0;
    const t = String(v ?? "").trim();
    if (!t || t.startsWith("#")) return 0;                       // "#N/A" dll → tanpa harga
    const n = /^\d+(\.\d{1,2})?$/.test(t) ? parseFloat(t) : parseFloat(t.replace(/[^\d,]/g,"").replace(",","."));
    return Math.round(n) || 0;
  };

  const rows = {};
  let count = 0, skipped = 0, priced = 0;
  for (let r = hIdx+1; r < grid.length; r++) {
    const row = grid[r];
    const rawBc = String(row[cBar] ?? "").trim();
    if (!rawBc) continue;
    if (!/^\d{5,}$/.test(rawBc)) { skipped++; continue; }        // barcode rusak (mis. "8.5") dilewati
    const bc = normBarcode(rawBc);
    if (!bc) continue;
    const name = String(row[cName] ?? "").trim();
    const qty  = parseInt(String(row[cQty] ?? "").replace(/[^\d-]/g,"")) || 0;
    const art  = cArt >= 0 ? String(row[cArt] ?? "").trim() : "";
    const price = cPrice >= 0 ? parsePrice(row[cPrice]) : 0;
    if (rows[bc]) { rows[bc][1] += qty; if (!rows[bc][3] && price) { rows[bc][3] = price; priced++; } }   // barcode kembar → qty dijumlahkan
    else          { rows[bc] = [name, qty, art, price]; count++; if (price) priced++; }
  }
  return { rows, count, skipped, priced };
}

function SapImportModal({ onClose, items=[], onChanged, onSyncAll, onSyncNames, onSyncPrices }) {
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

// ─── Arsip — barang yang disembunyikan dari board (habis terjual / manual) ─────
function ArsipView({ items, onRestore, onDel }) {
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

// ─── Filter (tipe + fase) dalam satu lembar ──────────────────────────────────
function FilterSheet({ filterType, setFilterType, phaseF, setPhaseF, pc, onClose }) {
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

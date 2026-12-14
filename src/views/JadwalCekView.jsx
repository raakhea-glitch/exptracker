import React, { useState, useEffect, useMemo } from "react";
import { C, FONT_DISPLAY, FONT_UI, FONT_MONO } from "../theme.js";
import { GONDOLAS, SECTIONS, setSections, saveSections } from "../lib/sections.js";
import { DAY_KEYS, DAY_LABELS, loadCheckSchedule, saveCheckSchedule, todayDayCode, loadCheckLog, saveCheckLog, loadCheckPlan, saveCheckPlan, buildCheckPlan } from "../lib/checkSchedule.js";
import { todayKey, ymd } from "../lib/utils.js";
// ─── Jadwal Cek Gondola View ──────────────────────────────────────────────────
export function JadwalCekView() {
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
    const nextSections = { ...SECTIONS, [selGondola]: [...SECTIONS[selGondola], name] };
    setSections(nextSections);
    saveSections(nextSections);
    // Sub-bagian baru langsung dijadwalkan semua hari (bisa diubah di mode "Atur Jadwal").
    setSchedule(prev => ({ ...prev, [name]: prev[name] || [...DAY_KEYS] }));
    setNewSectionName("");
    setSectionsVersion(v=>v+1);
  };

  const removeSection = (section) => {
    if (!confirm(`Hapus sub-bagian "${section}"?\n\nBarang yang ada di sub-bagian ini tidak akan terhapus, hanya kehilangan label lokasi.`)) return;
    const nextSections = { ...SECTIONS, [selGondola]: SECTIONS[selGondola].filter(s=>s!==section) };
    setSections(nextSections);
    saveSections(nextSections);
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






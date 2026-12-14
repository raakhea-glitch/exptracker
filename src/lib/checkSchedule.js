import { allSectionsFlat } from "./sections.js";

// ─── Jadwal Cek Gondola — storage & helper ───────────────────────────────────
const CHECK_SCHEDULE_KEY = "expt_check_schedule"; // { "A1": ["mon","tue",...], ... }
const CHECK_LOG_KEY      = "expt_check_log";      // { "2026-07-10": { "A1": true, ... } }

export const DAY_KEYS = ["sun","mon","tue","wed","thu","fri","sat"];
export const DAY_LABELS = { sun:"Min", mon:"Sen", tue:"Sel", wed:"Rab", thu:"Kam", fri:"Jum", sat:"Sab" };
export function loadCheckSchedule() {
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
export function saveCheckSchedule(sched) {
  try { localStorage.setItem(CHECK_SCHEDULE_KEY, JSON.stringify(sched)); } catch {}
}

export function todayDayCode() {
  return DAY_KEYS[new Date().getDay()];
}
export function loadCheckLog() {
  try {
    const raw = localStorage.getItem(CHECK_LOG_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}
export function saveCheckLog(log) {
  try { localStorage.setItem(CHECK_LOG_KEY, JSON.stringify(log)); } catch {}
}

// Jadwal bulanan otomatis: { month:"2026-12", cycles:2, dates:[...], plan:{ "2026-12-08":["A1","A2"] } }
const CHECK_PLAN_KEY = "expt_check_plan";
export function loadCheckPlan() {
  try { const p = JSON.parse(localStorage.getItem(CHECK_PLAN_KEY)); return p && p.plan ? p : null; } catch { return null; }
}
export function saveCheckPlan(p) {
  try { if (p) localStorage.setItem(CHECK_PLAN_KEY, JSON.stringify(p)); else localStorage.removeItem(CHECK_PLAN_KEY); } catch {}
}
// Sebar semua sub-bagian ke hari masuk: urut rak fisik (A→D) supaya satu hari = rak yang berdekatan.
// cycles>1: putaran berikutnya digeser (N/cycles hari) supaya rak yang sama tidak dicek di hari berdekatan.
export function buildCheckPlan(dates, cycles, sectionsByG) {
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



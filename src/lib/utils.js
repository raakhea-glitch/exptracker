// ─── Utilitas umum ───────────────────────────────────────────────────────────

export const fmtRp = n => "Rp "+Number(n).toLocaleString("id-ID");
export const fmtD  = d => new Date(d).toLocaleDateString("id-ID",{day:"numeric",month:"short"});
export const todayStr = () => new Date().toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long"});

// Tanggal lokal (bukan UTC) supaya jam 00.00–07.00 WIB tidak terbaca sebagai kemarin
export const ymd = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
export function todayKey() {
  return ymd(new Date()); // YYYY-MM-DD
}

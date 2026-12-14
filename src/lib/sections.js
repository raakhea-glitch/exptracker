// ─── Gondola config ────────────────────────────────────────────────────────
export const GONDOLAS = {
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
export function loadSections() {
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
export function saveSections(s) {
  try { localStorage.setItem(SECTIONS_KEY, JSON.stringify(s)); } catch {}
}
// SECTIONS jadi variable mutable — di-refresh oleh SectionsProvider di App root
export let SECTIONS = loadSections();
export function setSections(s) { SECTIONS = s; }



// Fungsi (bukan konstanta) supaya selalu mengikuti SECTIONS terbaru saat sub-bagian ditambah/dihapus.
export const allSectionsFlat = () => Object.entries(SECTIONS).flatMap(([g,secs])=>secs.map(s=>({gondola:g, section:s})));


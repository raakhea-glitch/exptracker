// ─── SAP Stok On Display — lookup by barcode (konsep VLOOKUP) ─────────────────
// Modul data & logika SAP: tidak menyentuh React/DOM.

export const SAP_KEY = "expt_sap_stock"; // { updatedAt, fileName, count, rows:{ barcode:[nama, qty, article] } }
// Samakan format barcode: buang spasi/non-angka dan nol di depan (EAN-13 vs UPC-12)
export const normBarcode = v => String(v ?? "").replace(/\D/g,"").replace(/^0+/,"");

export function loadSap() {
  try { const raw = localStorage.getItem(SAP_KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
}
export function saveSap(data) {
  try { localStorage.setItem(SAP_KEY, JSON.stringify(data)); return true; } catch { return false; }
}
export function sapLookup(sap, barcode) {
  if (!sap || !barcode) return null;
  const key = normBarcode(barcode);
  if (!key) return null;
  const hit = sap.rows[key];
  return hit ? { name:hit[0], qty:hit[1], article:hit[2], price:hit[3]||0 } : null;
}

// Bagi qty SAP (total semua batch satu barcode) ke tiap batch:
// kalau turun → dikurangi dari exp TERLAMA dulu (batch lama terjual duluan); kalau naik → ditambah ke exp terbaru.
export function allocSap(itemsAsc, S) {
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
export function sapGroups(sap, rawItems) {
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
export function sapCompare(sap, rawItems) {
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
export function applyQty(i, v) {
  const cur = parseInt(i.qty) || 0;
  const justSoldOut = v===0 && i.markedDown && cur>0;
  const now = new Date().toISOString();
  const out = { ...i, qty:v, soldOutAt: justSoldOut ? now : (v>0 ? null : i.soldOutAt), updatedAt:now };
  if (justSoldOut) { out.archived = true; out.archivedAt = now; out.archiveReason = "habis"; }
  else if (v>0 && i.archived && i.archiveReason==="habis") { out.archived = false; out.archivedAt = null; out.archiveReason = null; } // restock → balik ke board
  return out;
}

// Baca file .xls / .xlsx / .csv — header dicari otomatis (tidak harus di baris 1)
export async function parseSapFile(file) {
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

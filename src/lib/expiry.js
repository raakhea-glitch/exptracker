// ─── Logika bisnis kedaluwarsa ────────────────────────────────────────────────
// Modul murni: tidak menyentuh React, DOM, atau localStorage.

export function getDays(expDate) {
  const t = new Date(); t.setHours(0,0,0,0);
  const e = new Date(expDate); e.setHours(0,0,0,0);
  return Math.ceil((e - t) / 86400000);
}

export function getMd(days, isImport) {
  if (days < 0) return { pct:0, tier:null };
  if (isImport) return days <= 30 ? { pct:70, tier:"md70", noRetur:true } : { pct:0, tier:null };
  if (days <= 30) return { pct:70, tier:"md70", noRetur:true };
  if (days <= 60) return { pct:50, tier:"md50", noRetur:false };
  if (days <= 90) return { pct:30, tier:"md30", noRetur:false };
  return { pct:0, tier:null };
}

export function getUrgency(days) {
  if (days < 0)   return { level:5, tag:"Expired",  color:"#64748B" };
  if (days <= 3)   return { level:4, tag:"Kritis",   color:"#FB7185" };
  if (days <= 7)   return { level:3, tag:"Tarik",    color:"#FB923C" };
  if (days <= 30)  return { level:2, tag:"Markdown", color:"#FBBF24" };
  if (days <= 90)  return { level:1, tag:"Pantau",   color:"#60A5FA" };
  return                { level:0, tag:"Aman",     color:"#34D399" };
}

export function enrich(item) {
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

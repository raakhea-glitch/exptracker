import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { getDays, getMd, getUrgency, enrich } from "./expiry.js";

// Kunci "hari ini" ke 15 Des 2026, 10:00 waktu lokal
const NOW = new Date(2026, 11, 15, 10, 0, 0);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});
afterEach(() => {
  vi.useRealTimers();
});

// Tanggal exp relatif terhadap NOW, format yang dipakai app: YYYY-MM-DD
const expIn = days => {
  const d = new Date(NOW);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
};

describe("getDays", () => {
  it("menghitung sisa hari dari hari ini", () => {
    expect(getDays(expIn(0))).toBe(0);
    expect(getDays(expIn(1))).toBe(1);
    expect(getDays(expIn(-1))).toBe(-1);
    expect(getDays(expIn(45))).toBe(45);
  });
});

describe("getMd", () => {
  it("tidak ada diskon di atas H-90", () => {
    expect(getMd(91, false)).toEqual({ pct:0, tier:null });
  });

  it("tangga diskon lokal 30/50/70", () => {
    expect(getMd(90, false)).toMatchObject({ pct:30, tier:"md30" });
    expect(getMd(61, false)).toMatchObject({ pct:30 });
    expect(getMd(60, false)).toMatchObject({ pct:50, tier:"md50" });
    expect(getMd(31, false)).toMatchObject({ pct:50 });
    expect(getMd(30, false)).toMatchObject({ pct:70, tier:"md70", noRetur:true });
    expect(getMd(0, false)).toMatchObject({ pct:70 });
  });

  it("barang impor hanya 70% mulai H-30", () => {
    expect(getMd(30, true)).toMatchObject({ pct:70, noRetur:true });
    expect(getMd(31, true)).toEqual({ pct:0, tier:null });
  });

  it("barang expired tidak didiskon", () => {
    expect(getMd(-1, false)).toEqual({ pct:0, tier:null });
  });
});

describe("getUrgency", () => {
  it("memetakan sisa hari ke level", () => {
    expect(getUrgency(-1).level).toBe(5);
    expect(getUrgency(0).level).toBe(4);
    expect(getUrgency(3).level).toBe(4);
    expect(getUrgency(7).level).toBe(3);
    expect(getUrgency(8).level).toBe(2);
    expect(getUrgency(30).level).toBe(2);
    expect(getUrgency(31).level).toBe(1);
    expect(getUrgency(90).level).toBe(1);
    expect(getUrgency(91).level).toBe(0);
  });
});

describe("enrich", () => {
  const base = { id: 1, name: "Indomie", expDate: expIn(45), price: "10000", qty: "2" };

  it("melengkapi field turunan", () => {
    const r = enrich(base);
    expect(r.days).toBe(45);
    expect(r.qty).toBe(2);
    expect(r.orig).toBe(10000);
    expect(r.md).toMatchObject({ pct:50 });
    expect(r.disc).toBe(5000);
    expect(r.phase).toBe("pending_md");
  });

  it("fase pull untuk H-7 ke bawah, expired untuk yang lewat", () => {
    expect(enrich({ ...base, expDate: expIn(5) }).phase).toBe("pull");
    expect(enrich({ ...base, expDate: expIn(-1) }).phase).toBe("expired");
  });

  it("markdown selesai & deteksi auto-upgrade", () => {
    expect(enrich({ ...base, markedDown: true, lastMdPct: 50 }).phase).toBe("done_md");
    const up = enrich({ ...base, markedDown: true, lastMdPct: 30 });
    expect(up.needsUpgrade).toBe(true);
    expect(up.phase).toBe("pending_md");
  });

  it("stok markdown habis", () => {
    expect(enrich({ ...base, qty: "0", markedDown: true, lastMdPct: 50 }).phase).toBe("sold_out");
  });
});

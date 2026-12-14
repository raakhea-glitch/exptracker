import { describe, it, expect } from "vitest";
import { normBarcode, sapLookup, allocSap, sapGroups, sapCompare, applyQty } from "./sap.js";

describe("normBarcode", () => {
  it("membuang non-angka dan nol di depan", () => {
    expect(normBarcode("0899-123 456")).toBe("899123456");
    expect(normBarcode("000123")).toBe("123");
    expect(normBarcode("abc")).toBe("");
    expect(normBarcode(null)).toBe("");
  });
});

describe("sapLookup", () => {
  const sap = { rows: { "899": ["Indomie", 5, "ART1", 3000] } };

  it("menemukan barang lewat barcode ternormalisasi", () => {
    expect(sapLookup(sap, "0899")).toEqual({ name:"Indomie", qty:5, article:"ART1", price:3000 });
  });
  it("mengembalikan null kalau tidak ada", () => {
    expect(sapLookup(sap, "123")).toBeNull();
    expect(sapLookup(null, "899")).toBeNull();
  });
});

describe("allocSap", () => {
  it("selisih turun dikurangi dari exp terlama dulu", () => {
    const items = [{ id:1, qty:3 }, { id:2, qty:2 }];
    expect(allocSap(items, 2)).toEqual([{ id:1, qty:0 }]);
  });
  it("selisih naik ditambahkan ke exp terbaru", () => {
    const items = [{ id:1, qty:3 }, { id:2, qty:2 }];
    expect(allocSap(items, 8)).toEqual([{ id:2, qty:5 }]);
  });
  it("qty sama → tidak ada perubahan", () => {
    expect(allocSap([{ id:1, qty:3 }], 3)).toEqual([]);
  });
  it("naik tidak menambah ke batch yang sudah diarsip", () => {
    const items = [{ id:1, qty:1, archived:false }, { id:2, qty:1, archived:true }];
    expect(allocSap(items, 4)).toEqual([{ id:1, qty:3 }]);
  });
});

describe("sapGroups / sapCompare", () => {
  const sap = { rows: { "111": ["Barang A", 5, "A1", 1000], "222": ["Barang B", 2, "B1", 0] } };
  const rawItems = [
    { id:1, barcode:"0111", qty:2, expDate:"2026-12-20", price:1000, name:"Barang A" },
    { id:2, barcode:"111",  qty:1, expDate:"2026-12-10", price:900,  name:"Barang A" },
    { id:3, barcode:"333",  qty:4, expDate:"2026-12-15", price:0,    name:"Tanpa SAP" },
    { id:4, barcode:"222",  qty:2, expDate:"2026-12-15", price:0,    name:"Barang B", pulled:true },
  ];

  it("mengelompokkan per barcode dan mengurutkan exp terlama", () => {
    const { groups } = sapGroups(sap, rawItems);
    expect(groups).toHaveLength(1);
    expect(groups[0].key).toBe("111");
    expect(groups[0].items.map(i=>i.id)).toEqual([2,1]);
    expect(groups[0].app).toBe(3);
    expect(groups[0].sap).toBe(5);
    expect(groups[0].alloc).toEqual([{ id:1, qty:4 }]);
  });

  it("melaporkan barang tanpa SAP, selisih harga, dan melewati yang pulled", () => {
    const r = sapCompare(sap, rawItems);
    expect(r.missing.map(i=>i.id)).toEqual([3]);
    expect(r.priceDiff).toHaveLength(1);
    expect(r.priceDiff[0].cur).toBe(900);
    expect(r.diff.map(g=>g.key)).toEqual(["111"]);
  });

  it("mendeteksi nama yang berbeda dengan SAP", () => {
    const r = sapCompare(sap, [{ id:9, barcode:"222", qty:2, expDate:"2026-12-15", price:0, name:"Nama Salah" }]);
    expect(r.nameDiff).toHaveLength(1);
    expect(r.nameDiff[0].sap).toBe("Barang B");
  });
});

describe("applyQty", () => {
  it("markdown habis → diarsipkan", () => {
    const out = applyQty({ qty:2, markedDown:true }, 0);
    expect(out.qty).toBe(0);
    expect(out.archived).toBe(true);
    expect(out.archiveReason).toBe("habis");
    expect(out.soldOutAt).toBeTruthy();
  });

  it("restock barang arsip-habis → kembali ke board", () => {
    const out = applyQty({ qty:0, markedDown:true, archived:true, archiveReason:"habis" }, 3);
    expect(out.archived).toBe(false);
    expect(out.soldOutAt).toBeNull();
  });

  it("ubah qty biasa tidak mengarsipkan", () => {
    const out = applyQty({ qty:2 }, 5);
    expect(out.qty).toBe(5);
    expect(out.archived).toBeUndefined();
  });
});

// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import React from "react";
import { render, screen, fireEvent, act, cleanup } from "@testing-library/react";
import App from "./App.jsx";

const pad = n => String(n).padStart(2, "0");
const dateIn = n => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
};
const now = new Date().toISOString();
const SAMPLE = [
  { id:1, barcode:"899123", name:"Indomie Goreng", expDate:dateIn(5),  price:"3500",  qty:"4", gondola:"A", section:"A1", markedDown:false, isImport:false, addedAt:now },
  { id:2, barcode:"899456", name:"Ultra Milk",     expDate:dateIn(45), price:"8000",  qty:"2", gondola:"B", section:"B2", markedDown:false, isImport:false, addedAt:now },
  { id:3, barcode:"899789", name:"Oreo",           expDate:dateIn(20), price:"10000", qty:"1", gondola:"C", section:"C3", markedDown:true, lastMdPct:70, isImport:false, addedAt:now },
];

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("expt_v8", JSON.stringify(SAMPLE));
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
});

const boot = () => {
  render(<App />);
  act(() => { vi.advanceTimersByTime(2000); }); // lewati splash screen
};
const tab = name => fireEvent.click(screen.getByRole("button", { name }));
const openMenu = () => fireEvent.click(screen.getByLabelText("Menu lainnya"));

describe("App smoke test", () => {
  it("merender Hari Ini dan kartu barang", () => {
    boot();
    expect(screen.getByRole("button", { name: "Hari Ini" })).toBeTruthy();
    expect(screen.getByText("Indomie Goreng")).toBeTruthy();
  });

  it("membuka detail kartu di tab Semua", () => {
    boot();
    tab("Semua");
    const cards = screen.getAllByLabelText("Buka detail barang");
    expect(cards.length).toBe(3);
    fireEvent.click(cards[0]);
    expect(screen.getByRole("button", { name: /Edit/ })).toBeTruthy();
  });

  it("membuka tab Laporan dan Catat", () => {
    boot();
    tab("Laporan");
    expect(screen.getByText("Laporan bulanan")).toBeTruthy();
    tab("Catat");
    expect(screen.getByText("Progress pencatatan")).toBeTruthy();
    expect(screen.getByText("Indomie Goreng")).toBeTruthy();
  });

  it("membuka semua menu ⋮ termasuk modal Telegram dan SAP", () => {
    boot();
    for (const item of ["Gondola", "Analitik", "Jadwal Cek", "Arsip"]) {
      openMenu();
      fireEvent.click(screen.getByRole("button", { name: item }));
    }
    openMenu();
    fireEvent.click(screen.getByRole("button", { name: "Notifikasi Telegram" }));
    fireEvent.click(screen.getByLabelText("Tutup"));
    openMenu();
    fireEvent.click(screen.getByRole("button", { name: "Import Stok SAP" }));
    fireEvent.click(screen.getByLabelText("Tutup"));
  });

  it("membuka form Tambah lalu Batal", () => {
    boot();
    fireEvent.click(screen.getByRole("button", { name: "Tambah" }));
    expect(screen.getByPlaceholderText("Nama produk")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Batal" }));
  });

  it("membuka lembar Filter di tab Semua", () => {
    boot();
    tab("Semua");
    fireEvent.click(screen.getByRole("button", { name: /^Filter/ }));
    expect(screen.getByText("TIPE BARANG")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Selesai" }));
  });
});

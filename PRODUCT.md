# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Staff toko atau pemilik supermarket yang mengecek barang mendekati kedaluwarsa langsung dari lorong gondola. Mereka memakai ponsel dengan satu tangan, sambil berdiri, sering di bawah lampu toko yang terang, dan perlu memutuskan tindakan dalam hitungan detik. **Inferred from the existing app and request:** pengguna utama adalah orang yang sama dengan pemilik repo; belum ada bukti tentang ukuran tim atau peran staf lain.

## Product Purpose

ExpTracker membantu mencegah barang kedaluwarsa terlanjur dijual. App menghitung sisa hari, menentukan ambang markdown, dan mengarahkan tiap barang ke tindakan yang tepat: update harga rak, tarik dari rak, retur ke supplier, atau catat sebagai selesai. Sukses berarti tidak ada barang lewat tanggal yang lolos ke pelanggan, dan keputusan markdown/tarik terjadi lebih awal.

## Positioning

Bukan sistem inventori umum. Fokusnya adalah **alur kedaluwarsa per batch**: satu tanggal, satu keputusan, satu tindakan. App menyatukan timeline markdown, antrean tarik/retur, perbandingan stok SAP, dan jadwal cek per sub-bagian gondola dalam satu alat ponsel.

## Operating Context

- Dipakai di lorong supermarket dengan gondola A–D dan sub-bagian bernomor (A1, B2, dan seterusnya).
- Barang ditambahkan lewat scan barcode atau input manual; tiap batch punya tanggal kedaluwarsa, harga, dan qty.
- Alur kerja: cek barang → markdown 30/50/70% sesuai sisa hari → tarik dari rak → retur ke supplier → lapor.
- Ada impor stok SAP (nama, harga, qty) untuk membandingkan stok sistem dengan barang fisik.
- Ada jadwal cek gondola harian dan ringkasan Telegram untuk rekap.
- “Catat” adalah daftar kerja berbasis form kertas: menandai barang yang sudah dicatat.

## Capabilities and Constraints

- Tambah/edit barang, scan barcode, expiry date, harga, qty, gondola, sub-bagian, status impor/lokal.
- Markdown otomatis: 30% pada H-90, 50% pada H-60, 70% pada H-30; update harga rak dan qty.
- Aksi tarik, retur, batal retur, arsip, dan riwayat.
- Laporan, analitik ringkas, peta/denah gondola, jadwal cek, impor SAP, notifikasi Telegram.
- Data disimpan lokal di browser (`localStorage`); tidak ada akun atau backend.
- Berbahasa Indonesia informal; istilah toko dipertahankan.
- **Belum dikonfirmasi:** apakah ada beberapa pengguna/perangkat yang perlu berbagi data, dan apakah ada batas jumlah SKU.

## Brand Commitments

- Nama produk: **ExpTracker**.
- Bahasa: Indonesia, lugas, dipakai di lapangan.
- Referensi craft dari pengguna: Fokus (paper/ink, tipografi ekspresif, sederhana, anti-template). Ini referensi tingkat craft, bukan izin menyalin motif.
- Arah visual yang dipilih pengguna: **label rak supermarket** — bukan dashboard gelap neon, bukan motif kasino/judol.
- Nada urgensi harus tegas tetapi tidak mempermalukan atau membuat panik.

## Evidence on Hand

- Kode incumbent: `src/App.jsx` (React 18 + Vite), `public/` (icon, manifest, service worker).
- Data uji tidak tersedia; screenshot audit memakai data sintetis (Indomie, Ultra Milk, Oreo, Mie Sedaap, beras, yogurt, roti).
- Tidak ada logo, foto toko, atau materi merek nyata di repo. Icon saat ini adalah ilustrasi tas belanja generik.

## Product Principles

1. **Satu barang, satu keputusan.** Jangan tampilkan dua ringkasan yang bersaing; setiap barang harus punya satu sinyal dan satu aksi utama.
2. **Bisa dipakai sambil berdiri.** Target sentuh besar, teks tanggal mudah dipindai, aksi utama dalam jangkauan jempol.
3. **Urgensi tanpa teriakan.** Merah hanya untuk tindakan hari ini; warna lain tidak boleh menyaingi prioritas.
4. **Data lapangan mengalahkan data sistem.** Stok fisik, tanggal batch, dan keputusan rak adalah sumber kebenaran.
5. **Selamat untuk dipakai berulang.** Alur cepat, tidak menghukum, dan tidak menambah kerja administratif yang tidak perlu.

## Accessibility & Inclusion

- Target sentuh minimal 44px untuk aksi utama.
- Kontras teks minimal 4.5:1; jangan mengandalkan warna saja untuk status.
- Dukungan keyboard dan focus ring yang jelas untuk penggunaan desktop.
- Angka tanggal dan qty memakai angka tabular agar mudah dibandingkan.

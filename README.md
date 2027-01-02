# Teesprint Web

Situs resmi Teesprint di [https://teesprint.id](https://teesprint.id). Brand dari PT Printwear Labs Indonesia. Workshop di Cikampek, Karawang.

## Menjalankan lokal

```bash
npm run build
npm run check
npx --yes serve dist -l 4173
```

Vercel membangun situs dengan `npm run build` dan menayangkan folder `dist`.

## Cara menambah artikel

1. Buat file Markdown baru di `content/artikel/`.
2. Isi bagian atas file seperti ini:

```md
---
title: Judul artikel
slug: judul-artikel
description: Ringkasan singkat untuk Google dan kartu artikel.
date: 2027-01-02
---

Tulis isi artikel di sini. Pakai `##` untuk subjudul.
```

3. Jalankan `npm run build`. Halaman `/artikel/judul-artikel`, daftar artikel, sitemap, dan schema artikel dibuat otomatis.

## Cara menambah foto galeri

1. Simpan foto ke folder `src/gallery/`. Format yang didukung: `.webp`, `.jpg`, `.jpeg`, `.png`.
2. Nama file sebaiknya huruf kecil dan pakai tanda hubung, contoh `kaos-komunitas-biru.webp`.
3. Opsional: tambahkan keterangan di `src/gallery/captions.json`:

```json
"kaos-komunitas-biru.webp": {
  "alt": "Kaos komunitas biru hasil sablon Teesprint",
  "caption": "Kaos komunitas biru"
}
```

4. Jalankan `npm run build`. Foto baru langsung muncul di beranda dan halaman `/portofolio`. Kalau keterangan belum diisi, situs memakai nama file sebagai teks cadangan.

Usahakan foto sudah dikompres. File WebP di bawah 200 KB lebih aman untuk HP.

## Cara memperbarui ulasan Google

Ganti file `src/data/ulasan-google.json`. Rating, jumlah ulasan, URL tempat, dan daftar ulasan dibaca dari file itu. Jangan mengubah teks ulasan. Setelah itu jalankan `npm run build`.

## Cara mengubah harga

Semua harga publik dan kalkulator membaca satu file: `src/data/pricelist.json`.

1. Ubah angka di file itu sesuai pricelist resmi terbaru.
2. Jangan menaruh harga deal internal di file ini.
3. Jalankan `npm run build` dan `npm run check`.

Teks harga di halaman layanan memakai `publicHighlights` di file yang sama.

## Cek situs hidup

- Beranda: `https://teesprint.id/`
- Status sederhana: `https://teesprint.id/health` atau `https://teesprint.id/api/health`
- Sitemap: `https://teesprint.id/sitemap.xml`
- Robots: `https://teesprint.id/robots.txt`

## Catatan formulir B2B

Formulir penawaran tetap membuka WhatsApp 0815-8677-5147. Data tidak ditulis ke database lead karena proyek situs ini belum punya kredensial aman untuk Firestore.

# KeepCam — Catatan Proyek

> Marketplace rental kamera multi-vendor di Yogyakarta.
> Live: https://keepcam.vercel.app · Repo: MuhammadUlilazmiAjiSetya/keepcam (Public)
> Pemilik: Muhammad Ulilazmi Aji Setya

File ini adalah otak tertulis proyek. Baca dulu sebelum mengubah apa pun,
supaya keputusan lama tidak dibongkar dan yang masih contoh tidak diklaim beneran.

## Gambaran produk

KeepCam mempertemukan pelanggan yang mau sewa kamera/lensa/aksesori dengan
vendor rental di Yogyakarta. Pelanggan mencari, membandingkan, chat vendor,
booking, dan membayar DP 50%. Vendor mengelola toko, produk, stok, dan
booking masuk dari dasbor bisnisnya.

Alur utama:

```
Cari kamera → lihat rating & ulasan → chat vendor → booking → bayar DP
→ vendor dapat notifikasi → konfirmasi DP → kamera diambil (stok -1)
→ kamera kembali (stok +1) → pelanggan beri ulasan
```

## Aturan tetap (jangan dilanggar)

1. **Belum daftar/login tidak bisa booking.** Tamu boleh Beranda, cari,
   bandingkan, dan Detail. Booking/DP/Booking Saya diarahkan Daftar/Login,
   lalu kembali ke form kamera yang dipilih.
2. **Vendor dan pelanggan beda jauh.** Vendor masuk ke Pusat Bisnis Vendor
   (Dasbor Bisnis, Booking Masuk, Produk Saya, Pertumbuhan, Chat Pelanggan),
   menu pelanggan disembunyikan, vendor tidak bisa booking.
3. **POV pelanggan sudah dinyatakan oke** oleh pemilik (2026-12-16).
   Jangan redesain tanpa diminta atau ada bug spesifik.
4. **Pembayaran masih contoh prototipe.** QRIS, virtual account, dan nomor
   e-wallet belum terhubung payment gateway. Jangan pernah mengklaim uang
   benar-benar berpindah.
5. **Stok otomatis.** Vendor menekan "Kamera Sudah Diambil" stok berkurang 1,
   "Kamera Sudah Kembali" stok bertambah 1. Stok 0 = Habis, booking ditolak.
   Pelanggan selalu bisa melihat stok unit.
6. **Dasbor vendor ringkas.** Form Tambah Produk dan daftar Produk Saya
   tidak boleh ditaruh di dasbor; Produk Saya halaman sendiri.
7. **Bar paling atas tidak ada.** Yang paling atas langsung menu utama.
   Promosikan Iklan Anda hanya satu, di dalam menu akun vendor.
8. **Bahasa Indonesia santai**, hasil dulu baru penjelasan. Koreksi pemilik
   dari screenshot adalah spesifikasi; ubah hanya detail yang disebut.

## Teknologi

- HTML/CSS/JavaScript mandiri, tanpa framework. Push ke `main` auto-deploy
  ke Vercel.
- PWA: bisa dipasang di layar utama HP, menu Download App hilang setelah
  terpasang.
- Firebase project `keepcam-e25a4` (paket Spark gratis $0):
  - Authentication: Email/Password + Google.
  - Cloud Firestore region asia-southeast2 (Jakarta), production mode.
  - Koleksi: `users`, `produk`, `bookings`, `chats` (+ subkoleksi `pesan`),
    `ulasan`, `stok`.
  - Foto produk dikecilkan di browser (maks 640px) dan disimpan sebagai
    data URL di dokumen produk. Firebase Storage tidak dipakai karena
    butuh paket berbayar.
- Leaflet + OpenStreetMap untuk peta titik rental dan Lokasi Saya.
- Vanta.js NET oranye halus di hero beranda.

File utama:

| File | Isi |
|---|---|
| `index.html` | Struktur semua halaman |
| `styles.css` | Semua tampilan |
| `app.js` | Logika utama: katalog, booking, pembayaran, dasbor vendor |
| `firebase-sync.js` | Login online + sinkron akun/produk/stok/booking |
| `chat.js` | Chat pelanggan-vendor real-time |
| `fitur.js` | Notifikasi booking + ulasan & rating |
| `sw.js` | Service worker PWA (network-first) |

## Status fitur (2026-12-16)

Sudah jalan dan live:

- Akun online antarperangkat, peran Pelanggan/Vendor, nama toko khusus vendor,
  logout lewat menu avatar, lupa password kirim email reset beneran.
- Katalog, pencarian, bandingkan maks 3 kamera, Promo Ngebut,
  Lensa & Aksesori, Rental Sekitar Kampus berlogo asli, peta titik rental.
- Booking dengan tanggal otomatis, voucher MULAISEWA Rp35.000, pembayaran
  DP tiga langkah (Rincian Booking → Pilih Metode → detail), QRIS bisa
  diunduh, hitung mundur 15 menit.
- Dasbor bisnis vendor: statistik ringkas, booking masuk
  (Konfirmasi DP/Tolak/Diambil/Kembali), Produk Saya halaman sendiri
  dengan kartu foto, tambah produk + upload foto, atur stok −/+.
- Chat pelanggan-vendor real-time, notifikasi booking, ulasan & rating
  setelah sewa selesai.
- SEO dasar: meta description, Open Graph, `robots.txt`, `sitemap.xml`.

Masih contoh / belum beneran:

- Pembayaran DP (belum payment gateway, belum escrow).
- Kamera bawaan dan vendor contoh di katalog.
- Paket promosi vendor (Promo Ngebut/Vendor Andalan) baru mengubah status
  paket, belum ada pembayaran dan efek promosi beneran.
- Login Facebook/Apple belum terhubung.

## Keputusan yang belum diambil

- Skema escrow/rekening bersama dan biaya admin: usulan awal 5% dari total
  sewa dibebankan transparan ke penyewa, belum diputuskan pemilik.
- Publish: layak beta/prototipe publik dan portofolio, belum layak
  transaksi uang beneran. Pemilik memilih lanjut fitur dulu (2026-12-16).
- Domain sendiri dan Google Search Console belum dilakukan; pencarian
  "KeepCam" masih didominasi produk dashcam perusahaan lain.

## Cara kerja di proyek ini

1. Satu fitur sekali jalan, lalu tes di situs live sebelum mengklaim selesai.
2. Setiap push naikkan versi aset (`app.js?v=...`, `styles.css?v=...`) dan
   cache service worker (`keepcam-vNN`) supaya HP tidak membuka versi lama.
3. Aturan keamanan Firestore hanya bisa diubah pemilik lewat Firebase
   Console; kalau fitur butuh koleksi baru, berikan kode Rules utuh
   pengganti seluruh isi, bukan sisipan per baris.
4. Jangan meminta kata sandi/kode verifikasi lewat chat. Konfigurasi web
   Firebase boleh ada di kode karena memang untuk dipasang di website;
   keamanannya dijaga Rules, bukan kerahasiaan config.
5. Akun Vendor Demo: vendor@keepcam.id (toko Toko Kamera Jogja), dibuat
   online saat pertama dipakai, untuk simulasi POV vendor.

# KeepCam

Marketplace rental kamera multi-vendor di Yogyakarta — cari kamera, bandingkan,
chat vendor, booking, dan bayar DP dalam satu tempat. Vendor mengelola toko,
produk, stok, dan booking masuk dari dasbor bisnisnya sendiri.

**Live:** https://keepcam.vercel.app
**Status:** beta/prototipe publik untuk portofolio dan pengujian, belum untuk
transaksi uang beneran.

## Alur utama

```text
Cari kamera → lihat rating & ulasan → chat vendor → booking → bayar DP
→ vendor dapat notifikasi → konfirmasi DP → kamera diambil (stok -1)
→ kamera kembali (stok +1) → pelanggan beri ulasan
```

## Fitur

### Pelanggan

- Katalog kamera, lensa, dan aksesori dari banyak vendor, dengan pencarian,
  filter wilayah, dan bandingkan hingga 3 unit.
- Promo Ngebut, Rental Sekitar Kampus, dan peta titik rental
  (Leaflet + OpenStreetMap) lengkap dengan Lokasi Saya.
- Detail kamera berisi foto, harga, stok unit yang terlihat, alamat vendor,
  rating, dan ulasan pelanggan.
- Chat langsung dengan vendor secara real-time.
- Booking dengan tanggal otomatis, voucher, dan pembayaran DP 50% tiga langkah
  (Rincian Booking → Pilih Metode → detail pembayaran, QRIS bisa diunduh).
- Booking Saya, notifikasi status booking, dan ulasan bintang setelah sewa selesai.
- Tamu boleh melihat Beranda, mencari, membandingkan, dan membuka Detail,
  tetapi **belum daftar/login tidak bisa booking**.

### Vendor

- Pusat Bisnis Vendor yang terpisah jauh dari tampilan pelanggan:
  Dasbor Bisnis, Booking Masuk, Produk Saya, Pertumbuhan, dan Chat Pelanggan.
- Statistik ringkas, konfirmasi/tolak DP, tandai kamera diambil dan kembali.
- Tambah produk dengan upload foto, atur harga dan stok unit.
- Stok berkurang otomatis saat kamera diambil dan bertambah saat kembali;
  stok 0 tampil sebagai Habis dan tidak bisa di-booking.
- Notifikasi booking masuk dan chat pelanggan.

## Teknologi

- HTML, CSS, dan JavaScript mandiri tanpa framework.
- Firebase Authentication (email/password dan Google) dan Cloud Firestore
  region Jakarta untuk akun, produk, stok, booking, chat, dan ulasan yang
  terhubung antarperangkat.
- Leaflet + OpenStreetMap untuk peta, Vanta.js untuk efek hero beranda.
- PWA: bisa dipasang sebagai pintasan di layar utama HP.
- Deploy otomatis ke Vercel setiap push ke branch `main`.

Catatan proyek, aturan tetap, dan status fitur lengkap ada di
[`PROJECT.md`](PROJECT.md).

## Menjalankan lokal

```bash
python -m http.server 8000
```

Lalu buka http://localhost:8000. Fitur online memakai konfigurasi Firebase
yang sudah terpasang di repo; keamanan datanya dijaga Firestore Rules.

## Batasan prototipe

- Pembayaran DP masih contoh: QRIS, virtual account, dan nomor e-wallet belum
  terhubung payment gateway, jadi belum ada uang yang benar-benar berpindah.
- Sebagian kamera dan vendor di katalog adalah data contoh.
- Paket promosi vendor belum mempunyai pembayaran dan efek promosi beneran.
- Login Facebook dan Apple belum terhubung.
- Verifikasi identitas, pelunasan, serah terima, dan pengembalian dilakukan
  offline di toko vendor.

## Pemilik

Muhammad Ulilazmi Aji Setya — proyek mahasiswa Sistem Informasi,
Universitas Alma Ata Yogyakarta.

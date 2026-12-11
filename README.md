# KeepCam.com

Website rental kamera multi-vendor di Yogyakarta (DIY) — prototipe proyek mahasiswa.

KeepCam.com membantu pelanggan menemukan vendor kamera terdekat, membandingkan harga dan spesifikasi, lalu booking dalam satu tempat. Vendor dapat mempromosikan kameranya melalui katalog dan dasbor vendor.

## Fitur

- Beranda dengan pencarian dan filter kamera
- Katalog multi-vendor, bandingkan hingga 3 unit
- Detail kamera dengan lokasi vendor
- Daftar/Login pelanggan dan vendor
- **Belum daftar/login tidak bisa booking** — tamu boleh melihat Beranda, mencari, membandingkan, dan membuka Detail, tetapi klik Booking, Pakai Voucher, atau Booking Saya diarahkan dulu ke Daftar/Login, lalu setelah login kembali ke form booking kamera yang dipilih
- Booking dengan DP manual 50% dan voucher `MULAISEWA` (potongan Rp35.000)
- Booking Saya untuk melihat riwayat dan status booking
- Dasbor vendor: ringkasan toko, booking masuk, konfirmasi DP, tambah/ubah/hapus kamera
- Halaman Promo dan Tentang Kami

## Data contoh

| Kamera | Harga per hari |
| --- | ---: |
| Canon EOS R50 | Rp99.000 |
| Sony A6400 | Rp120.000 |
| Fujifilm X-T30 II | Rp110.000 |
| Canon EOS M50 | Rp85.000 |

Wilayah tahap pertama: Kota Yogyakarta, Sleman, Bantul, Kulon Progo, dan Gunungkidul.

## Cara menjalankan

Buka `index.html` di browser, atau jalankan server lokal:

```bash
python -m http.server 8000
```

Lalu buka http://localhost:8000

## Catatan prototipe

- Ini prototipe proyek mahasiswa, bukan situs rental komersial yang sudah live.
- Data akun, booking, dan kamera vendor tersimpan di `localStorage` browser.
- Pembayaran DP bersifat simulasi transfer manual yang diverifikasi vendor.
- Tidak ada upload KTP/KTM/paspor. Verifikasi identitas, pelunasan, serah terima, dan pengembalian dilakukan offline di toko vendor.

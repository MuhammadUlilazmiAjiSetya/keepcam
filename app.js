// KeepCam.com — prototipe rental kamera multi-vendor Yogyakarta
// Aturan utama: sebelum daftar akun atau belum login, tidak bisa melakukan booking.

const KAMERA_BAWAAN = [
  { id: "r50", jarak: "2,1 km", gambar: "https://pisces.bbystatic.com/image2/BestBuy_US/images/products/6535/6535114ld.jpg", nama: "Canon EOS R50", harga: 99000, vendor: "Toko Kamera Jogja", wilayah: "Sleman", alamat: "Jl. Kaliurang, Sleman", spek: "Mirrorless APS-C 24.2MP, video 4K", tersedia: true },
  { id: "a6400", jarak: "1,4 km", gambar: "https://threestonefarm.com/wp-content/uploads/Sony_a6400.jpg", nama: "Sony A6400", harga: 120000, vendor: "Jogja Camera Rental", wilayah: "Kota Yogyakarta", alamat: "Jl. Malioboro, Kota Yogyakarta", spek: "Mirrorless APS-C 24.2MP, autofocus cepat", tersedia: true },
  { id: "xt30", jarak: "2,1 km", gambar: "https://i5.walmartimages.com/seo/Fujifilm-X-Series-X-T30-II-Digital-camera-mirrorless-26-1-MP-APS-C-4K-30-fps-3x-optical-zoom-Fujinon-XF-18-55mm-R-LM-OIS-lens-Wi-Fi-Bluetooth-silver_b6c2f159-7ba4-41d7-ae22-53559ea46d98.441a1b5282d48c2afceec7eaa3091950.jpeg", nama: "Fujifilm X-T30 II", harga: 110000, vendor: "Toko Kamera Jogja", wilayah: "Sleman", alamat: "Jl. Kaliurang, Sleman", spek: "Mirrorless APS-C 26.1MP, film simulation", tersedia: true },
  { id: "m50", jarak: "5,6 km", gambar: "https://www.minhle.de/wp-content/uploads/2018/08/Canon-EOS-M50-1024x683.jpg", nama: "Canon EOS M50", harga: 85000, vendor: "Sewa Kamera Bantul", wilayah: "Bantul", alamat: "Jl. Parangtritis, Bantul", spek: "Mirrorless APS-C 24.1MP, layar sentuh", tersedia: true },
];

const $ = (s) => document.querySelector(s);
const rupiah = (n) => "Rp" + n.toLocaleString("id-ID");
const baca = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const simpan = (k, v) => localStorage.setItem(k, JSON.stringify(v));

let pengguna = baca("keepcam_pengguna", []);      // {nama,email,sandi,peran,toko}
let sesi = baca("keepcam_sesi", null);            // email pengguna yang login
let bookings = baca("keepcam_bookings", []);      // booking terikat akun
let kameraVendor = baca("keepcam_kamera_vendor", []);
let banding = new Set();
let pendingBookingId = null; // kamera yang mau di-booking sebelum login
let modeAuth = "masuk";

const akun = () => pengguna.find((u) => u.email === sesi) || null;
const semuaKamera = () => [...KAMERA_BAWAAN, ...kameraVendor];

function toast(pesan) {
  const t = $("#toast");
  t.textContent = pesan;
  t.hidden = false;
  setTimeout(() => (t.hidden = true), 3000);
}

function tampilHalaman(nama) {
  document.querySelectorAll(".page").forEach((p) => (p.hidden = true));
  $("#page-" + nama).hidden = false;
  window.scrollTo(0, 0);
}

// ---------- Auth ----------
function renderAuthArea() {
  const u = akun();
  $("#nav-dasbor").hidden = !(u && u.peran === "vendor");
  $("#auth-area").innerHTML = u
    ? `<span class="badge">${u.nama} (${u.peran})</span> <button class="btn btn-outline" id="btn-keluar">Keluar</button>`
    : `<button class="btn btn-outline" id="btn-masuk">Masuk</button> <button class="btn" id="btn-daftar">Daftar</button>`;
  const keluar = $("#btn-keluar");
  if (keluar) keluar.onclick = () => { sesi = null; simpan("keepcam_sesi", null); renderAuthArea(); tampilHalaman("beranda"); toast("Sampai jumpa!"); };
  const masuk = $("#btn-masuk"); if (masuk) masuk.onclick = () => bukaAuth("masuk");
  const daftar = $("#btn-daftar"); if (daftar) daftar.onclick = () => bukaAuth("daftar");
}

function bukaAuth(mode, pesan = "") {
  modeAuth = mode;
  $("#auth-judul").textContent = mode === "daftar" ? "Daftar Akun" : "Masuk";
  $("#auth-submit").textContent = mode === "daftar" ? "Daftar" : "Masuk";
  $("#auth-pesan").textContent = pesan;
  $("#auth-error").textContent = "";
  $("#field-nama").hidden = mode !== "daftar";
  $("#field-peran").hidden = mode !== "daftar";
  $("#field-toko").hidden = mode !== "daftar" || $("#auth-peran").value !== "vendor";
  $("#auth-switch").innerHTML = mode === "daftar"
    ? `Sudah punya akun? <a href="#" id="ke-masuk">Masuk</a>`
    : `Belum punya akun? <a href="#" id="ke-daftar">Daftar</a>`;
  $("#modal-auth").hidden = false;
  const keMasuk = $("#ke-masuk"); if (keMasuk) keMasuk.onclick = (e) => { e.preventDefault(); bukaAuth("masuk", pesan); };
  const keDaftar = $("#ke-daftar"); if (keDaftar) keDaftar.onclick = (e) => { e.preventDefault(); bukaAuth("daftar", pesan); };
}

$("#auth-peran").onchange = () => {
  $("#field-toko").hidden = modeAuth !== "daftar" || $("#auth-peran").value !== "vendor";
};
$("#auth-close").onclick = () => ($("#modal-auth").hidden = true);

$("#form-auth").onsubmit = (e) => {
  e.preventDefault();
  const email = $("#auth-email").value.trim().toLowerCase();
  const sandi = $("#auth-sandi").value;
  if (modeAuth === "daftar") {
    if (pengguna.some((u) => u.email === email)) { $("#auth-error").textContent = "Email sudah terdaftar, silakan masuk."; return; }
    const peran = $("#auth-peran").value;
    pengguna.push({
      nama: $("#auth-nama").value.trim() || email,
      email, sandi, peran,
      toko: peran === "vendor" ? ($("#auth-toko").value.trim() || "Toko Saya") : "",
    });
    simpan("keepcam_pengguna", pengguna);
  } else {
    const u = pengguna.find((x) => x.email === email && x.sandi === sandi);
    if (!u) { $("#auth-error").textContent = "Email atau kata sandi salah."; return; }
  }
  sesi = email;
  simpan("keepcam_sesi", sesi);
  $("#modal-auth").hidden = true;
  renderAuthArea();
  toast("Selamat datang di KeepCam.com!");
  // Setelah login, kembali ke form booking kamera yang dipilih.
  if (pendingBookingId) { const id = pendingBookingId; pendingBookingId = null; bukaBooking(id); }
  else if (akun().peran === "vendor") bukaDasbor();
};

// ---------- Gerbang login sebelum booking ----------
function wajibLogin(aksi) {
  if (akun()) { aksi(); return; }
  bukaAuth("daftar", "Daftar atau masuk dulu untuk booking. Tamu boleh melihat-lihat, tetapi booking hanya untuk pengguna yang sudah login.");
}

function mintaBooking(id) {
  if (!akun()) { pendingBookingId = id; wajibLogin(() => {}); return; }
  bukaBooking(id);
}

// ---------- Katalog ----------
function renderKatalog() {
  const q = $("#search").value.toLowerCase();
  const wilayah = $("#filter-wilayah").value;
  const urut = $("#filter-urut").value;
  let daftar = semuaKamera().filter((k) =>
    k.nama.toLowerCase().includes(q) && (!wilayah || k.wilayah === wilayah));
  if (urut === "murah") daftar.sort((a, b) => a.harga - b.harga);
  if (urut === "mahal") daftar.sort((a, b) => b.harga - a.harga);

  $("#katalog").innerHTML = daftar.map((k) => `
    <article class="card kamera">
      <div class="foto">${k.gambar ? `<img src="${k.gambar}" alt="${k.nama}" loading="lazy">` : "📷"}</div>
      <div class="isi">
        <h3>${k.nama}</h3>
        <p class="vendor">🏪 ${k.vendor}</p>
        <p class="jarak">📍 ${k.wilayah}${k.jarak ? " · " + k.jarak + " dari kamu" : ""}</p>
        <p class="harga">${rupiah(k.harga)}<span>/hari</span></p>
        <p style="margin:0">${k.tersedia ? '<span class="badge">● Tersedia</span>' : '<span class="badge umum">Tidak tersedia</span>'}</p>
        <label class="banding-label"><input type="checkbox" data-banding="${k.id}" ${banding.has(k.id) ? "checked" : ""}> Bandingkan</label>
        <div class="btn-row">
          <button class="btn btn-outline" data-detail="${k.id}">Detail</button>
          <button class="btn" data-booking="${k.id}">Booking</button>
        </div>
      </div>
    </article>`).join("") || "<p>Tidak ada kamera yang cocok.</p>";

  document.querySelectorAll("[data-detail]").forEach((b) => (b.onclick = () => bukaDetail(b.dataset.detail)));
  document.querySelectorAll("[data-booking]").forEach((b) => (b.onclick = () => mintaBooking(b.dataset.booking)));
  document.querySelectorAll("[data-banding]").forEach((c) => (c.onchange = () => {
    if (c.checked && banding.size >= 3) { c.checked = false; toast("Maksimal bandingkan 3 kamera."); return; }
    c.checked ? banding.add(c.dataset.banding) : banding.delete(c.dataset.banding);
    renderBanding();
  }));
  renderBanding();
}

function renderBanding() {
  const dipilih = semuaKamera().filter((k) => banding.has(k.id));
  if (dipilih.length < 2) { $("#bandingkan").innerHTML = ""; return; }
  const termurah = Math.min(...dipilih.map((k) => k.harga));
  $("#bandingkan").innerHTML = `
    <h2>Bandingkan kamera</h2>
    <p class="muted">${dipilih.length} kamera berdampingan, yang paling murah ditandai.</p>
    <div class="grid banding-grid" style="grid-template-columns:repeat(${dipilih.length},1fr)">
      ${dipilih.map((k) => `
      <article class="card kamera banding-kartu ${k.harga === termurah ? "termurah" : ""}">
        <div class="foto">${k.gambar ? `<img src="${k.gambar}" alt="${k.nama}" loading="lazy">` : "📷"}
          ${k.harga === termurah ? '<span class="label-termurah">Termurah</span>' : ""}
        </div>
        <div class="isi">
          <h3>${k.nama}</h3>
          <p class="harga">${rupiah(k.harga)}<span>/hari</span></p>
          <dl class="banding-detail">
            <div><dt>Vendor</dt><dd>${k.vendor}</dd></div>
            <div><dt>Wilayah</dt><dd>${k.wilayah}${k.jarak ? " · " + k.jarak : ""}</dd></div>
            <div><dt>Spesifikasi</dt><dd>${k.spek}</dd></div>
            <div><dt>Status</dt><dd>${k.tersedia ? "● Tersedia" : "Tidak tersedia"}</dd></div>
          </dl>
          <div class="btn-row">
            <button class="btn btn-outline" data-detail="${k.id}">Detail</button>
            <button class="btn" data-booking="${k.id}">Booking</button>
          </div>
        </div>
      </article>`).join("")}
    </div>`;
  document.querySelectorAll("#bandingkan [data-detail]").forEach((b) => (b.onclick = () => bukaDetail(b.dataset.detail)));
  document.querySelectorAll("#bandingkan [data-booking]").forEach((b) => (b.onclick = () => mintaBooking(b.dataset.booking)));
}

["search", "filter-wilayah", "filter-urut"].forEach((id) =>
  document.getElementById(id).addEventListener("input", renderKatalog));

// ---------- Detail ----------
function bukaDetail(id) {
  const k = semuaKamera().find((x) => x.id === id);
  if (!k) return;
  $("#page-detail").innerHTML = `
    <button class="btn btn-outline" id="detail-kembali">← Kembali</button>
    <h1>${k.nama}</h1>
    <div class="card">
      ${k.gambar ? `<img class="foto-detail" src="${k.gambar}" alt="${k.nama}">` : ""}
      <p class="harga">${rupiah(k.harga)}<span class="muted">/hari</span></p>
      <p>${k.spek}</p>
      <p><strong>Vendor:</strong> ${k.vendor}<br>
         <strong>Alamat:</strong> ${k.alamat}, ${k.wilayah}<br>
         <strong>Status:</strong> ${k.tersedia ? "Tersedia" : "Tidak tersedia"}</p>
      <p class="muted">Lokasi vendor dapat dilihat di Google Maps. Jika peta gagal dimuat, alamat di atas tetap berlaku. Serah terima di toko vendor, tanpa upload KTP.</p>
      <div class="btn-row">
        <button class="btn" id="detail-booking">Booking</button>
        <a class="btn btn-outline" target="_blank" rel="noopener"
           href="https://www.google.com/maps/search/${encodeURIComponent(k.vendor + " " + k.alamat)}">Lihat di Peta</a>
      </div>
    </div>
    <h2>Kamera lainnya</h2>
    <div class="grid grid-4">
      ${semuaKamera().filter((x) => x.id !== id).slice(0, 4).map((x) => `
        <article class="card kamera"><div class="foto">${x.gambar ? `<img src="${x.gambar}" alt="${x.nama}" loading="lazy">` : "📷"}</div><div class="isi"><h3>${x.nama}</h3><p class="vendor">🏪 ${x.vendor} · ${x.wilayah}</p><p class="harga">${rupiah(x.harga)}<span>/hari</span></p><div class="btn-row"><button class="btn btn-outline" data-detail-lain="${x.id}">Detail</button></div></div></article>`).join("")}
    </div>`;
  tampilHalaman("detail");
  $("#detail-kembali").onclick = () => tampilHalaman("beranda");
  $("#detail-booking").onclick = () => mintaBooking(id);
  document.querySelectorAll("[data-detail-lain]").forEach((b) => (b.onclick = () => bukaDetail(b.dataset.detailLain)));
}

// ---------- Booking ----------
function bukaBooking(id) {
  const k = semuaKamera().find((x) => x.id === id);
  if (!k) return;
  $("#page-booking").innerHTML = `
    <h1>Booking ${k.nama}</h1>
    <div class="card">
      <p><strong>Vendor:</strong> ${k.vendor}, ${k.wilayah} · <strong>${rupiah(k.harga)}/hari</strong></p>
      <form id="form-booking">
        <label>Tanggal sewa <input type="date" id="bk-mulai" required></label>
        <label>Tanggal kembali <input type="date" id="bk-selesai" required></label>
        <label>Kode voucher <input type="text" id="bk-voucher" placeholder="MULAISEWA"></label>
        <p id="bk-ringkasan" class="muted">Pilih tanggal untuk melihat total dan DP.</p>
        <button class="btn btn-block" type="submit">Konfirmasi Booking</button>
      </form>
      <p class="muted">DP manual 50% via transfer, diverifikasi vendor. Pelunasan dan serah terima di toko vendor.</p>
    </div>`;
  tampilHalaman("booking");

  const hitung = () => {
    const mulai = new Date($("#bk-mulai").value), selesai = new Date($("#bk-selesai").value);
    const hari = Math.round((selesai - mulai) / 86400000);
    if (!(hari > 0)) { $("#bk-ringkasan").textContent = "Tanggal kembali harus setelah tanggal sewa."; return null; }
    const subtotal = hari * k.harga;
    const potongan = $("#bk-voucher").value.trim().toUpperCase() === "MULAISEWA" ? 35000 : 0;
    const total = Math.max(subtotal - potongan, 0);
    const dp = Math.round(total / 2);
    $("#bk-ringkasan").innerHTML =
      `${hari} hari × ${rupiah(k.harga)} = ${rupiah(subtotal)}` +
      (potongan ? `<br>Voucher MULAISEWA: −${rupiah(potongan)}` : "") +
      `<br><strong>Total ${rupiah(total)} · DP 50% ${rupiah(dp)}</strong>`;
    return { hari, total, dp };
  };
  ["bk-mulai", "bk-selesai", "bk-voucher"].forEach((i) =>
    document.getElementById(i).addEventListener("input", hitung));

  $("#form-booking").onsubmit = (e) => {
    e.preventDefault();
    const hasil = hitung();
    if (!hasil) return;
    bookings.push({
      id: "BK" + Date.now(), email: sesi, kamera: k.nama, vendor: k.vendor,
      mulai: $("#bk-mulai").value, selesai: $("#bk-selesai").value,
      total: hasil.total, dp: hasil.dp, status: "Menunggu verifikasi DP",
    });
    simpan("keepcam_bookings", bookings);
    toast("Booking berhasil dibuat!");
    bukaBookingSaya();
  };
}

function bukaBookingSaya() {
  const milik = bookings.filter((b) => b.email === sesi);
  $("#daftar-booking").innerHTML = milik.length ? milik.map((b) => `
    <article class="card" style="margin-bottom:14px">
      <h3>${b.kamera}</h3>
      <p>${b.vendor} · ${b.mulai} s.d. ${b.selesai}</p>
      <p>Total <strong>${rupiah(b.total)}</strong> · DP <strong>${rupiah(b.dp)}</strong></p>
      <span class="badge">${b.status}</span>
    </article>`).join("")
    : "<p>Belum ada booking. Yuk cari kamera di Beranda.</p>";
  tampilHalaman("booking-saya");
}

// ---------- Dasbor vendor ----------
function bukaDasbor() {
  const u = akun();
  const kameraSaya = kameraVendor.filter((k) => k.pemilik === sesi);
  const bookingMasuk = bookings.filter((b) => b.vendor === u.toko);
  $("#dasbor-isi").innerHTML = `
    <div class="grid grid-3">
      <article class="card"><h3>${u.toko}</h3><p class="muted">Toko kamu</p></article>
      <article class="card"><h3>${kameraSaya.length}</h3><p class="muted">Kamera kamu di katalog</p></article>
      <article class="card"><h3>${bookingMasuk.length}</h3><p class="muted">Booking masuk</p></article>
    </div>
    <h2>Booking masuk</h2>
    ${bookingMasuk.length ? bookingMasuk.map((b) => `
      <article class="card" style="margin-bottom:14px">
        <h3>${b.kamera}</h3><p>${b.email} · ${b.mulai} s.d. ${b.selesai}</p>
        <p>Total <strong>${rupiah(b.total)}</strong> · DP <strong>${rupiah(b.dp)}</strong></p>
        <span class="badge">${b.status}</span>
        ${b.status === "Menunggu verifikasi DP" ? `<div class="btn-row"><button class="btn" data-konfirmasi="${b.id}">Konfirmasi DP</button></div>` : ""}
      </article>`).join("") : "<p>Belum ada booking masuk.</p>"}
    <h2>Kamera saya</h2>
    ${kameraSaya.map((k) => `
      <article class="card" style="margin-bottom:14px"><h3>${k.nama}</h3>
      <p class="harga">${rupiah(k.harga)}<span class="muted">/hari</span> · ${k.wilayah} · ${k.tersedia ? "Tersedia" : "Tidak tersedia"}</p>
      <div class="btn-row">
        <button class="btn btn-outline" data-ubah-harga="${k.id}">Ubah Harga</button>
        <button class="btn btn-outline" data-ubah-status="${k.id}">${k.tersedia ? "Tandai Tidak Tersedia" : "Tandai Tersedia"}</button>
        <button class="btn btn-outline" data-hapus="${k.id}">Hapus</button>
      </div></article>`).join("") || "<p>Belum ada kamera. Tambahkan di bawah.</p>"}
    <h2>Tambah kamera</h2>
    <form id="form-kamera" class="card">
      <label>Nama kamera <input id="km-nama" required placeholder="mis. Sony A7 III"></label>
      <label>Harga per hari (Rp) <input id="km-harga" type="number" min="1" required></label>
      <label>Wilayah <select id="km-wilayah"><option>Kota Yogyakarta</option><option>Sleman</option><option>Bantul</option><option>Kulon Progo</option><option>Gunungkidul</option></select></label>
      <label>Spesifikasi <input id="km-spek" placeholder="mis. Full frame 24.2MP"></label>
      <button class="btn" type="submit">Tambah ke Katalog</button>
    </form>`;
  tampilHalaman("dasbor");

  document.querySelectorAll("[data-konfirmasi]").forEach((b) => (b.onclick = () => {
    bookings.find((x) => x.id === b.dataset.konfirmasi).status = "DP terkonfirmasi";
    simpan("keepcam_bookings", bookings); bukaDasbor(); toast("DP terkonfirmasi.");
  }));
  document.querySelectorAll("[data-ubah-harga]").forEach((b) => (b.onclick = () => {
    const k = kameraVendor.find((x) => x.id === b.dataset.ubahHarga);
    const harga = Number(prompt("Harga baru per hari (Rp):", k.harga));
    if (harga > 0) { k.harga = harga; simpan("keepcam_kamera_vendor", kameraVendor); renderKatalog(); bukaDasbor(); }
  }));
  document.querySelectorAll("[data-ubah-status]").forEach((b) => (b.onclick = () => {
    const k = kameraVendor.find((x) => x.id === b.dataset.ubahStatus);
    k.tersedia = !k.tersedia; simpan("keepcam_kamera_vendor", kameraVendor); renderKatalog(); bukaDasbor();
  }));
  document.querySelectorAll("[data-hapus]").forEach((b) => (b.onclick = () => {
    kameraVendor = kameraVendor.filter((x) => x.id !== b.dataset.hapus);
    simpan("keepcam_kamera_vendor", kameraVendor); renderKatalog(); bukaDasbor();
  }));
  $("#form-kamera").onsubmit = (e) => {
    e.preventDefault();
    kameraVendor.push({
      id: "v" + Date.now(), pemilik: sesi, nama: $("#km-nama").value.trim(),
      harga: Number($("#km-harga").value), vendor: u.toko,
      wilayah: $("#km-wilayah").value, alamat: u.toko,
      spek: $("#km-spek").value.trim() || "-", tersedia: true,
    });
    simpan("keepcam_kamera_vendor", kameraVendor);
    renderKatalog(); bukaDasbor(); toast("Kamera ditambahkan ke katalog.");
  };
}

// ---------- Navigasi ----------
document.querySelectorAll("[data-nav]").forEach((a) => (a.onclick = (e) => {
  e.preventDefault(); tampilHalaman(a.dataset.nav);
}));
$("#nav-booking-saya").onclick = (e) => { e.preventDefault(); wajibLogin(bukaBookingSaya); };
$("#nav-dasbor").onclick = (e) => { e.preventDefault(); if (akun()?.peran === "vendor") bukaDasbor(); };
document.querySelectorAll("[data-pakai-voucher]").forEach((b) => (b.onclick = () =>
  wajibLogin(() => toast("Voucher MULAISEWA siap dipakai saat booking."))));

$("#btn-cari").onclick = () => {
  renderKatalog();
  document.getElementById("katalog").scrollIntoView({ behavior: "smooth" });
};
renderAuthArea();
renderKatalog();

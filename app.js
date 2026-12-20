// KeepCam.com — prototipe rental kamera multi-vendor Yogyakarta
// Aturan utama: sebelum daftar akun atau belum login, tidak bisa melakukan booking.

const KAMERA_BAWAAN = [
  { id: "r50", jarak: "2,1 km", gambar: "https://images.pexels.com/photos/37202132/pexels-photo-37202132.jpeg?auto=compress&cs=tinysrgb&w=900", hargaCoret: 150000, nama: "Canon EOS R50", harga: 99000, vendor: "Toko Kamera Jogja", wilayah: "Kota Yogyakarta", alamat: "Jl. Malioboro, Kota Yogyakarta", spek: "Mirrorless APS-C 24.2MP, video 4K", tersedia: true },
  { id: "a6400", jarak: "1,4 km", gambar: "https://images.pexels.com/photos/19969452/pexels-photo-19969452.jpeg?auto=compress&cs=tinysrgb&w=900", hargaCoret: 180000, nama: "Sony A6400", harga: 120000, vendor: "Jogja Camera Rental", wilayah: "Sleman", alamat: "Jl. Kaliurang, Sleman", spek: "Mirrorless APS-C 24.2MP, autofocus cepat", tersedia: true },
  { id: "xt30", jarak: "2,1 km", gambar: "https://images.pexels.com/photos/14998050/pexels-photo-14998050.jpeg?auto=compress&cs=tinysrgb&w=900", hargaCoret: 160000, nama: "Fujifilm X-T30 II", harga: 110000, vendor: "Toko Kamera Jogja", wilayah: "Bantul", alamat: "Jl. Parangtritis, Bantul", spek: "Mirrorless APS-C 26.1MP, film simulation", tersedia: true },
  { id: "m50", jarak: "5,6 km", gambar: "https://images.pexels.com/photos/2490943/pexels-photo-2490943.jpeg?auto=compress&cs=tinysrgb&w=900", hargaCoret: 120000, nama: "Canon EOS M50", harga: 85000, vendor: "Sewa Kamera Bantul", wilayah: "Kota Yogyakarta", alamat: "Jl. Malioboro, Kota Yogyakarta", spek: "Mirrorless APS-C 24.1MP, layar sentuh", tersedia: true },
];

const $ = (s) => document.querySelector(s);
const rupiah = (n) => "Rp" + n.toLocaleString("id-ID");
const baca = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const simpan = (k, v) => { localStorage.setItem(k, JSON.stringify(v)); if (window.__sinkron) window.__sinkron(k, v); };

let pengguna = baca("keepcam_pengguna", []);      // {nama,email,sandi,peran,toko}
let sesi = baca("keepcam_sesi", null);            // email pengguna yang login
let bookings = baca("keepcam_bookings", []);      // booking terikat akun
let kameraVendor = baca("keepcam_kamera_vendor", []);
let aksesoriVendor = baca("keepcam_aksesori_vendor", []);
let stokBawaan = baca("keepcam_stok_bawaan", {});
const stokProduk = (p) => p.stok ?? stokBawaan[p.id] ?? 1;
const labelStok = (p) => stokProduk(p) > 0 ? `Stok ${stokProduk(p)} unit` : "Stok habis";
let banding = new Set();
let pendingBookingId = null; // kamera yang mau di-booking sebelum login
let modeAuth = "masuk";
let carouselPromoSiap = false; // carousel promo baru siap setelah inisialisasi di bawah

// Akun vendor demo untuk simulasi POV vendor (toko sama dengan kamera bawaan,
// jadi booking pelanggan untuk Toko Kamera Jogja langsung masuk ke dasbornya).
if (!pengguna.some((u) => u.email === "vendor@keepcam.id")) {
  pengguna.push({ nama: "Vendor Demo", email: "vendor@keepcam.id", sandi: "vendor123", peran: "vendor", toko: "Toko Kamera Jogja" });
  simpan("keepcam_pengguna", pengguna);
}
const akun = () => pengguna.find((u) => u.email === sesi) || null;
const semuaKamera = () => [...KAMERA_BAWAAN, ...kameraVendor];

function toast(pesan) {
  const t = $("#toast");
  t.textContent = pesan;
  t.hidden = false;
  setTimeout(() => (t.hidden = true), 3000);
}

let dariHash = false;
function tampilHalaman(nama) {
  document.querySelectorAll(".page").forEach((p) => (p.hidden = true));
  if (!dariHash) {
    const hash = nama === "beranda" ? "#beranda" : "#" + nama + (nama === "detail" && window.__detailId ? "/" + window.__detailId : "");
    if (location.hash !== hash) history.pushState(null, "", hash);
  }
  $("#page-" + nama).hidden = false;
  window.scrollTo(0, 0);
  // Carousel promo hanya jalan di beranda. Kalau halaman disembunyikan,
  // lebar wadahnya 0 dan posisi carousel bisa rusak, jadi timer dihentikan
  // di luar beranda dan digambar ulang saat kembali ke beranda.
  if (carouselPromoSiap) {
    if (nama === "beranda") {
      requestAnimationFrame(() => { gambarPromo(false); promoOtomatis(); });
    } else {
      clearInterval(promoTimer);
    }
  }
}

// ---------- Auth ----------
function renderAuthArea() {
  const u = akun();
  const vendor = u?.peran === "vendor";
  document.body.classList.toggle("mode-vendor", !!vendor);
  document.body.classList.toggle("mode-login", !!u);
  document.querySelectorAll(".nav-vendor").forEach((a) => (a.hidden = !vendor));
  const chat = $("#nav-chat"); if (chat) chat.textContent = vendor ? "Chat Pelanggan" : "Chat";
  const navLogin = $("#nav-setelah-login");
  const navTamu = document.querySelector(".desktop-nav:not(.nav-login)");
  if (u) {
    navLogin.hidden = false;
    if (navTamu) navTamu.querySelectorAll(":scope > a").forEach((a) => a.hidden = true);
    $("#auth-area").innerHTML = `
      <span class="dropdown">
        <button class="avatar" id="avatar-profil" type="button" title="${u.nama}" aria-haspopup="true" aria-expanded="false">${(u.nama || u.email).trim().charAt(0).toUpperCase()}<i></i></button>
        <span class="dropdown-isi dropdown-avatar" id="dropdown-avatar">
          <a href="#" id="avatar-ke-profil">Profil</a>
          <a href="#" id="avatar-logout">Logout</a>
        </span>
      </span>`;
    const dropdownAvatar = $("#dropdown-avatar");
    $("#avatar-profil").onclick = (e) => { e.stopPropagation(); dropdownAvatar.classList.toggle("buka"); };
    document.addEventListener("click", () => dropdownAvatar.classList.remove("buka"));
    $("#avatar-ke-profil").onclick = (e) => { e.preventDefault(); dropdownAvatar.classList.remove("buka"); bukaProfil(); };
    $("#avatar-logout").onclick = (e) => {
      e.preventDefault(); dropdownAvatar.classList.remove("buka");
      sesi = null; simpan("keepcam_sesi", null); renderAuthArea();
      tampilHalaman("beranda"); toast("Kamu sudah logout. Sampai jumpa!");
    };
    $("#lain-dasbor").hidden = u.peran !== "vendor";
  } else {
    navLogin.hidden = true;
    if (navTamu) navTamu.querySelectorAll(":scope > a").forEach((a) => a.hidden = false);
    $("#auth-area").innerHTML = `<button class="login-btn" id="btn-masuk" type="button">Masuk</button>`;
    $("#btn-masuk").onclick = () => bukaAuth("masuk");
  }
}

let peranTerpilih = "pelanggan";
function bukaAuth(mode, pesan = "", peran = null) {
  modeAuth = mode;
  if (peran) peranTerpilih = peran;
  $("#auth-pilih").hidden = !!peran;
  $("#auth-form-wrap").hidden = !peran;
  const labelPeran = peranTerpilih === "vendor" ? "Vendor Kamera" : "Pelanggan Kamera";
  $("#auth-judul").textContent = mode === "daftar" ? "Daftar " + labelPeran : "Login " + labelPeran;
  $("#auth-submit").textContent = mode === "daftar" ? "Daftar" : "Login";
  $("#auth-pesan").textContent = pesan;
  $("#auth-error").textContent = "";
  $("#auth-peran").value = peranTerpilih;
  $("#auth-demo-vendor").hidden = !(mode === "masuk" && peranTerpilih === "vendor");
  $("#field-nama").hidden = mode !== "daftar";
  $("#field-peran").hidden = true;
  $("#field-toko").hidden = peranTerpilih !== "vendor";
  $("#auth-switch").innerHTML = mode === "daftar"
    ? `Sudah punya akun KeepCam? <a href="#" id="ke-masuk">Masuk</a>`
    : `Belum punya akun KeepCam? <a href="#" id="ke-daftar">Daftar Sekarang</a>`;
  $("#modal-auth").hidden = false;
  if (!dariHash) {
    const hashAuth = "#" + (mode === "daftar" ? "daftar" : "login") + (peran ? "-" + peran : "");
    if (location.hash !== hashAuth) history.pushState(null, "", hashAuth);
  }
  const keMasuk = $("#ke-masuk"); if (keMasuk) keMasuk.onclick = (e) => { e.preventDefault(); bukaAuth("masuk", pesan, peranTerpilih); };
  const keDaftar = $("#ke-daftar"); if (keDaftar) keDaftar.onclick = (e) => { e.preventDefault(); bukaAuth("daftar", pesan, peranTerpilih); };
}
document.querySelectorAll("[data-pilih-peran]").forEach((b) => b.onclick = () =>
  bukaAuth(modeAuth, $("#auth-pesan").textContent, b.dataset.pilihPeran));
$("#auth-kembali").onclick = () => bukaAuth(modeAuth, $("#auth-pesan").textContent);
document.querySelectorAll("[data-sosial]").forEach((b) => b.onclick = () =>
  toast("Login " + b.dataset.sosial + " belum terhubung di prototipe ini, pakai email dan kata sandi dulu ya."));
$("#lupa-sandi").onclick = (e) => { e.preventDefault(); tampilHalaman("bantuan"); $("#modal-auth").hidden = true; };

$("#auth-peran").onchange = () => {
  $("#field-toko").hidden = $("#auth-peran").value !== "vendor";
};
$("#auth-close").onclick = () => { $("#modal-auth").hidden = true; history.pushState(null, "", "#beranda"); };
$("#auth-demo-vendor").onclick = () => {
  sesi = "vendor@keepcam.id";
  simpan("keepcam_sesi", sesi);
  $("#modal-auth").hidden = true;
  renderAuthArea();
  bukaDasbor();
  toast("Masuk sebagai Vendor Demo (Toko Kamera Jogja).");
};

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
  const barang = semuaBarang().find((x) => x.id === id);
  if (barang && stokProduk(barang) === 0) { toast("Maaf, stok " + barang.nama + " sedang habis. Coba kamera lain ya."); return; }
  if (akun()?.peran === "vendor") { toast("Akun vendor fokus mengelola toko. Booking masuk ada di Dasbor Bisnis."); bukaDasbor(); return; }
  if (!akun()) { pendingBookingId = id; wajibLogin(() => {}); return; }
  bukaBooking(id);
}

// ---------- Katalog ----------
let filterKota = "Semua";
function renderKatalog() {
  const q = ($("#search-input")?.value || "").toLowerCase();
  let daftar = semuaKamera().filter((k) =>
    (k.nama + " " + k.vendor + " " + k.wilayah).toLowerCase().includes(q) &&
    (filterKota === "Semua" || k.wilayah === filterKota));
  $("#katalog").innerHTML = daftar.map((k) => `
    <article class="listing-card ${filterKota !== "Semua" ? "city-match" : ""}">
      <div class="card-image">
        ${k.gambar ? `<img src="${k.gambar}" alt="${k.nama}" loading="lazy">` : ""}
        ${k.hargaCoret ? `<span class="badge">HEMAT ${rupiah(k.hargaCoret - k.harga)}</span>` : ""}
      </div>
      <div class="listing-body">
        <h3>${k.nama}</h3>
        <span class="location-line">📍 ${k.wilayah}${k.jarak ? " · " + k.jarak : ""} · ${k.vendor} · <strong>${labelStok(k)}</strong></span>
        <span class="rating-line" data-rating-produk="${k.id}">☆ Belum ada ulasan</span>
        <div class="price-line">
          ${k.hargaCoret ? `<div class="old-price">${rupiah(k.hargaCoret)}</div>` : ""}
          <div class="new-price">${rupiah(k.harga)} <small>per hari</small></div>
        </div>
        <label class="banding-label"><input type="checkbox" data-banding="${k.id}" ${banding.has(k.id) ? "checked" : ""}> Bandingkan</label>
        <div class="btn-row">
          <button class="detail-link" type="button" data-detail="${k.id}">Lihat Detail</button>
          <button class="primary-btn" type="button" data-booking="${k.id}">Booking</button>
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
            <div><dt>Status</dt><dd>${k.tersedia && stokProduk(k) > 0 ? "● Tersedia" : "Tidak tersedia"} · ${labelStok(k)}</dd></div>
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



// ---------- Detail ----------
function bukaDetail(id) {
  window.__detailId = id;
  const k = semuaBarang().find((x) => x.id === id);
  if (!k) return;
  const ada = k.tersedia && stokProduk(k) > 0;
  $("#page-detail").innerHTML = `
    <button class="btn btn-outline detail-kembali" id="detail-kembali">← Kembali</button>
    <div class="detail-kartu">
      <div class="detail-foto">
        ${k.gambar ? `<img src="${k.gambar}" alt="${k.nama}">` : "📷"}
        <span class="detail-status ${ada ? "ada" : "habis"}">${ada ? "● Tersedia" : "● Tidak tersedia"}</span>
      </div>
      <div class="detail-isi">
        <h1>${k.nama}</h1>
        <p class="detail-harga">${rupiah(k.harga)}<span>/hari</span></p>
        <p class="detail-spek">${k.spek}</p>
        <div class="detail-info">
          <div><span>🏪</span><p><small>Vendor</small><strong>${k.vendor}</strong></p></div>
          <div><span>📍</span><p><small>Alamat</small><strong>${k.alamat}, ${k.wilayah}</strong></p></div>
          <div><span>📦</span><p><small>Stok</small><strong>${labelStok(k)}</strong></p></div>
          <div><span>🤝</span><p><small>Serah terima</small><strong>Di toko vendor, tanpa upload KTP</strong></p></div>
        </div>
        <div class="detail-aksi-utama">
          <button class="btn detail-booking" id="detail-booking">Booking Sekarang</button>
          <button class="btn btn-outline detail-chat" id="detail-chat">💬 Chat Vendor</button>
        </div>
        <div class="detail-aksi-lain">
          <button class="btn btn-outline" id="detail-aksesori">🔭 Lensa &amp; Aksesori</button>
          <a class="btn btn-outline" target="_blank" rel="noopener"
             href="https://www.google.com/maps/search/${encodeURIComponent(k.vendor + " " + k.alamat)}">🗺️ Lihat di Peta</a>
        </div>
      </div>
    </div>
    <h2 class="detail-lain-judul">Ulasan pelanggan</h2>
    <div id="detail-ulasan" data-produk="${k.id}"><p class="muted">Memuat ulasan…</p></div>
    <h2 class="detail-lain-judul">Kamera lainnya</h2>
    <div class="grid grid-4">
      ${semuaKamera().filter((x) => x.id !== id).slice(0, 4).map((x) => `
        <article class="card kamera"><div class="foto">${x.gambar ? `<img src="${x.gambar}" alt="${x.nama}" loading="lazy">` : "📷"}</div><div class="isi"><h3>${x.nama}</h3><p class="vendor">🏪 ${x.vendor} · ${x.wilayah}</p><p class="harga">${rupiah(x.harga)}<span>/hari</span></p><div class="btn-row"><button class="btn btn-outline" data-detail-lain="${x.id}">Detail</button></div></div></article>`).join("")}
    </div>`;
  tampilHalaman("detail");
  $("#detail-kembali").onclick = () => tampilHalaman("beranda");
  $("#detail-booking").onclick = () => mintaBooking(id);
  $("#detail-chat").onclick = () => window.mulaiChatVendor && mulaiChatVendor(k);
  $("#detail-aksesori").onclick = () => bukaAksesori();
  document.querySelectorAll("[data-detail-lain]").forEach((b) => (b.onclick = () => bukaDetail(b.dataset.detailLain)));
}

// ---------- Booking ----------
function bukaBooking(id) {
  const k = semuaBarang().find((x) => x.id === id);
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
  const hariIni = new Date();
  const besok = new Date(Date.now() + 86400000);
  const iso = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  $("#bk-mulai").min = iso(hariIni);
  $("#bk-selesai").min = iso(hariIni);
  $("#bk-mulai").value = iso(hariIni);
  $("#bk-selesai").value = iso(besok);

  const hitung = () => {
    const mulai = new Date($("#bk-mulai").value), selesai = new Date($("#bk-selesai").value);
    const selisih = Math.round((selesai - mulai) / 86400000);
    if (isNaN(selisih) || selisih < 0) { $("#bk-ringkasan").innerHTML = "<strong style=\"color:#dc2626\">Tanggal kembali tidak boleh sebelum tanggal sewa.</strong>"; return null; }
    const hari = Math.max(1, selisih); // sewa dan kembali di hari yang sama tetap dihitung 1 hari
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
  hitung();

  $("#form-booking").onsubmit = (e) => {
    e.preventDefault();
    const hasil = hitung();
    if (!hasil) { toast("Periksa lagi tanggal sewanya ya."); return; }
    const bookingBaru = {
      id: "BK" + Date.now(), email: sesi, pelanggan: akun()?.uid || "", namaPelanggan: akun()?.nama || "", produkId: k.id, kamera: k.nama, vendor: k.vendor, vendorUid: k.pemilikUid || "",
      mulai: $("#bk-mulai").value, selesai: $("#bk-selesai").value,
      total: hasil.total, dp: hasil.dp, status: "Menunggu pembayaran DP",
    };
    bookings.push(bookingBaru);
    simpan("keepcam_bookings", bookings);
    bukaPembayaran(bookingBaru.id);
  };
}

function bukaBookingSaya() {
  if (akun()?.peran === "vendor") { bukaDasbor(); return; }
  const milik = bookings.filter((b) => b.email === sesi);
  $("#daftar-booking").innerHTML = milik.length ? milik.map((b) => `
    <article class="card" style="margin-bottom:14px">
      <h3>${b.kamera}</h3>
      <p>${b.vendor} · ${b.mulai} s.d. ${b.selesai}</p>
      <p>Total <strong>${rupiah(b.total)}</strong> · DP <strong>${rupiah(b.dp)}</strong>${b.metodeBayar ? " · Bayar via " + b.metodeBayar : ""}</p>
      <span class="badge-umum">${b.status}</span>
      ${b.status === "Menunggu pembayaran DP" ? `<div class="btn-row" style="margin-top:12px"><button class="btn" type="button" data-bayar-dp="${b.id}">💳 Lanjut Bayar DP</button></div>` : ""}
      ${b.status === "Selesai" && !b.ulasan ? `<div class="btn-row" style="margin-top:12px"><button class="btn btn-outline" type="button" data-ulasan="${b.id}">⭐ Beri Ulasan</button></div>` : ""}
      ${b.ulasan ? `<p class="muted">Ulasanmu: ${"⭐".repeat(b.ulasan)}</p>` : ""}
    </article>`).join("")
    : "<p>Belum ada booking. Yuk cari kamera di Beranda.</p>";
  document.querySelectorAll("[data-bayar-dp]").forEach((btn) =>
    btn.onclick = () => bukaPembayaran(btn.dataset.bayarDp));
  tampilHalaman("booking-saya");
}


function bacaGambarProduk(input) {
  return new Promise((resolve) => {
    const file = input?.files?.[0];
    if (!file) { resolve(""); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const skala = Math.min(1, 640 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * skala);
      canvas.height = Math.round(img.height * skala);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.72));
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(""); };
    img.src = url;
  });
}


function kartuProdukVendor(p, jenis) {
  const stok = stokProduk(p);
  const aksi = jenis === "bawaan" ? "" : `
      <div class="btn-row">
        <button class="btn btn-outline" data-ubah-harga${jenis === "aksesori" ? "-aksesori" : ""}="${p.id}">Ubah Harga</button>
        <button class="btn btn-outline" data-ubah-status${jenis === "aksesori" ? "-aksesori" : ""}="${p.id}">${p.tersedia ? "Nonaktifkan" : "Aktifkan"}</button>
        <button class="btn btn-outline" data-hapus${jenis === "aksesori" ? "-aksesori" : ""}="${p.id}">Hapus</button>
      </div>`;
  return `
    <article class="produk-kartu">
      <div class="produk-foto">
        ${p.gambar ? `<img src="${p.gambar}" alt="${p.nama}" loading="lazy">` : "📷"}
        <span class="produk-status ${stok > 0 && p.tersedia !== false ? "aktif" : "habis"}">${stok > 0 && p.tersedia !== false ? "● Aktif" : "● Habis"}</span>
      </div>
      <div class="produk-isi">
        <span class="produk-jenis">${jenis === "aksesori" ? "🔭 " + p.kategori : "📷 Kamera"}</span>
        <h3>${p.nama}</h3>
        <p class="muted">${p.spek || "-"} · ${p.wilayah}</p>
        <p class="produk-harga">${rupiah(p.harga)}<small>/hari</small></p>
        <div class="stok-baris"><span class="stok-label">Stok</span>
          <button class="stok-btn" type="button" data-stok-kurang="${jenis}:${p.id}">−</button>
          <button class="stok-angka" type="button" data-stok-atur="${jenis}:${p.id}">${stok}</button>
          <button class="stok-btn" type="button" data-stok-tambah="${jenis}:${p.id}">+</button>
          ${stok === 0 ? '<span class="stok-habis">Habis</span>' : ""}
        </div>
        ${aksi}
      </div>
    </article>`;
}
function bukaProdukSaya() {
  const u = akun();
  if (!u || u.peran !== "vendor") { bukaAuth("masuk", "", "vendor"); return; }
  const kameraToko = KAMERA_BAWAAN.filter((k) => k.vendor === u.toko);
  const kameraSaya = kameraVendor.filter((k) => k.pemilik === sesi);
  const aksesoriSaya = aksesoriVendor.filter((a) => a.pemilik === sesi);
  const totalStok = [...kameraToko, ...kameraSaya, ...aksesoriSaya].reduce((s, p) => s + stokProduk(p), 0);
  $("#produk-isi").innerHTML = `
    <div class="vendor-hero">
      <span class="eyebrow-vendor">Produk Saya</span>
      <h2 class="toko-nama">${u.toko}</h2>
      <p>${kameraToko.length + kameraSaya.length} kamera · ${aksesoriSaya.length} lensa &amp; aksesori · total stok ${totalStok} unit</p>
      <div class="vendor-aksi">
        <button class="btn" type="button" id="produk-tambah">+ Tambah Produk</button>
        <button class="btn btn-outline" type="button" id="produk-ke-dasbor">← Dasbor Bisnis</button>
      </div>
    </div>
    ${(kameraToko.length || kameraSaya.length || aksesoriSaya.length)
      ? `<div class="produk-grid">
          ${kameraToko.map((k) => kartuProdukVendor(k, "bawaan")).join("")}
          ${kameraSaya.map((k) => kartuProdukVendor(k, "kamera")).join("")}
          ${aksesoriSaya.map((a) => kartuProdukVendor(a, "aksesori")).join("")}
        </div>`
      : `<div class="card"><h3>Belum ada produk</h3><p class="muted">Tambahkan kamera atau lensa pertamamu, lengkap dengan foto dan stok unit.</p></div>`}`;
  tampilHalaman("produk");
  const pt = $("#produk-tambah"); if (pt) pt.onclick = () => { $("#modal-tambah-produk").hidden = false; };
  const pd = $("#produk-ke-dasbor"); if (pd) pd.onclick = () => bukaDasbor();
  ikatAksiProduk();
}
function ikatAksiProduk() {
  document.querySelectorAll("[data-ubah-harga]").forEach((b) => (b.onclick = () => {
    const k = kameraVendor.find((x) => x.id === b.dataset.ubahHarga);
    const harga = Number(prompt("Harga baru per hari (Rp):", k.harga));
    if (harga > 0) { k.harga = harga; simpan("keepcam_kamera_vendor", kameraVendor); renderKatalog(); bukaProdukSaya(); }
  }));
  document.querySelectorAll("[data-ubah-status]").forEach((b) => (b.onclick = () => {
    const k = kameraVendor.find((x) => x.id === b.dataset.ubahStatus);
    k.tersedia = !k.tersedia; simpan("keepcam_kamera_vendor", kameraVendor); renderKatalog(); bukaProdukSaya();
  }));
  document.querySelectorAll("[data-hapus]").forEach((b) => (b.onclick = () => {
    kameraVendor = kameraVendor.filter((x) => x.id !== b.dataset.hapus);
    simpan("keepcam_kamera_vendor", kameraVendor); renderKatalog(); bukaProdukSaya();
  }));
  document.querySelectorAll("[data-ubah-harga-aksesori]").forEach((b) => (b.onclick = () => {
    const a = aksesoriVendor.find((x) => x.id === b.dataset.ubahHargaAksesori);
    const harga = Number(prompt("Harga baru per hari (Rp):", a.harga));
    if (harga > 0) { a.harga = harga; simpan("keepcam_aksesori_vendor", aksesoriVendor); bukaProdukSaya(); }
  }));
  document.querySelectorAll("[data-ubah-status-aksesori]").forEach((b) => (b.onclick = () => {
    const a = aksesoriVendor.find((x) => x.id === b.dataset.ubahStatusAksesori);
    a.tersedia = !a.tersedia; simpan("keepcam_aksesori_vendor", aksesoriVendor); bukaProdukSaya();
  }));
  document.querySelectorAll("[data-hapus-aksesori]").forEach((b) => (b.onclick = () => {
    aksesoriVendor = aksesoriVendor.filter((x) => x.id !== b.dataset.hapusAksesori);
    simpan("keepcam_aksesori_vendor", aksesoriVendor); bukaProdukSaya();
  }));
  const ubahStok = (kunci, delta, nilaiBaru) => {
    const [jenis, id] = kunci.split(":");
    const daftar = jenis === "kamera" ? kameraVendor : jenis === "aksesori" ? aksesoriVendor : null;
    if (daftar) {
      const p = daftar.find((x) => x.id === id); if (!p) return;
      p.stok = Math.max(0, nilaiBaru ?? ((p.stok ?? 1) + delta));
      p.tersedia = p.stok > 0;
      simpan(jenis === "kamera" ? "keepcam_kamera_vendor" : "keepcam_aksesori_vendor", daftar);
    } else {
      stokBawaan[id] = Math.max(0, nilaiBaru ?? ((stokBawaan[id] ?? 1) + delta));
      simpan("keepcam_stok_bawaan", stokBawaan);
    }
    renderKatalog(); bukaProdukSaya();
    toast("Stok diperbarui.");
  };
  document.querySelectorAll("[data-stok-tambah]").forEach((b) => b.onclick = () => ubahStok(b.dataset.stokTambah, 1));
  document.querySelectorAll("[data-stok-kurang]").forEach((b) => b.onclick = () => ubahStok(b.dataset.stokKurang, -1));
  document.querySelectorAll("[data-stok-atur]").forEach((b) => b.onclick = () => {
    const nilai = prompt("Stok unit sekarang berapa?", b.textContent.trim());
    if (nilai !== null && Number(nilai) >= 0) ubahStok(b.dataset.stokAtur, 0, Number(nilai));
  });
  [["#km-gambar", "#km-pratinjau"], ["#ak-gambar", "#ak-pratinjau"]].forEach(([inp, prev]) => {
    const el = $(inp); if (el) el.onchange = async () => {
      const data = await bacaGambarProduk(el);
      const img = $(prev);
      if (img && data) { img.src = data; img.hidden = false; }
    };
  });
  $("#form-aksesori").onsubmit = async (e) => {
    e.preventDefault();
    aksesoriVendor.push({
      id: "a" + Date.now(), pemilik: sesi, nama: $("#ak-nama").value.trim(),
      kategori: $("#ak-kategori").value, harga: Number($("#ak-harga").value), stok: Math.max(0, Number($("#ak-stok").value) || 0),
      vendor: akun().toko, wilayah: $("#ak-wilayah").value, alamat: akun().toko,
      spek: $("#ak-spek").value.trim() || "-", tersedia: Number($("#ak-stok").value) > 0,
      gambar: (await bacaGambarProduk($("#ak-gambar"))) || "https://images.pexels.com/photos/23325480/pexels-photo-23325480.jpeg?auto=compress&cs=tinysrgb&w=900",
    });
    simpan("keepcam_aksesori_vendor", aksesoriVendor);
    $("#modal-tambah-produk").hidden = true; bukaProdukSaya(); toast("Lensa/aksesori ditambahkan, langsung tampil di halaman Lensa & Aksesori.");
  };
  $("#form-kamera").onsubmit = async (e) => {
    e.preventDefault();
    kameraVendor.push({
      id: "v" + Date.now(), pemilik: sesi, nama: $("#km-nama").value.trim(),
      harga: Number($("#km-harga").value), stok: Math.max(0, Number($("#km-stok").value) || 0), vendor: akun().toko,
      wilayah: $("#km-wilayah").value, alamat: akun().toko,
      spek: $("#km-spek").value.trim() || "-", tersedia: Number($("#km-stok").value) > 0,
      gambar: (await bacaGambarProduk($("#km-gambar"))) || "https://images.pexels.com/photos/2490943/pexels-photo-2490943.jpeg?auto=compress&cs=tinysrgb&w=900",
    });
    simpan("keepcam_kamera_vendor", kameraVendor);
    renderKatalog(); $("#modal-tambah-produk").hidden = true; bukaProdukSaya(); toast("Kamera ditambahkan ke katalog.");
  };
}

// ---------- Dasbor vendor ----------
function bukaDasbor() {
  const u = akun();
  if (!u || u.peran !== "vendor") { bukaAuth("masuk", "", "vendor"); return; }
  const kameraSaya = kameraVendor.filter((k) => k.pemilik === sesi);
  const aksesoriSaya = aksesoriVendor.filter((a) => a.pemilik === sesi);
  const kameraToko = KAMERA_BAWAAN.filter((k) => k.vendor === u.toko);
  const bookingMasuk = bookings.filter((b) => b.vendor === u.toko);
  const perluTindakan = bookingMasuk.filter((b) => ["Menunggu verifikasi DP", "DP dibayar di toko"].includes(b.status));
  const dpMasuk = bookingMasuk.filter((b) => ["DP terkonfirmasi", "Sedang disewa", "Selesai"].includes(b.status))
    .reduce((s, b) => s + b.dp, 0);
  const nilaiBooking = bookingMasuk.filter((b) => b.status !== "Ditolak").reduce((s, b) => s + b.total, 0);
  const produkAktif = kameraToko.length + kameraSaya.filter((k) => k.tersedia).length + aksesoriSaya.filter((a) => a.tersedia).length;
  const aksiBooking = (b) => {
    if (["Menunggu verifikasi DP", "DP dibayar di toko"].includes(b.status))
      return `<div class="btn-row"><button class="btn" data-konfirmasi="${b.id}">Konfirmasi DP</button>
        <button class="btn btn-outline" data-tolak="${b.id}">Tolak</button></div>`;
    if (b.status === "Menunggu pembayaran DP")
      return `<div class="btn-row"><button class="btn btn-outline" data-tolak="${b.id}">Tolak Booking</button></div>
        <p class="muted">Menunggu pelanggan membayar DP.</p>`;
    if (b.status === "DP terkonfirmasi")
      return `<div class="btn-row"><button class="btn" data-diambil="${b.id}">Kamera Sudah Diambil</button></div>`;
    if (b.status === "Sedang disewa")
      return `<div class="btn-row"><button class="btn" data-selesai="${b.id}">Kamera Sudah Kembali</button></div>`;
    return "";
  };
  $("#dasbor-isi").innerHTML = `
    <div class="vendor-hero">
      <span class="eyebrow-vendor">Pusat Bisnis Vendor</span>
      <h2 class="toko-nama">${u.toko}</h2>
      <p>Paket ${u.paket || "Gratis"} · Kelola booking, produk, pendapatan, dan promosi tokomu dari sini.</p>
      <div class="vendor-aksi">
        <button class="btn" type="button" id="vendor-tambah-produk">+ Tambah Produk</button>
        <button class="btn btn-outline" type="button" id="dasbor-harga">Promosikan Toko</button>
        <button class="btn btn-outline" type="button" id="vendor-pratinjau">Lihat Tampilan Toko</button>
      </div>
    </div>
    <div class="stat-grid">
      <article class="card stat-bisnis stat-utama"><span class="stat-ikon">💰</span><h3>${rupiah(dpMasuk)}</h3><p>DP Terkonfirmasi</p></article>
      <article class="card stat-bisnis"><span class="stat-ikon">📈</span><h3>${rupiah(nilaiBooking)}</h3><p>Nilai Booking Masuk</p></article>
      <article class="card stat-bisnis"><span class="stat-ikon">🔔</span><h3>${perluTindakan.length}</h3><p>Perlu Tindakan</p></article>
      <article class="card stat-bisnis"><span class="stat-ikon">🧾</span><h3>${bookingMasuk.length}</h3><p>Total Booking</p></article>
      <article class="card stat-bisnis"><span class="stat-ikon">📷</span><h3>${produkAktif}</h3><p>Produk Aktif</p></article>
      <article class="card stat-bisnis"><span class="stat-ikon">⭐</span><h3>${u.paket || "Gratis"}</h3><p>Paket Promosi</p></article>
    </div>
    <h2 id="vendor-booking">Booking masuk</h2>
    ${bookingMasuk.length ? bookingMasuk.map((b) => `
      <article class="card" style="margin-bottom:14px">
        <h3>${b.kamera}</h3><p>Pelanggan ${b.email} · ${b.mulai} s.d. ${b.selesai}</p>
        <p>Total <strong>${rupiah(b.total)}</strong> · DP <strong>${rupiah(b.dp)}</strong>${b.metodeBayar ? " · Bayar via " + b.metodeBayar : ""}</p>
        <span class="badge">${b.status}</span>
        ${aksiBooking(b)}
      </article>`).join("") : "<p>Belum ada booking masuk. Tambah produk dan promosikan tokomu agar pelanggan menemukanmu.</p>"}
    <div class="card produk-ringkas">
      <div><h3>📷 Produk Saya</h3>
      <p class="muted">${kameraToko.length + kameraSaya.length} kamera · ${aksesoriSaya.length} lensa &amp; aksesori · ${produkAktif} aktif di katalog</p></div>
      <button class="btn" type="button" id="ke-produk-saya">Kelola Produk →</button>
    </div>
    <h2 id="vendor-pertumbuhan">Pertumbuhan bisnis</h2>
    <div class="tumbuh-grid">
      <article class="tumbuh-kartu"><span>⚡</span><h3>Ikut Promo Ngebut</h3>
        <p>Produk berlabel promo lebih sering diklik pelanggan yang berburu harga.</p>
        <button class="btn btn-outline" type="button" id="tumbuh-promo">Lihat Harga Promosi</button></article>
      <article class="tumbuh-kartu"><span>⭐</span><h3>Jadi Vendor Andalan</h3>
        <p>Label andalan dan prioritas tampil membuat tokomu dipilih lebih dulu.</p>
        <button class="btn btn-outline" type="button" id="tumbuh-andalan">Upgrade Paket</button></article>
      <article class="tumbuh-kartu"><span>📷</span><h3>Perbanyak pilihan produk</h3>
        <p>Tambah lensa, baterai, dan gimbal agar pelanggan sewa paket sekalian.</p>
        <button class="btn btn-outline" type="button" id="tumbuh-produk">Tambah Produk</button></article>
      <article class="tumbuh-kartu"><span>💬</span><h3>Respon booking cepat</h3>
        <p>Konfirmasi DP segera agar pelanggan yakin dan tidak pindah ke toko lain.</p>
        <button class="btn btn-outline" type="button" id="tumbuh-booking">Cek Booking Masuk</button></article>
    </div>`;
  tampilHalaman("dasbor");
  const dh = $("#dasbor-harga"); if (dh) dh.onclick = () => tampilHalaman("harga-vendor");

  const sesuaikanStokBooking = (b, delta) => {
    const semua = [...KAMERA_BAWAAN, ...kameraVendor, ...aksesoriVendor];
    const p = semua.find((x) => x.id === b.produkId) ||
      semua.find((x) => x.nama === b.kamera && x.vendor === b.vendor);
    if (!p) return;
    if (kameraVendor.includes(p)) {
      p.stok = Math.max(0, (p.stok ?? 1) + delta); p.tersedia = p.stok > 0;
      simpan("keepcam_kamera_vendor", kameraVendor);
    } else if (aksesoriVendor.includes(p)) {
      p.stok = Math.max(0, (p.stok ?? 1) + delta); p.tersedia = p.stok > 0;
      simpan("keepcam_aksesori_vendor", aksesoriVendor);
    } else {
      stokBawaan[p.id] = Math.max(0, (stokBawaan[p.id] ?? 1) + delta);
      simpan("keepcam_stok_bawaan", stokBawaan);
    }
  };
  const ubahStatusBooking = (id, status, pesan) => {
    const b = bookings.find((x) => x.id === id);
    if (status === "Sedang disewa" && !b.stokDiambil) { sesuaikanStokBooking(b, -1); b.stokDiambil = true; }
    if (status === "Selesai" && b.stokDiambil) { sesuaikanStokBooking(b, 1); b.stokDiambil = false; }
    b.status = status;
    simpan("keepcam_bookings", bookings); renderKatalog(); bukaDasbor(); toast(pesan);
  };
  document.querySelectorAll("[data-konfirmasi]").forEach((b) => (b.onclick = () =>
    ubahStatusBooking(b.dataset.konfirmasi, "DP terkonfirmasi", "DP terkonfirmasi. Kamera siap diambil pelanggan.")));
  document.querySelectorAll("[data-tolak]").forEach((b) => (b.onclick = () => {
    if (confirm("Tolak booking ini? Pelanggan akan melihat status Ditolak.")) ubahStatusBooking(b.dataset.tolak, "Ditolak", "Booking ditolak.");
  }));
  document.querySelectorAll("[data-diambil]").forEach((b) => (b.onclick = () =>
    ubahStatusBooking(b.dataset.diambil, "Sedang disewa", "Kamera diambil pelanggan, stok otomatis berkurang 1.")));
  document.querySelectorAll("[data-selesai]").forEach((b) => (b.onclick = () =>
    ubahStatusBooking(b.dataset.selesai, "Selesai", "Kamera kembali, stok otomatis bertambah 1. Tidak perlu input lagi.")));
  const keTambah = () => { const m = $("#modal-tambah-produk"); if (m) m.hidden = false; };
  const tp = $("#vendor-tambah-produk"); if (tp) tp.onclick = keTambah;
  const tprod = $("#tumbuh-produk"); if (tprod) tprod.onclick = keTambah;
  const tpromo = $("#tumbuh-promo"); if (tpromo) tpromo.onclick = () => tampilHalaman("harga-vendor");
  const tandalan = $("#tumbuh-andalan"); if (tandalan) tandalan.onclick = () => tampilHalaman("harga-vendor");
  const tbooking = $("#tumbuh-booking"); if (tbooking) tbooking.onclick = () => {
    const target = document.getElementById("vendor-booking");
    if (!target) return;
    const y = target.getBoundingClientRect().top + window.scrollY - 84;
    window.scrollTo({ top: y, behavior: "smooth" });
    target.classList.remove("sorot-seksi"); void target.offsetWidth;
    target.classList.add("sorot-seksi");
    const perlu = bookings.filter((b) => (b.vendor === u.toko || b.vendorUid === u.uid) &&
      ["Menunggu verifikasi DP", "DP dibayar di toko"].includes(b.status)).length;
    toast(perlu ? `Ada ${perlu} booking yang perlu kamu respon.` : "Ini daftar booking masuk tokomu.");
  };
  const pratinjau = $("#vendor-pratinjau"); if (pratinjau) pratinjau.onclick = () => {
    window.__pratinjauToko = true; tampilHalaman("beranda");
    toast("Pratinjau tampilan pelanggan. Pencet Dasbor Bisnis untuk kembali.");
  };
  ikatAksiProduk();
  const kps = $("#ke-produk-saya"); if (kps) kps.onclick = () => bukaProdukSaya();

}

// ---------- Lensa & Aksesori (PeralatanPendukung) ----------
const AKSESORI = [
  { id: "lensa-sony35", nama: "Lensa Sony E 35mm f/1.8", kategori: "Lensa", harga: 50000, vendor: "Jogja Camera Rental", wilayah: "Sleman", alamat: "Jl. Kaliurang, Sleman", spek: "Mount Sony E, bukaan f/1.8, cocok potret dan video", tersedia: true, gambar: "https://images.pexels.com/photos/23325480/pexels-photo-23325480.jpeg?auto=compress&cs=tinysrgb&w=900" },
  { id: "lensa-canon50", nama: "Lensa Canon RF 50mm f/1.8", kategori: "Lensa", harga: 45000, vendor: "Toko Kamera Jogja", wilayah: "Kota Yogyakarta", alamat: "Jl. Malioboro, Kota Yogyakarta", spek: "Mount Canon RF, bukaan f/1.8, bokeh lembut", tersedia: true, gambar: "https://images.pexels.com/photos/23325480/pexels-photo-23325480.jpeg?auto=compress&cs=tinysrgb&w=900" },
  { id: "lensa-fuji35", nama: "Lensa Fujifilm XF 35mm f/2", kategori: "Lensa", harga: 55000, vendor: "Toko Kamera Jogja", wilayah: "Bantul", alamat: "Jl. Parangtritis, Bantul", spek: "Mount Fujifilm X, bukaan f/2, bodi ringkas", tersedia: true, gambar: "https://images.pexels.com/photos/23325480/pexels-photo-23325480.jpeg?auto=compress&cs=tinysrgb&w=900" },
  { id: "baterai-cadangan", nama: "Baterai Cadangan Kamera", kategori: "Baterai", harga: 15000, vendor: "Sewa Kamera Bantul", wilayah: "Kota Yogyakarta", alamat: "Jl. Malioboro, Kota Yogyakarta", spek: "Baterai cadangan, sebutkan tipe kameramu saat booking", tersedia: true, gambar: "https://images.pexels.com/photos/18880006/pexels-photo-18880006.jpeg?auto=compress&cs=tinysrgb&w=900" },
  { id: "gimbal", nama: "Gimbal Stabilizer Kamera", kategori: "Gimbal", harga: 75000, vendor: "Jogja Camera Rental", wilayah: "Sleman", alamat: "Jl. Kaliurang, Sleman", spek: "Stabilizer 3-axis untuk video halus", tersedia: true, gambar: "https://images.pexels.com/photos/2490943/pexels-photo-2490943.jpeg?auto=compress&cs=tinysrgb&w=900" },
  { id: "memori-128", nama: "Memori SDXC 128GB", kategori: "Memori", harga: 20000, vendor: "Toko Kamera Jogja", wilayah: "Kota Yogyakarta", alamat: "Jl. Malioboro, Kota Yogyakarta", spek: "128GB, kecepatan tinggi untuk video 4K", tersedia: true, gambar: "https://images.pexels.com/photos/18880006/pexels-photo-18880006.jpeg?auto=compress&cs=tinysrgb&w=900" },
  { id: "tripod", nama: "Tripod Kamera Aluminium", kategori: "Tripod", harga: 25000, vendor: "Sewa Kamera Bantul", wilayah: "Bantul", alamat: "Jl. Parangtritis, Bantul", spek: "Tripod aluminium ringan, tinggi maksimal 160 cm", tersedia: true, gambar: "https://images.pexels.com/photos/14998050/pexels-photo-14998050.jpeg?auto=compress&cs=tinysrgb&w=900" },
  { id: "lensa-kit", nama: "Lensa Kit 18-55mm", kategori: "Lensa", harga: 35000, vendor: "Jogja Camera Rental", wilayah: "Sleman", alamat: "Jl. Kaliurang, Sleman", spek: "Lensa kit serbaguna untuk foto dan video", tersedia: true, gambar: "https://images.pexels.com/photos/23325480/pexels-photo-23325480.jpeg?auto=compress&cs=tinysrgb&w=900" }
];
const semuaAksesori = () => [...AKSESORI, ...aksesoriVendor];
const semuaBarang = () => [...semuaKamera(), ...semuaAksesori()];
let kategoriAksesori = "Semua";
function renderAksesori() {
  const daftar = semuaAksesori().filter((a) => kategoriAksesori === "Semua" || a.kategori === kategoriAksesori);
  $("#aksesori-jumlah").textContent = `Ditemukan ${daftar.length} lensa & aksesori di area sekitar saat ini`;
  $("#aksesori-grid").innerHTML = daftar.map((a) => `
    <article class="hasil-kartu">
      <div class="hasil-foto kecil">
        <img src="${a.gambar}" alt="${a.nama}" loading="lazy">
        <span class="dilihat">${a.kategori}</span>
      </div>
      <div class="hasil-isi">
        <p class="hasil-badge"><span class="badge-umum">${stokProduk(a) > 0 ? "Tersedia" : "Habis"}</span> <span class="badge-umum">${labelStok(a)}</span> <span class="rating">★ 4.9</span></p>
        <h3>${a.nama}</h3>
        <p class="hasil-area">${a.wilayah} · ${a.vendor}</p>
        <p class="muted">${a.spek}</p>
        <p class="hasil-harga">${rupiah(a.harga)} <small>(per hari)</small></p>
        <div class="btn-row">
          <button class="detail-link" type="button" data-detail="${a.id}">Lihat Detail</button>
          <button class="primary-btn" type="button" data-booking="${a.id}">Booking</button>
        </div>
      </div>
    </article>`).join("");
  document.querySelectorAll("#aksesori-grid [data-detail]").forEach((b) => (b.onclick = () => bukaDetail(b.dataset.detail)));
  document.querySelectorAll("#aksesori-grid [data-booking]").forEach((b) => (b.onclick = () => mintaBooking(b.dataset.booking)));
}
function bukaAksesori() {
  tampilHalaman("aksesori");
  renderAksesori();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
document.querySelectorAll("[data-kategori-aksesori]").forEach((chip) => chip.onclick = () => {
  document.querySelectorAll("[data-kategori-aksesori]").forEach((c) => c.classList.remove("active"));
  chip.classList.add("active");
  kategoriAksesori = chip.dataset.kategoriAksesori;
  renderAksesori();
});

// ---------- Hasil pencarian ala Mamikos ----------
let filterCari = "semua";
function renderHasilCari() {
  const q = ($("#search-input")?.value || "").toLowerCase();
  let daftar = semuaKamera().filter((k) =>
    (k.nama + " " + k.vendor + " " + k.wilayah).toLowerCase().includes(q));
  if (filterCari === "tersedia") daftar = daftar.filter((k) => k.tersedia);
  if (filterCari === "promo") daftar = daftar.filter((k) => k.hargaCoret);
  if (filterCari === "andalan") daftar = daftar.slice(0, 2);
  $("#hasil-jumlah").textContent = `Ditemukan ${daftar.length} kamera di area sekitar saat ini`;
  $("#hasil-grid").innerHTML = daftar.map((k) => `
    <article class="hasil-kartu">
      <div class="hasil-foto">
        ${k.gambar ? `<img src="${k.gambar}" alt="${k.nama}" loading="lazy">` : ""}
        <span class="dilihat">📷 Dilihat ${k.id === "r50" ? "461" : k.id === "a6400" ? "500+" : k.id === "xt30" ? "157" : "421"} kali</span>
      </div>
      <div class="hasil-isi">
        <p class="hasil-badge"><span class="badge-umum">${k.tersedia && stokProduk(k) > 0 ? "Tersedia" : "Tidak tersedia"}</span> <span class="badge-umum">${labelStok(k)}</span>
          <span class="rating">★ 4.9</span></p>
        <h3>${k.nama} ${k.vendor}</h3>
        <p class="hasil-area">${k.wilayah}${k.jarak ? " · " + k.jarak : ""}</p>
        <p class="muted">${k.spek} · Lensa kit · Baterai · Memori · Tripod</p>
        ${k.hargaCoret ? `<p class="diskon">⚡ Diskon ${rupiah(k.hargaCoret - k.harga).replace(",00", "")} <span class="old-price">${rupiah(k.hargaCoret)}</span></p>` : ""}
        <p class="hasil-harga">${rupiah(k.harga)} <small>(per hari)</small></p>
        <label class="banding-label"><input type="checkbox" data-banding="${k.id}" ${banding.has(k.id) ? "checked" : ""}> Bandingkan</label>
        <div class="btn-row">
          <button class="detail-link" type="button" data-detail="${k.id}">Lihat Detail</button>
          <button class="primary-btn" type="button" data-booking="${k.id}">Booking</button>
        </div>
      </div>
    </article>`).join("") || "<p>Tidak ada kamera yang cocok.</p>";
  document.querySelectorAll("#hasil-grid [data-detail]").forEach((b) => (b.onclick = () => bukaDetail(b.dataset.detail)));
  document.querySelectorAll("#hasil-grid [data-booking]").forEach((b) => (b.onclick = () => mintaBooking(b.dataset.booking)));
  document.querySelectorAll("#hasil-grid [data-banding]").forEach((c) => (c.onchange = () => {
    if (c.checked && banding.size >= 3) { c.checked = false; toast("Maksimal bandingkan 3 kamera."); return; }
    c.checked ? banding.add(c.dataset.banding) : banding.delete(c.dataset.banding);
    renderBanding();
  }));
  renderBanding();
}
function bukaHasilCari() {
  tampilHalaman("cari");
  renderHasilCari();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
document.querySelectorAll("[data-filter-cari]").forEach((chip) => chip.onclick = () => {
  document.querySelectorAll("[data-filter-cari]").forEach((c) => c.classList.remove("active"));
  chip.classList.add("active");
  filterCari = chip.dataset.filterCari;
  renderHasilCari();
});
// hitung mundur Promo Ngebut sampai akhir bulan
function gambarCountdown() {
  const el = $("#countdown-promo");
  if (!el) return;
  const sekarang = new Date();
  const akhir = new Date(sekarang.getFullYear(), sekarang.getMonth() + 1, 1);
  let sisa = Math.max(0, Math.floor((akhir - sekarang) / 1000));
  const hari = Math.floor(sisa / 86400); sisa %= 86400;
  const jam = String(Math.floor(sisa / 3600)).padStart(2, "0"); sisa %= 3600;
  const menit = String(Math.floor(sisa / 60)).padStart(2, "0");
  const detik = String(sisa % 60).padStart(2, "0");
  el.innerHTML = `<span class="cd">${hari} hari</span> <span class="cd">${jam}</span> : <span class="cd">${menit}</span> : <span class="cd">${detik}</span>`;
}
gambarCountdown();
setInterval(gambarCountdown, 1000);
$("#btn-peta").onclick = () => toast("Peta lokasi vendor ada di halaman Detail tiap kamera.");

// ---------- Halaman Promo Ngebut ala Singgahsini ----------
let filterUnggulan = "semua";
function renderUnggulan() {
  let daftar = semuaKamera().filter((k) => k.hargaCoret);
  if (filterUnggulan === "harga") daftar = [...daftar].sort((a, b) => a.harga - b.harga);
  if (filterUnggulan === "rekomendasi") daftar = [...daftar].sort((a, b) => (b.hargaCoret - b.harga) - (a.hargaCoret - a.harga));
  $("#unggulan-grid").innerHTML = daftar.map((k) => `
    <article class="hasil-kartu">
      <div class="hasil-foto kecil">
        ${k.gambar ? `<img src="${k.gambar}" alt="${k.nama}" loading="lazy">` : ""}
        <span class="dilihat">⚡ Promo Ngebut</span>
      </div>
      <div class="hasil-isi">
        <p class="hasil-badge"><span class="badge-umum">${k.tersedia && stokProduk(k) > 0 ? "Tersedia" : "Tidak tersedia"}</span> <span class="badge-umum">${labelStok(k)}</span>
          <span class="rating">★ 4.9</span></p>
        <h3>${k.nama} ${k.vendor}</h3>
        <p class="hasil-area">${k.wilayah}</p>
        <p class="muted">${k.spek} · Lensa kit · Baterai · Memori</p>
        <p class="diskon">⚡ Diskon ${rupiah(k.hargaCoret - k.harga)} <span class="old-price">${rupiah(k.hargaCoret)}</span></p>
        <p class="hasil-harga">${rupiah(k.harga)} <small>(per hari)</small></p>
        <div class="btn-row">
          <button class="detail-link" type="button" data-detail="${k.id}">Lihat Detail</button>
          <button class="primary-btn" type="button" data-booking="${k.id}">Booking</button>
        </div>
      </div>
    </article>`).join("");
  document.querySelectorAll("#unggulan-grid [data-detail]").forEach((b) => (b.onclick = () => bukaDetail(b.dataset.detail)));
  document.querySelectorAll("#unggulan-grid [data-booking]").forEach((b) => (b.onclick = () => mintaBooking(b.dataset.booking)));
}
function bukaUnggulan() {
  tampilHalaman("unggulan");
  renderUnggulan();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
document.querySelectorAll("[data-filter-unggulan]").forEach((chip) => chip.onclick = () => {
  document.querySelectorAll("[data-filter-unggulan]").forEach((c) => c.classList.remove("active"));
  chip.classList.add("active");
  filterUnggulan = chip.dataset.filterUnggulan;
  renderUnggulan();
});

// ---------- Pusat Bantuan ----------
const BANTUAN = [
  { tab: "pelanggan", ikon: "📷", kategori: "Produk dan Fitur untuk Pelanggan", tanya: "Kenapa saya tidak bisa booking kamera?", jawab: "Booking hanya untuk yang sudah daftar dan login. Klik Masuk, daftar sebagai Pelanggan, lalu booking kamera yang kamu pilih. Setelah login kamu kembali ke form booking kamera itu." },
  { tab: "umum", ikon: "🛡️", kategori: "Kebijakan dan Panduan", tanya: "Kebijakan Privasi KeepCam", jawab: "KeepCam tidak menyimpan KTP, KTM, atau paspor. Verifikasi identitas, pelunasan, serah terima, dan pengembalian dilakukan langsung di toko vendor." },
  { tab: "pelanggan", ikon: "👤", kategori: "Akun Pelanggan", tanya: "Saya lupa kata sandi akun pelanggan, apa yang harus saya lakukan?", jawab: "Hubungi vendor atau admin KeepCam dengan email yang terdaftar untuk dibantu mengatur ulang kata sandi. Jangan bagikan kata sandimu ke siapa pun." },
  { tab: "vendor", ikon: "👤", kategori: "Akun Vendor", tanya: "Saya lupa kata sandi akun vendor, apa yang harus saya lakukan?", jawab: "Hubungi admin KeepCam dengan email dan nama toko yang terdaftar untuk dibantu mengatur ulang kata sandi akun vendor kamu." },
  { tab: "umum", ikon: "📖", kategori: "Panduan Keamanan", tanya: "Bagaimana agar transaksi saya aman di KeepCam?", jawab: "Bayar DP manual 50% hanya ke rekening vendor yang tertera, simpan bukti transfer, dan tunggu vendor mengonfirmasi DP di dasbor. Serah terima kamera di toko vendor." },
  { tab: "umum", ikon: "📄", kategori: "Syarat dan Ketentuan", tanya: "Syarat dan Ketentuan Umum", jawab: "Wilayah tahap pertama DIY: Kota Yogyakarta, Sleman, Bantul, Kulon Progo, dan Gunungkidul. Voucher MULAISEWA memotong Rp35.000. Pembatalan dan refund mengikuti ketentuan vendor, termasuk promo Sewa Aman Bisa Refund." },
  { tab: "vendor", ikon: "🏪", kategori: "Produk dan Fitur untuk Vendor", tanya: "Bagaimana cara menambahkan kamera dan lensa di dasbor?", jawab: "Login sebagai Vendor, buka Dasbor Vendor, lalu isi form Tambah kamera atau Tambah lensa / aksesori. Barang langsung tampil di katalog dan halaman Lensa & Aksesori." },
  { tab: "pelanggan", ikon: "🎟️", kategori: "Promo untuk Pelanggan", tanya: "Bagaimana cara memakai voucher MULAISEWA?", jawab: "Saat booking, isi kode voucher MULAISEWA untuk potongan Rp35.000. Kamu harus login dulu sebelum booking dan memakai voucher." }
];
let tabBantuan = "semua";
function renderBantuan() {
  const q = ($("#cari-bantuan")?.value || "").toLowerCase();
  const daftar = BANTUAN.filter((b) =>
    (tabBantuan === "semua" || b.tab === tabBantuan) &&
    (b.kategori + " " + b.tanya + " " + b.jawab).toLowerCase().includes(q));
  $("#bantuan-grid").innerHTML = daftar.map((b, i) => `
    <article class="bantuan-item">
      <span class="bantuan-ikon">${b.ikon}</span>
      <div>
        <p class="bantuan-kategori-teks">${b.kategori}</p>
        <h3>${b.tanya}</h3>
        <p class="bantuan-jawab" id="jawab-${i}" hidden>${b.jawab}</p>
        <button class="bantuan-selengkapnya" type="button" data-jawab="${i}">Selengkapnya</button>
      </div>
    </article>`).join("") || "<p>Tidak ada bantuan yang cocok. Coba kata lain.</p>";
  document.querySelectorAll("[data-jawab]").forEach((btn) => btn.onclick = () => {
    const el = document.getElementById("jawab-" + btn.dataset.jawab);
    el.hidden = !el.hidden;
    btn.textContent = el.hidden ? "Selengkapnya" : "Tutup";
  });
}
document.querySelectorAll("[data-tab-bantuan]").forEach((el) => el.onclick = (e) => {
  e.preventDefault();
  tabBantuan = el.dataset.tabBantuan;
  document.querySelectorAll(".bantuan-tabs [data-tab-bantuan]").forEach((c) =>
    c.classList.toggle("active", c.dataset.tabBantuan === tabBantuan));
  renderBantuan();
  document.querySelector(".bantuan-judul2")?.scrollIntoView({ behavior: "smooth" });
});
$("#form-bantuan").onsubmit = (e) => { e.preventDefault(); renderBantuan(); };
$("#cari-bantuan").addEventListener("input", renderBantuan);
renderBantuan();

document.querySelectorAll("[data-syarat]").forEach((btn) => btn.onclick = () => {
  const detail = btn.nextElementSibling;
  detail.hidden = !detail.hidden;
});

// ---------- Halaman Profil ala Mamikos ----------
function bukaProfil(tab = null) {
  if (!tab) tab = akun()?.peran === "vendor" ? "pengaturan" : "kamera-saya";
  const u = akun(); if (!u) { bukaAuth("masuk"); return; }
  const milik = bookings.filter((b) => b.email === sesi);
  const lengkap = [u.nama, u.email, u.sandi, u.peran, u.toko || "pelanggan"].filter(Boolean).length;
  const persen = Math.round((lengkap / 5) * 100);
  $("#profil-kartu").innerHTML = `
    <div class="profil-nama"><span class="avatar besar">${(u.nama || u.email).trim().charAt(0).toUpperCase()}</span>
    <h2>${u.nama}</h2><span class="profil-panah">›</span></div>
    <div class="profil-bar"><i style="width:${persen}%"></i></div>
    <p class="profil-lengkap"><strong>${persen}%</strong><span>${lengkap} / 5 data profil terisi</span></p>
    <p>Profil yang lengkap bisa membantu kami memberikan rekomendasi yang lebih akurat.</p>
    <p class="muted">${u.email} · ${u.peran === "vendor" ? "Vendor Kamera · " + u.toko : "Pelanggan Kamera"}</p>`;
  document.querySelectorAll("[data-profil]").forEach((a) =>
    a.classList.toggle("aktif", a.dataset.profil === tab));
  const rekomendasi = semuaKamera().slice(0, 2).map((k) => `
    <article class="hasil-kartu">
      <div class="hasil-foto kecil">${k.gambar ? `<img src="${k.gambar}" alt="${k.nama}" loading="lazy">` : ""}</div>
      <div class="hasil-isi">
        <div class="hasil-badge"><span class="badge-tersedia">${stokProduk(k) > 0 ? "Tersedia" : "Habis"}</span><span class="badge-umum">${labelStok(k)}</span><span class="rating">★ 4.9</span></div>
        <h3>${k.nama} ${k.wilayah}</h3>
        <p class="muted">${k.spek}</p>
        <p class="hasil-harga">${rupiah(k.harga)}<small>/hari</small></p>
        <div class="btn-row"><button class="detail-link" data-profil-detail="${k.id}">Detail</button>
        <button class="primary-btn" data-profil-booking="${k.id}">Booking</button></div>
      </div>
    </article>`).join("");
  const daftarBooking = milik.length ? milik.map((b) => `
    <article class="card" style="margin-bottom:14px"><h3>${b.kamera}</h3>
    <p>${b.vendor} · ${b.mulai} s.d. ${b.selesai}</p>
    <p>Total <strong>${rupiah(b.total)}</strong> · DP <strong>${rupiah(b.dp)}</strong>${b.metodeBayar ? " · Bayar via " + b.metodeBayar : ""}</p>
    <span class="badge">${b.status}</span></article>`).join("")
    : "<p>Belum ada data di sini.</p>";
  const panel = {
    "kamera-saya": `<h2>Kamera Saya</h2>
      ${milik.length ? daftarBooking : `<h3 class="profil-besar">Kamu belum menyewa kamera</h3>
      <p>Yuk, sewa di KeepCam atau masukkan kode dari vendor untuk aktifkan halaman ini! Coba cara sewa kamera modern dengan manfaat berikut ini.</p>
      <p class="manfaat">🧾 <strong>Tagihan dan booking sewa tercatat rapi</strong></p>
      <p class="manfaat">💵 <strong>KeepCam menjaga keamanan transaksi</strong></p>
      <p class="manfaat">🪙 <strong>DP manual 50%, pelunasan di toko vendor</strong></p>`}
      <button class="btn btn-block profil-cta" id="profil-mulai" type="button">Mulai cari dan sewa kamera</button>
      <button class="btn btn-outline btn-block profil-cta" id="profil-kode" type="button">Masukkan kode dari vendor</button>
      <h3 class="profil-rekomendasi">Rekomendasi kamera buat kamu</h3>
      <div class="grid grid-2">${rekomendasi}</div>`,
    "pengajuan": `<h2>Riwayat Pengajuan Sewa</h2>${daftarBooking}`,
    "riwayat": `<h2>Riwayat Booking</h2>${daftarBooking}`,
    "transaksi": `<h2>Riwayat Transaksi</h2>${milik.length ? milik.map((b) =>
      `<p>DP ${b.kamera}: <strong>${rupiah(b.dp)}</strong> · ${b.status}</p>`).join("") : "<p>Belum ada transaksi.</p>"}`,
    "poin": `<h2>Poin Saya</h2><p class="profil-besar">🪙 0 KeepPoin</p><p>Poin diskon sewa kamera. Yuk, kumpulin dari booking pertamamu!</p>`,
    "voucher": `<h2>Voucher Saya</h2><p class="voucher-kode">Kode Voucher: <strong>MULAISEWA</strong></p>
      <p>Diskon Rp35.000 untuk sewa pertamamu. Pakai saat booking.</p>
      <button class="btn" id="profil-pakai-voucher" type="button">Pakai Voucher</button>`,
    "verifikasi": `<h2>Verifikasi Akun</h2><p>Email <strong>${u.email}</strong> terdaftar sebagai ${u.peran === "vendor" ? "Vendor Kamera" : "Pelanggan Kamera"}.</p>
      <p>KeepCam tidak menyimpan KTP, KTM, atau paspor. Verifikasi identitas dilakukan langsung di toko vendor saat serah terima.</p>`,
    "pengaturan": `<h2>Pengaturan</h2>
      <form id="form-pengaturan" class="card">
        <label>Nama <input id="atur-nama" value="${u.nama}"></label>
        ${u.peran === "vendor" ? `<label>Nama toko <input id="atur-toko" value="${u.toko}"></label>` : ""}
        <button class="btn" type="submit">Simpan</button>
      </form>`
  };
  $("#profil-panel").innerHTML = panel[tab] || panel["kamera-saya"];
  tampilHalaman("profil");
  const mulai = $("#profil-mulai"); if (mulai) mulai.onclick = () => { filterCari = "semua"; bukaHasilCari(); };
  const kode = $("#profil-kode"); if (kode) kode.onclick = () => {
    const k = prompt("Masukkan kode dari vendor:");
    if (k) toast("Kode " + k + " diterima. Vendor akan mengonfirmasi booking kamu.");
  };
  const pakai = $("#profil-pakai-voucher"); if (pakai) pakai.onclick = () => { filterCari = "promo"; bukaHasilCari(); };
  document.querySelectorAll("[data-profil-detail]").forEach((b) => b.onclick = () => bukaDetail(b.dataset.profilDetail));
  document.querySelectorAll("[data-profil-booking]").forEach((b) => b.onclick = () => mintaBooking(b.dataset.profilBooking));
  const formAtur = $("#form-pengaturan");
  if (formAtur) formAtur.onsubmit = (e) => {
    e.preventDefault();
    u.nama = $("#atur-nama").value.trim() || u.nama;
    const toko = $("#atur-toko"); if (toko) u.toko = toko.value.trim() || u.toko;
    simpan("keepcam_pengguna", pengguna); renderAuthArea(); bukaProfil("pengaturan");
    toast("Pengaturan disimpan.");
  };
}
document.querySelectorAll("[data-profil]").forEach((a) => a.onclick = (e) => { e.preventDefault(); bukaProfil(a.dataset.profil); });
$("#profil-logout").onclick = (e) => {
  e.preventDefault(); sesi = null; simpan("keepcam_sesi", null);
  renderAuthArea(); tampilHalaman("beranda"); toast("Kamu sudah logout. Sampai jumpa!");
};

document.querySelectorAll("[data-paket]").forEach((b) => b.onclick = () => {
  const paket = b.dataset.paket;
  if (akun()?.peran === "vendor") {
    akun().paket = paket; simpan("keepcam_pengguna", pengguna);
    toast("Paket " + paket + " aktif untuk toko kamu.");
    bukaDasbor();
  } else if (paket === "Gratis") bukaDaftarVendor();
  else { toast("Daftar sebagai vendor dulu, lalu pilih paket " + paket + "."); bukaDaftarVendor(); }
});

// ---------- Nav setelah login ala Mamikos ----------
$("#nav-favorit").onclick = (e) => { e.preventDefault(); toast("Favorit: kamera yang kamu bandingkan ada di katalog. Centang Bandingkan untuk menyimpannya di sini."); tampilHalaman("beranda"); };
$("#nav-chat").onclick = (e) => { e.preventDefault(); toast("Chat dengan vendor: hubungi vendor langsung dari halaman Detail kamera."); };
$("#nav-notifikasi").onclick = (e) => {
  e.preventDefault();
  const milik = bookings.filter((b) => b.email === sesi || b.vendor === akun()?.toko);
  toast(milik.length ? `Ada ${milik.length} booking. Status terakhir: ${milik[milik.length - 1].status}.` : "Belum ada notifikasi.");
};
const menuLainnya = $("#menu-lainnya"), dropdownLainnya = $("#dropdown-lainnya");
menuLainnya.onclick = (e) => { e.preventDefault(); dropdownLainnya.classList.toggle("buka"); };
$("#lain-profil").onclick = (e) => { e.preventDefault(); dropdownLainnya.classList.remove("buka"); bukaProfil(); };
$("#lain-booking").onclick = (e) => { e.preventDefault(); dropdownLainnya.classList.remove("buka"); bukaBookingSaya(); };
$("#lain-dasbor").onclick = (e) => { e.preventDefault(); dropdownLainnya.classList.remove("buka"); bukaDasbor(); };
$("#lain-keluar").onclick = (e) => {
  e.preventDefault(); dropdownLainnya.classList.remove("buka");
  sesi = null; simpan("keepcam_sesi", null); renderAuthArea(); tampilHalaman("beranda"); toast("Sampai jumpa!");
};

// ---------- Navigasi ----------
document.querySelectorAll("[data-nav]").forEach((a) => (a.onclick = (e) => {
  e.preventDefault();
  if (a.dataset.nav === "beranda" && akun()?.peran === "vendor" && !window.__pratinjauToko) { bukaDasbor(); return; }
  tampilHalaman(a.dataset.nav);
  if (a.dataset.scroll) document.getElementById(a.dataset.scroll)?.scrollIntoView({ behavior: "smooth" });
}));
const bsMobile = $("#nav-booking-saya-mobile");
if (bsMobile) bsMobile.onclick = (e) => { e.preventDefault(); wajibLogin(bukaBookingSaya); };
const bsFooter = $("#nav-booking-saya-footer");
if (bsFooter) bsFooter.onclick = (e) => { e.preventDefault(); wajibLogin(bukaBookingSaya); };
document.querySelectorAll("[data-pakai-voucher]").forEach((b) => (b.onclick = () =>
  wajibLogin(() => toast("Voucher MULAISEWA siap dipakai saat booking."))));

document.querySelectorAll("[data-vendor-nav]").forEach((a) => a.onclick = (e) => {
  e.preventDefault();
  window.__pratinjauToko = false;
  if (a.dataset.vendorNav === "vendor-produk") { bukaProdukSaya(); return; }
  bukaDasbor();
  const target = a.dataset.vendorNav;
  if (target !== "dasbor") setTimeout(() => document.getElementById(target)?.scrollIntoView({ behavior: "smooth" }), 60);
});

// Menu seluler, kategori, kota, area, promo, pencarian (dari desain Canva)
const menuButton = $("#menu-button"), mobileNav = $("#mobile-navigation");
menuButton.onclick = () => {
  const open = mobileNav.classList.toggle("open");
  menuButton.setAttribute("aria-expanded", String(open));
};
mobileNav.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => mobileNav.classList.remove("open")));
document.querySelectorAll(".category-chip").forEach((chip) => chip.onclick = () => {
  document.querySelectorAll(".category-chip").forEach((c) => { c.classList.remove("active"); c.setAttribute("aria-pressed", "false"); });
  chip.classList.add("active"); chip.setAttribute("aria-pressed", "true");
  const kat = chip.textContent.trim();
  $("#search-message").textContent = "Kategori " + kat + " dipilih.";
  if (kat === "Kamera") { filterCari = "semua"; bukaHasilCari(); }
  else { kategoriAksesori = kat; bukaAksesori();
    document.querySelectorAll("[data-kategori-aksesori]").forEach((c) =>
      c.classList.toggle("active", c.dataset.kategoriAksesori === kat)); }
});
document.querySelectorAll(".city-chip").forEach((chip) => chip.onclick = () => {
  document.querySelectorAll(".city-chip").forEach((c) => { c.classList.remove("active"); c.setAttribute("aria-pressed", "false"); });
  chip.classList.add("active"); chip.setAttribute("aria-pressed", "true");
  filterKota = chip.textContent.trim();
  renderKatalog();
});
document.querySelectorAll("[data-area]").forEach((a) => a.addEventListener("click", () => {
  filterKota = a.dataset.area;
  document.querySelectorAll(".city-chip").forEach((c) => c.classList.toggle("active", c.textContent.trim() === filterKota));
  renderKatalog();
}));
// Carousel promo muter tanpa habis: 1-2-3-1-2-3 terus,
// memakai salinan kartu terakhir di depan dan kartu pertama di belakang.
const promoTrack = $("#promo-cards");
const promoAsli = [...promoTrack.querySelectorAll(".promo-card")];
const klonDepan = promoAsli[promoAsli.length - 1].cloneNode(true);
const klonBelakang = promoAsli[0].cloneNode(true);
klonDepan.setAttribute("aria-hidden", "true");
klonBelakang.setAttribute("aria-hidden", "true");
promoTrack.prepend(klonDepan);
promoTrack.append(klonBelakang);
const promoCards = [...promoTrack.querySelectorAll(".promo-card")];
const dots = [...document.querySelectorAll(".dot")];
let posisiPromo = 1; // posisi di track, 1..3 kartu asli, 0 dan 4 salinan
let promoTimer = null;
let promoWrapTimer = null;
function gambarPromo(animasi = true) {
  // Jaga posisi tetap di rentang salinan, apa pun yang terjadi sebelumnya.
  // Tanpa ini, posisi bisa lari melewati kartu terakhir kalau transitionend
  // tidak terpicu, lalu tidak ada kartu yang is-current dan semua jadi pudar.
  if (posisiPromo >= promoCards.length) posisiPromo = 1;
  if (posisiPromo < 0) posisiPromo = promoAsli.length;
  promoCards.forEach((card, i) => card.classList.toggle("is-current", i === posisiPromo));
  const asli = (posisiPromo - 1 + promoAsli.length) % promoAsli.length;
  dots.forEach((dot, i) => dot.classList.toggle("active", i === asli));
  const kartu = promoCards[posisiPromo];
  const wadah = promoTrack.parentElement;
  if (!kartu || !wadah || wadah.clientWidth === 0) return;
  const geser = kartu.offsetLeft - (wadah.clientWidth - kartu.clientWidth) / 2;
  promoTrack.style.transition = animasi ? "" : "none";
  promoTrack.style.transform = `translateX(${-geser}px)`;
  if (!animasi) requestAnimationFrame(() => { promoTrack.style.transition = ""; });
}
function bungkusPromo() {
  if (posisiPromo === promoCards.length - 1) { posisiPromo = 1; gambarPromo(false); }
  if (posisiPromo === 0) { posisiPromo = promoAsli.length; gambarPromo(false); }
}
function showPromo(arah) {
  const wadah = promoTrack.parentElement;
  // Jangan maju saat beranda disembunyikan atau tab tidak aktif:
  // transisinya tidak jalan, transitionend tidak terpicu, dan posisi lari.
  if (document.hidden || !wadah || wadah.clientWidth === 0) return;
  posisiPromo += arah;
  if (posisiPromo > promoCards.length - 1) posisiPromo = 1;
  if (posisiPromo < 0) posisiPromo = promoAsli.length;
  gambarPromo(true);
  // Jaring pengaman kalau transitionend tetap tidak terpicu.
  clearTimeout(promoWrapTimer);
  promoWrapTimer = setTimeout(bungkusPromo, 900);
}
promoTrack.addEventListener("transitionend", (e) => {
  // Abaikan transisi kartu anak yang menggelembung ke track.
  if (e.target !== promoTrack || e.propertyName !== "transform") return;
  bungkusPromo();
});
function promoOtomatis() {
  clearInterval(promoTimer);
  promoTimer = setInterval(() => showPromo(1), 3500);
}
$("#promo-prev").onclick = () => { showPromo(-1); promoOtomatis(); };
$("#promo-next").onclick = () => { showPromo(1); promoOtomatis(); };
dots.forEach((dot, i) => dot.onclick = () => { posisiPromo = i + 1; gambarPromo(true); promoOtomatis(); });
window.addEventListener("resize", () => gambarPromo(false));
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) requestAnimationFrame(() => gambarPromo(false));
});
requestAnimationFrame(() => { gambarPromo(false); promoOtomatis(); carouselPromoSiap = true; });
$("#search-form").onsubmit = (e) => {
  e.preventDefault();
  renderKatalog();
  const jumlah = document.querySelectorAll("#katalog .listing-card").length;
  $("#search-message").textContent = jumlah
    ? jumlah + " pilihan sesuai pencarianmu ditampilkan di Promo Ngebut."
    : "Belum ada pilihan yang cocok. Coba nama kamera atau lokasi lainnya.";
  bukaHasilCari();
};
$("#search-input").addEventListener("input", renderKatalog);
let tahapWizard = 1, tahapIklan = 1, jenisIklan = "kamera", kodeOtp = "", otpTimer = null;
function tampilTahapWizard(tahap) {
  tahapWizard = tahap;
  document.querySelectorAll(".wizard-tahap").forEach((el) =>
    el.hidden = Number(el.dataset.tahap) !== tahap);
  window.scrollTo(0, 0);
}
function tampilTahapIklan(tahap) {
  tahapIklan = tahap;
  document.querySelectorAll(".iklan-tahap").forEach((el) =>
    el.hidden = Number(el.dataset.iklan) !== tahap);
  document.querySelectorAll("#iklan-langkah li").forEach((li, i) =>
    li.classList.toggle("aktif", i + 1 <= tahap));
  $("#ik-kembali").hidden = tahap === 1;
  $("#ik-lanjut").textContent = tahap === 3 ? "Terbitkan Iklan" : "Berikutnya";
  $("#ik-error").textContent = "";
  if (tahap === 3) {
    const fasilitas = [...document.querySelectorAll(".fasilitas-grid input:checked")].map((c) => c.value);
    $("#ik-ringkasan").innerHTML =
      `<p><strong>${$("#ik-nama").value}</strong> · ${rupiah(Number($("#ik-harga").value) || 0)}/hari</p>
       <p>${$("#ik-toko").value} · ${$("#ik-alamat").value}, ${$("#ik-wilayah").value}</p>
       ${fasilitas.length ? `<p>Fasilitas: ${fasilitas.join(", ")}</p>` : ""}`;
  }
  window.scrollTo(0, 0);
}
const bukaDaftarVendor = () => {
  if (akun()?.peran === "vendor") { bukaDasbor(); return; }
  tampilTahapWizard(1);
  tampilHalaman("daftar-vendor");
};
$("#form-daftar-vendor").onsubmit = (e) => {
  e.preventDefault();
  const nama = $("#wv-nama").value.trim(), hp = $("#wv-hp").value.trim();
  const email = $("#wv-email").value.trim().toLowerCase() || hp.replace(/\D/g, "") + "@keepcam.local";
  if (!nama || !hp) { $("#wv-error").textContent = "Nama lengkap dan nomor handphone wajib diisi."; return; }
  if ($("#wv-sandi").value.length < 8) { $("#wv-error").textContent = "Password minimal 8 karakter."; return; }
  if ($("#wv-sandi").value !== $("#wv-sandi2").value) { $("#wv-error").textContent = "Ulangi password tidak sama."; return; }
  if (!$("#wv-setuju").checked) { $("#wv-error").textContent = "Centang persetujuan Syarat dan Ketentuan dulu ya."; return; }
  if (pengguna.some((u) => u.email === email)) { $("#wv-error").textContent = "Akun ini sudah terdaftar, silakan masuk sebagai Vendor."; return; }
  pengguna.push({ nama, email, sandi: $("#wv-sandi").value, peran: "vendor",
    toko: "", kontak: hp, statusVerifikasi: "Menunggu verifikasi" });
  simpan("keepcam_pengguna", pengguna);
  sesi = email; simpan("keepcam_sesi", sesi); renderAuthArea();
  kodeOtp = String(Math.floor(1000 + Math.random() * 9000));
  $("#otp-nomor").textContent = "********" + hp.replace(/\D/g, "").slice(-4);
  $("#otp-demo").textContent = "Prototipe: kode demo kamu " + kodeOtp + " (di versi asli dikirim via WhatsApp).";
  document.querySelectorAll(".otp-kotak input").forEach((i) => i.value = "");
  let detik = 60;
  const tunggu = $("#otp-tunggu");
  clearInterval(otpTimer);
  const gambarTunggu = () => tunggu.innerHTML = detik > 0
    ? `Tunggu <strong>${detik} detik</strong> untuk kirim ulang kode.`
    : `<a href="#" id="otp-kirim-ulang">Kirim ulang kode</a>`;
  gambarTunggu();
  otpTimer = setInterval(() => { detik--; gambarTunggu(); if (detik <= 0) clearInterval(otpTimer); }, 1000);
  tampilTahapWizard(2);
  document.querySelector(".otp-kotak input").focus();
};
document.querySelectorAll(".otp-kotak input").forEach((input, i, semua) => {
  input.oninput = () => { input.value = input.value.replace(/\D/g, ""); if (input.value && semua[i + 1]) semua[i + 1].focus(); };
});
$("#otp-kembali").onclick = () => tampilTahapWizard(1);
$("#otp-verifikasi").onclick = () => {
  const isi = [...document.querySelectorAll(".otp-kotak input")].map((i) => i.value).join("");
  if (isi !== kodeOtp) { $("#otp-error").textContent = "Kode verifikasi salah, periksa lagi ya."; return; }
  clearInterval(otpTimer);
  const u = akun(); if (u) { u.statusVerifikasi = "Terverifikasi"; simpan("keepcam_pengguna", pengguna); }
  tampilTahapWizard(3);
};
document.querySelectorAll("[data-jenis]").forEach((b) => b.onclick = () => {
  jenisIklan = b.dataset.jenis;
  document.querySelectorAll("[data-jenis]").forEach((x) => x.classList.toggle("aktif", x === b));
  $("#buat-iklan").textContent = jenisIklan === "kamera" ? "Buat Iklan Kamera" : "Buat Iklan Lensa & Aksesori";
});
$("#buat-iklan").onclick = () => {
  $("#iklan-judul").textContent = jenisIklan === "kamera" ? "Tambah Iklan Kamera" : "Tambah Iklan Lensa & Aksesori";
  document.querySelectorAll("#iklan-langkah li")[1].childNodes[1].textContent =
    jenisIklan === "kamera" ? " Unit Kamera" : " Unit Aksesori";
  $("#ik-nama-label").firstChild.textContent = jenisIklan === "kamera" ? "Nama Kamera " : "Nama Barang ";
  $("#ik-kategori-wrap").hidden = jenisIklan !== "aksesori";
  tampilTahapWizard(4); tampilTahapIklan(1);
};
$("#iklan-kembali").onclick = () => tampilTahapWizard(3);
$("#ik-cari-alamat").onclick = () => { $("#peta-toko").hidden = false; };
$("#ik-patokan").oninput = (e) => $("#ik-patokan-angka").textContent = e.target.value.length + " / 500";
$("#ik-kembali").onclick = () => tampilTahapIklan(Math.max(1, tahapIklan - 1));
$("#form-iklan").onsubmit = (e) => {
  e.preventDefault();
  const wajib = tahapIklan === 1 ? ["ik-toko", "ik-alamat"] : tahapIklan === 2 ? ["ik-nama", "ik-harga"] : [];
  const kosong = wajib.find((id) => !document.getElementById(id).value.trim());
  if (kosong) { $("#ik-error").textContent = "Lengkapi dulu kolom yang wajib diisi."; document.getElementById(kosong).focus(); return; }
  if (tahapIklan < 3) { tampilTahapIklan(tahapIklan + 1); return; }
  const u = akun();
  u.toko = $("#ik-toko").value.trim(); u.alamat = $("#ik-alamat").value.trim();
  u.wilayah = $("#ik-wilayah").value; u.jam = $("#ik-jam").value.trim();
  simpan("keepcam_pengguna", pengguna);
  const fasilitas = [...document.querySelectorAll(".fasilitas-grid input:checked")].map((c) => c.value);
  const barang = {
    id: (jenisIklan === "kamera" ? "v" : "a") + Date.now(), pemilik: sesi,
    nama: $("#ik-nama").value.trim(), harga: Number($("#ik-harga").value),
    vendor: u.toko, wilayah: u.wilayah, alamat: u.alamat,
    spek: [$("#ik-spek").value.trim(), fasilitas.join(", ")].filter(Boolean).join(" · ") || "-",
    tersedia: true, gambar: $("#ik-foto").value.trim() ||
      "https://images.pexels.com/photos/37202132/pexels-photo-37202132.jpeg?auto=compress&cs=tinysrgb&w=900",
  };
  if (jenisIklan === "kamera") { kameraVendor.push(barang); simpan("keepcam_kamera_vendor", kameraVendor); renderKatalog(); }
  else { barang.kategori = $("#ik-kategori").value; aksesoriVendor.push(barang); simpan("keepcam_aksesori_vendor", aksesoriVendor); }
  toast("Iklan berhasil diterbitkan!");
  bukaDasbor();
};
$("#btn-daftar-toko").onclick = bukaDaftarVendor;
$("#nav-promosi-mobile").onclick = (e) => { e.preventDefault(); if (akun()?.peran === "vendor") { bukaDasbor(); setTimeout(() => document.querySelector("#vendor-pertumbuhan")?.scrollIntoView({ behavior: "smooth" }), 80); } else bukaDaftarVendor(); };
// Menu dropdown Cari Apa?
const menuCariApa = $("#menu-cari-apa");
const dropdownCariApa = $("#dropdown-cari-apa");
menuCariApa.onclick = (e) => {
  e.preventDefault();
  const buka = dropdownCariApa.classList.toggle("buka");
  menuCariApa.setAttribute("aria-expanded", String(buka));
};
document.addEventListener("click", (e) => {
  if (!e.target.closest(".dropdown")) dropdownCariApa.classList.remove("buka");
});
document.querySelectorAll("[data-menu]").forEach((a) => a.onclick = (e) => {
  e.preventDefault();
  dropdownCariApa.classList.remove("buka");
  if (a.dataset.menu === "lensa") { bukaAksesori(); return; }
  tampilHalaman("beranda");
  const tujuan = {
    "kamera": "promo-ngebut",
    "promo-ngebut": "promo-ngebut",
    "vendor-andalan": "pemilik-toko",
    "lensa": "promo-ngebut",
    "paket-konten": "kamera-baru"
  }[a.dataset.menu];
  if (a.dataset.menu === "promo-ngebut") { bukaUnggulan(); return; }
  if (a.dataset.menu === "kamera") {
    filterCari = "semua";
    bukaHasilCari();
    return;
  }
  if (a.dataset.menu === "kamera-lama") {
    filterKota = "Semua";
    document.querySelectorAll(".city-chip").forEach((c) => c.classList.toggle("active", c.textContent.trim() === "Semua"));
    renderKatalog();
  }
  if (a.dataset.menu === "lensa") { bukaAksesori(); return; }
  document.getElementById(tujuan)?.scrollIntoView({ behavior: "smooth" });
});
if (window.lucide) lucide.createIcons();

renderAuthArea();
if (akun()?.peran === "vendor") bukaDasbor();
renderKatalog();


/* Vanta.js NET: dimuat belakangan saat browser santai, berhenti di luar layar */
(function initVantaHero() {
  const hero = document.getElementById("vanta-hero");
  if (!hero) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let effect = null;
  let loading = false;
  let heroVisible = true;
  const isMobile = window.matchMedia("(max-width: 760px)").matches;
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }
  async function start() {
    if (effect || loading || !heroVisible || document.hidden) return;
    loading = true;
    try {
      if (!window.THREE) await loadScript("https://cdn.jsdelivr.net/npm/three@0.134.0/build/three.min.js");
      if (!window.VANTA || !window.VANTA.NET) {
        await loadScript("https://cdn.jsdelivr.net/npm/vanta@0.5.24/dist/vanta.net.min.js");
      }
      if (!heroVisible || document.hidden || effect) return;
      effect = window.VANTA.NET({
        el: hero,
        mouseControls: true,
        touchControls: true,
        gyroControls: false,
        minHeight: 200,
        minWidth: 200,
        scale: 1,
        scaleMobile: 0.7,
        color: 0xf97316,
        backgroundColor: 0xffffff,
        points: isMobile ? 6 : 9,
        maxDistance: 20,
        spacing: 20,
        showDots: true
      });
    } catch (error) {
      console.warn("Vanta hero tidak jalan:", error);
    } finally {
      loading = false;
    }
  }
  function stop() {
    if (effect && effect.destroy) effect.destroy();
    effect = null;
  }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      heroVisible = entries[0].isIntersecting;
      if (heroVisible) start(); else stop();
    }, { threshold: 0.05 }).observe(hero);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop(); else start();
  });
  if ("requestIdleCallback" in window) {
    requestIdleCallback(start, { timeout: 2500 });
  } else {
    window.addEventListener("load", () => setTimeout(start, 600));
  }
})();

/* Download App: pasang KeepCam di layar utama (PWA, sama seperti aplikasi Ku) */
(function initInstallApp() {
  let installPrompt = null;
  const modal = document.getElementById("modal-install");
  const note = document.getElementById("install-note");
  const isInstalled = () =>
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    window.matchMedia("(display-mode: minimal-ui)").matches ||
    window.navigator.standalone === true;
  function hideDownloadLinks() {
    document.querySelectorAll(".download-app-link").forEach((link) => { link.hidden = true; });
  }
  if (isInstalled()) hideDownloadLinks();
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event;
  });
  window.addEventListener("appinstalled", () => {
    hideDownloadLinks();
    if (modal) modal.hidden = true;
  });
  async function startInstall() {
    if (installPrompt) {
      installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      installPrompt = null;
      if (choice && choice.outcome === "accepted") {
        if (note) note.textContent = "KeepCam sedang dipasang. Cek ikonnya di layar utama HP-mu.";
      } else if (note) {
        note.textContent = "Pemasangan dibatalkan. Kamu bisa pasang kapan saja lewat menu browser.";
      }
      return;
    }
    if (note) {
      note.textContent = "Tombol pasang otomatis belum tersedia di browser ini. Ikuti langkah manual di atas ya.";
    }
  }
  document.querySelectorAll(".download-app-link").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      if (isInstalled()) { hideDownloadLinks(); return; }
      if (modal) modal.hidden = false;
      if (installPrompt) startInstall();
    });
  });
  document.getElementById("install-now")?.addEventListener("click", startInstall);
  document.getElementById("install-close")?.addEventListener("click", () => { if (modal) modal.hidden = true; });
  modal?.addEventListener("click", (event) => { if (event.target === modal) modal.hidden = true; });
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();


/* Tombol Peta: peta kota Yogyakarta + titik-titik penyewaan (Leaflet + OpenStreetMap) */
(function initPetaKota() {
  const modal = document.getElementById("modal-peta");
  const status = document.getElementById("peta-status");
  if (!modal) return;
  const KOORD_ID = {
    r50: [-7.7929, 110.3658],   // Malioboro, Kota Yogyakarta
    a6400: [-7.7710, 110.3770], // Jl. Kaliurang dekat UGM, Sleman
    xt30: [-7.8870, 110.3290],  // Jl. Parangtritis, Bantul
    m50: [-7.8005, 110.3595]    // selatan Malioboro, Kota Yogyakarta
  };
  const KOORD_WILAYAH = {
    "Kota Yogyakarta": [-7.7956, 110.3695],
    "Sleman": [-7.7167, 110.3550],
    "Bantul": [-7.8881, 110.3286],
    "Kulon Progo": [-7.8260, 110.1650],
    "Gunungkidul": [-7.9830, 110.6000]
  };
  let map = null;
  let markers = [];
  let lokasiMarker = null;
  function koordKamera(k, i) {
    if (KOORD_ID[k.id]) return KOORD_ID[k.id];
    const dasar = KOORD_WILAYAH[k.wilayah] || KOORD_WILAYAH["Kota Yogyakarta"];
    const geser = ((i % 5) - 2) * 0.006;
    return [dasar[0] + geser, dasar[1] + geser * 1.4];
  }
  function muatAset(tag, attrs) {
    return new Promise((resolve, reject) => {
      const el = document.createElement(tag);
      Object.assign(el, attrs);
      el.onload = resolve;
      el.onerror = reject;
      document.head.appendChild(el);
    });
  }
  async function bukaPeta() {
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    try {
      if (!window.L) {
        if (status) status.textContent = "Memuat peta…";
        await muatAset("link", { rel: "stylesheet", href: "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css" });
        await muatAset("script", { src: "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js" });
      }
      if (!map) {
        map = L.map("peta-kota", { scrollWheelZoom: true }).setView([-7.82, 110.36], 11);
        L.tileLayer("https://tile.openstreetmap.de/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap'
        }).addTo(map);
      }
      markers.forEach((m) => m.remove());
      markers = [];
      const kamera = semuaKamera();
      const titik = [];
      kamera.forEach((k, i) => {
        const koord = koordKamera(k, i);
        titik.push(koord);
        const ikon = L.divIcon({
          className: "",
          html: `<div class="pin-harga">📷 ${rupiah(k.harga)}</div>`,
          iconSize: null,
          iconAnchor: [44, 34]
        });
        const marker = L.marker(koord, { icon: ikon }).addTo(map);
        marker.bindPopup(`
          <div class="peta-popup">
            ${k.gambar ? `<img src="${k.gambar}" alt="${k.nama}">` : ""}
            <h3>${k.nama}</h3>
            <p>🏪 ${k.vendor}</p>
            <p>📍 ${k.alamat || k.wilayah}</p>
            <p class="harga">${rupiah(k.harga)}<span class="muted">/hari</span></p>
            <button type="button" data-peta-detail="${k.id}">Lihat Detail</button>
          </div>`);
        markers.push(marker);
      });
      setTimeout(() => {
        map.invalidateSize();
        if (titik.length) map.fitBounds(titik, { padding: [50, 50] });
      }, 80);
      if (status) status.textContent = kamera.length + " titik penyewaan di peta";
    } catch (error) {
      if (status) status.textContent = "Peta gagal dimuat. Cek koneksi internet lalu coba lagi.";
    }
  }
  function tutupPeta() {
    modal.hidden = true;
    document.body.style.overflow = "";
  }
  window.bukaPetaKota = bukaPeta;
  const btnPeta = document.getElementById("btn-peta");
  if (btnPeta) btnPeta.onclick = bukaPeta;
  document.getElementById("peta-close")?.addEventListener("click", tutupPeta);
  document.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-peta-detail]");
    if (btn) {
      tutupPeta();
      bukaDetail(btn.dataset.petaDetail);
    }
  });
  document.getElementById("peta-lokasi")?.addEventListener("click", () => {
    if (!navigator.geolocation) {
      if (status) status.textContent = "Browser ini tidak mendukung lokasi.";
      return;
    }
    if (status) status.textContent = "Mencari lokasimu…";
    navigator.geolocation.getCurrentPosition((pos) => {
      const koord = [pos.coords.latitude, pos.coords.longitude];
      if (map) {
        if (lokasiMarker) lokasiMarker.remove();
        lokasiMarker = L.circleMarker(koord, { radius: 9, color: "#2563eb", fillColor: "#3b82f6", fillOpacity: 0.9 })
          .addTo(map).bindPopup("Kamu di sini").openPopup();
        map.setView(koord, 13);
      }
      if (status) status.textContent = "Lokasi ditemukan, titik biru itu kamu.";
    }, () => {
      if (status) status.textContent = "Izin lokasi ditolak. Titik penyewaan tetap bisa dilihat.";
    });
  });
})();


/* Proses pembayaran DP: pilih metode -> detail -> proses -> sukses */
let bayarTimer = null;
function bukaPembayaran(bookingId) {
  const b = bookings.find((x) => x.id === bookingId);
  const modal = document.getElementById("modal-bayar");
  if (!b || !modal) return;
  const sisa = b.total - b.dp;
  const isi = document.getElementById("bayar-isi");
  let metode = "qris";
  let langkah = 1;
  const METODE = {
    qris: { ikon: "▦", nama: "QRIS", ket: "Scan pakai e-wallet / m-banking apa saja" },
    bca: { ikon: "🏦", nama: "Transfer BCA", ket: "Virtual Account BCA" },
    bri: { ikon: "🏦", nama: "Transfer BRI", ket: "Virtual Account BRI" },
    mandiri: { ikon: "🏦", nama: "Transfer Mandiri", ket: "Virtual Account Mandiri" },
    dana: { ikon: "💙", nama: "DANA", ket: "Bayar pakai saldo DANA" },
    ovo: { ikon: "💜", nama: "OVO", ket: "Bayar pakai saldo OVO" },
    gopay: { ikon: "💚", nama: "GoPay", ket: "Bayar pakai saldo GoPay" },
    tunai: { ikon: "💵", nama: "Bayar di Toko", ket: "DP tunai saat ambil kamera" }
  };
  const NOMOR = {
    bca: "8801234567890123", bri: "2621234567890123", mandiri: "7001234567890123",
    dana: "081234567890", ovo: "081234567890", gopay: "081234567890"
  };
  function detailMetode() {
    if (metode === "qris") {
      const data = encodeURIComponent(`KeepCam DP ${b.id} ${b.kamera} ${rupiah(b.dp)} ${b.vendor}`);
      return `<div class="qris-box">
        <strong>QRIS · ${b.vendor}</strong><br>
        <img src="https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${data}" alt="Kode QRIS pembayaran DP KeepCam">
        <div class="bayar-dp">${rupiah(b.dp)}</div>
        <small class="muted">Scan kode ini pakai DANA, OVO, GoPay, atau m-banking. Nominal sudah termasuk DP 50%.</small>
        <button class="btn btn-outline" type="button" id="unduh-qris" style="margin-top:12px">⬇ Download QRIS</button>
      </div>`;
    }
    if (metode === "tunai") {
      return `<div class="bayar-rincian">Datang ke <strong>${b.vendor}</strong> pada ${b.mulai}, sebutkan kode booking <strong>${b.id}</strong>, lalu bayar DP <strong>${rupiah(b.dp)}</strong> tunai di kasir. Sisa ${rupiah(sisa)} dilunasi sekalian saat ambil kamera.</div>`;
    }
    const label = metode === "dana" || metode === "ovo" || metode === "gopay"
      ? "Nomor " + METODE[metode].nama + " tujuan"
      : "Nomor Virtual Account " + METODE[metode].nama.replace("Transfer ", "");
    return `<p><strong>${label}:</strong></p>
      <div class="rekening">
        <span><strong id="no-tujuan">${NOMOR[metode]}</strong><br><small>a.n. ${b.vendor} · KeepCam</small></span>
        <button class="btn btn-outline" type="button" id="salin-tujuan">Salin</button>
      </div>
      <ol class="bayar-langkah">
        <li>Buka aplikasi ${METODE[metode].nama.replace("Transfer ", "")} kamu.</li>
        <li>Transfer tepat <strong>${rupiah(b.dp)}</strong> ke nomor di atas.</li>
        <li>Kembali ke sini dan tekan <strong>Bayar Sekarang</strong>.</li>
      </ol>`;
  }
  function indikator() {
    return `<div class="langkah-indikator">
      <span class="langkah-titik ${langkah >= 1 ? "aktif" : ""}">1</span>
      <span class="langkah-garis ${langkah >= 2 ? "aktif" : ""}"></span>
      <span class="langkah-titik ${langkah >= 2 ? "aktif" : ""}">2</span>
      <span class="langkah-garis ${langkah >= 3 ? "aktif" : ""}"></span>
      <span class="langkah-titik ${langkah >= 3 ? "aktif" : ""}">3</span>
    </div>`;
  }
  function gambar() {
    if (langkah === 1) {
      isi.innerHTML = `
        ${indikator()}
        <div class="bayar-sukses">📝</div>
        <h2 class="bayar-judul">Rincian Booking</h2>
        <p class="muted" style="text-align:center;margin-top:-4px">Booking kamu sudah tercatat. Bayar DP untuk mengunci kameranya.</p>
        <p class="muted" style="text-align:center">Kode booking <strong>${b.id}</strong><br>${b.kamera} · ${b.vendor}<br>${b.mulai} s.d. ${b.selesai}</p>
        <div class="bayar-timer">⏳ Selesaikan pembayaran DP dalam <span id="bayar-hitungan">15:00</span></div>
        <div class="bayar-rincian">
          Total sewa: <strong>${rupiah(b.total)}</strong><br>
          DP 50% yang dibayar sekarang: <span class="bayar-dp">${rupiah(b.dp)}</span><br>
          Sisa ${rupiah(sisa)} dilunasi saat ambil kamera di toko.
        </div>
        <button class="btn btn-block" type="button" id="ke-langkah-2">Lanjut Pilih Pembayaran →</button>
        <button class="btn btn-outline btn-block" type="button" id="bayar-nanti" style="margin-top:10px">Bayar Nanti, Lihat Booking Saya</button>`;
      document.getElementById("ke-langkah-2").onclick = () => { langkah = 2; gambar(); };
    } else if (langkah === 2) {
      isi.innerHTML = `
        ${indikator()}
        <h2 class="bayar-judul">Pilih Metode Pembayaran</h2>
        <p class="muted" style="text-align:center">DP yang dibayar <strong>${rupiah(b.dp)}</strong> · sisa waktu <strong id="bayar-hitungan">15:00</strong></p>
        <div class="metode-list">
          ${Object.entries(METODE).map(([k, m]) => `
            <button type="button" class="metode-baris" data-metode="${k}">
              <span class="ikon">${m.ikon}</span>
              <span class="teks"><strong>${m.nama}</strong><small>${m.ket}</small></span>
              <span class="panah">›</span>
            </button>`).join("")}
        </div>
        <button class="btn btn-outline btn-block" type="button" id="kembali-langkah-1">← Kembali ke Rincian</button>`;
      isi.querySelectorAll("[data-metode]").forEach((btn) => btn.onclick = () => {
        metode = btn.dataset.metode;
        langkah = 3;
        gambar();
      });
      document.getElementById("kembali-langkah-1").onclick = () => { langkah = 1; gambar(); };
    } else {
      isi.innerHTML = `
        ${indikator()}
        <h2 class="bayar-judul">Bayar pakai ${METODE[metode].nama}</h2>
        <p class="muted" style="text-align:center">DP <strong>${rupiah(b.dp)}</strong> · sisa waktu <strong id="bayar-hitungan">15:00</strong></p>
        <div id="detail-metode">${detailMetode()}</div>
        <button class="btn btn-block" type="button" id="sudah-bayar">Bayar Sekarang</button>
        <button class="btn btn-outline btn-block" type="button" id="kembali-langkah-2" style="margin-top:10px">← Ganti Metode Pembayaran</button>`;
      const salin = document.getElementById("salin-tujuan");
      if (salin) salin.onclick = async () => {
        try { await navigator.clipboard.writeText(NOMOR[metode]); toast("Nomor tujuan disalin."); }
        catch { toast("Salin manual nomor tujuannya ya."); }
      };
      const unduh = document.getElementById("unduh-qris");
      if (unduh) unduh.onclick = async () => {
        const dataQr = encodeURIComponent(`KeepCam DP ${b.id} ${b.kamera} ${rupiah(b.dp)} ${b.vendor}`);
        const urlQr = `https://api.qrserver.com/v1/create-qr-code/?size=600x600&margin=16&data=${dataQr}`;
        try {
          const res = await fetch(urlQr);
          if (!res.ok) throw new Error("unduh gagal");
          const blob = await res.blob();
          const a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = `QRIS-KeepCam-${b.id}.png`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(a.href), 4000);
          toast("QRIS tersimpan, cek folder unduhan/galeri ya.");
        } catch {
          window.open(urlQr, "_blank");
          toast("Tekan lama gambar QR untuk menyimpannya.");
        }
      };
      document.getElementById("sudah-bayar").onclick = prosesBayar;
      document.getElementById("kembali-langkah-2").onclick = () => { langkah = 2; gambar(); };
    }
    const nanti = document.getElementById("bayar-nanti");
    if (nanti) nanti.onclick = () => {
      clearInterval(bayarTimer);
      modal.hidden = true;
      bukaBookingSaya();
    };
  }
  function mulaiTimer() {
    clearInterval(bayarTimer);
    let detik = 15 * 60;
    bayarTimer = setInterval(() => {
      detik--;
      const el = document.getElementById("bayar-hitungan");
      if (!el || detik < 0) { clearInterval(bayarTimer); return; }
      el.textContent = String(Math.floor(detik / 60)).padStart(2, "0") + ":" + String(detik % 60).padStart(2, "0");
    }, 1000);
  }
  function prosesBayar() {
    clearInterval(bayarTimer);
    isi.innerHTML = `
      <div class="spinner"></div>
      <h2 class="bayar-judul">Memproses Pembayaran…</h2>
      <p class="muted" style="text-align:center">Menghubungi ${METODE[metode].nama}, jangan tutup halaman ini ya.</p>`;
    setTimeout(() => {
      b.status = metode === "tunai" ? "DP dibayar di toko" : "Menunggu verifikasi DP";
      b.metodeBayar = METODE[metode].nama;
      simpan("keepcam_bookings", bookings);
      isi.innerHTML = `
        <div class="bayar-centang">✓</div>
        <h2 class="bayar-judul">Pembayaran Diterima!</h2>
        <p class="muted" style="text-align:center">DP <strong>${rupiah(b.dp)}</strong> via <strong>${METODE[metode].nama}</strong> untuk booking <strong>${b.id}</strong> sudah tercatat.</p>
        <div class="bayar-rincian">
          ${b.kamera} · ${b.vendor}<br>
          ${b.mulai} s.d. ${b.selesai}<br>
          Status: <strong>${b.status}</strong><br>
          Sisa pelunasan ${rupiah(sisa)} dibayar saat ambil kamera. Jangan lupa bawa identitas untuk verifikasi di toko, tanpa upload KTP.
        </div>
        <button class="btn btn-block" type="button" id="ke-booking-saya">Lihat Booking Saya</button>`;
      document.getElementById("ke-booking-saya").onclick = () => {
        modal.hidden = true;
        bukaBookingSaya();
      };
    }, 1800);
  }
  gambar();
  modal.hidden = false;
  mulaiTimer();
}
document.getElementById("bayar-close")?.addEventListener("click", () => {
  clearInterval(bayarTimer);
  document.getElementById("modal-bayar").hidden = true;
});


// ---------- Link per halaman (#beranda, #detail/..., #dasbor, dst) ----------
function bukaDariHash() {
  const mentah = location.hash.replace(/^#\/?/, "");
  if (!mentah) return;
  const [nama, param] = mentah.split("/");
  dariHash = true;
  try {
    if (nama === "detail") bukaDetail(param || semuaKamera()[0]?.id);
    else if (nama === "dasbor" || nama === "dasbor-vendor") bukaDasbor();
    else if (nama === "produk") bukaProdukSaya();
    else if (nama === "booking-saya") bukaBookingSaya();
    else if (nama === "profil") bukaProfil();
    else if (nama === "cari-apa") { tampilHalaman("beranda"); const d = document.querySelector("#dropdown-cari-apa"); if (d) d.classList.add("buka"); }
    else if (nama === "menu-lainnya") { tampilHalaman("beranda"); document.querySelector("#dropdown-lainnya")?.classList.add("buka"); }
    else if (nama === "menu-avatar") { tampilHalaman("beranda"); document.querySelector("#dropdown-avatar")?.classList.add("buka"); }
    else if (nama === "menu-mobile") { tampilHalaman("beranda"); const n = document.querySelector("#mobile-navigation"); if (n) { n.hidden = false; n.classList.add("buka"); } }
    else if (nama === "tambah-produk") { bukaDasbor(); const m = document.querySelector("#modal-tambah-produk"); if (m) m.hidden = false; }
    else if (nama === "peta") { tampilHalaman("beranda"); if (window.bukaPetaKota) window.bukaPetaKota(); }
    else if (nama === "login") bukaAuth("masuk");
    else if (nama === "login-pelanggan") bukaAuth("masuk", "", "pelanggan");
    else if (nama === "login-vendor") bukaAuth("masuk", "", "vendor");
    else if (nama === "daftar") bukaAuth("daftar");
    else if (nama === "daftar-pelanggan") bukaAuth("daftar", "", "pelanggan");
    else if (nama === "daftar-vendor") bukaAuth("daftar", "", "vendor");
    else if (nama === "cari") tampilHalaman("cari");
    else if (nama === "unggulan") bukaUnggulan();
    else if (nama === "harga-vendor") tampilHalaman("harga-vendor");
    else if (nama === "daftar-vendor-halaman") tampilHalaman("daftar-vendor");
    else if (nama === "bandingkan") { tampilHalaman("beranda"); const ks = semuaKamera(); ks.slice(0,2).forEach(k=>banding.add(k.id)); renderBanding(); setTimeout(()=>document.querySelector("#bandingkan")?.scrollIntoView(),300); }
    else if (nama === "buat-iklan") { setTimeout(()=>{ tampilHalaman("daftar-vendor"); tampilTahapWizard(4); tampilTahapIklan(1); },700); }
    else if (nama === "download-app") { tampilHalaman("beranda"); const m=document.querySelector("#modal-install"); if(m) m.hidden=false; }
    else if (nama === "bayar-dp") { const b = bookings[0]; if (b) bukaPembayaran(b.id); else bukaBookingSaya(); }
    else if (nama === "chat" && window.bukaChat) bukaChat();
    else if (nama === "notifikasi" && window.bukaNotifikasi) bukaNotifikasi();
    else if (document.querySelector("#page-" + nama)) tampilHalaman(nama);
  } finally { dariHash = false; }
}
window.addEventListener("hashchange", bukaDariHash);
window.addEventListener("popstate", bukaDariHash);
setTimeout(bukaDariHash, 600);

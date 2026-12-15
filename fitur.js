// Notifikasi booking/chat + ulasan & rating KeepCam.
(function () {
  if (!window.firebase) return;
  const db = firebase.firestore();
  const auth = firebase.auth();
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let ulasanSemua = [];

  // ---------- Ulasan & rating ----------
  db.collection("ulasan").onSnapshot((snap) => {
    ulasanSemua = snap.docs.map((d) => Object.assign({ id: d.id }, d.data()));
    document.querySelectorAll("[data-rating-produk]").forEach((el) => {
      el.innerHTML = labelRating(el.dataset.ratingProduk);
    });
    const wadah = $("#detail-ulasan");
    if (wadah) wadah.innerHTML = daftarUlasan(wadah.dataset.produk);
  }, () => {});

  function ulasanProduk(produkId) {
    return ulasanSemua.filter((u) => u.produkId === produkId);
  }
  function labelRating(produkId) {
    const daftar = ulasanProduk(produkId);
    if (!daftar.length) return "☆ Belum ada ulasan";
    const rata = daftar.reduce((a, u) => a + (u.bintang || 0), 0) / daftar.length;
    return `⭐ ${rata.toFixed(1).replace(".", ",")} (${daftar.length} ulasan)`;
  }
  function daftarUlasan(produkId) {
    const daftar = ulasanProduk(produkId)
      .sort((a, b) => (b.waktu?.toMillis?.() || 0) - (a.waktu?.toMillis?.() || 0));
    if (!daftar.length) return `<p class="muted">Belum ada ulasan untuk kamera ini. Jadilah yang pertama setelah menyewa.</p>`;
    return daftar.map((u) => `
      <article class="ulasan-item">
        <div class="ulasan-kepala"><strong>${esc(u.namaPelanggan || "Pelanggan")}</strong>
        <span>${"⭐".repeat(u.bintang || 0)}</span></div>
        <p>${esc(u.teks || "")}</p>
      </article>`).join("");
  }
  window.labelRatingKeepCam = labelRating;

  document.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-ulasan]");
    if (!btn) return;
    const b = bookings.find((x) => x.id === btn.dataset.ulasan);
    if (!b || !auth.currentUser) return;
    const bintang = Number(prompt("Beri bintang 1 sampai 5 untuk " + b.kamera + ":", "5"));
    if (!bintang || bintang < 1 || bintang > 5) { toast("Bintang harus angka 1 sampai 5."); return; }
    const teks = prompt("Tulis ulasanmu (boleh kosong):", "") || "";
    try {
      await db.collection("ulasan").doc(b.id).set({
        bookingId: b.id, produkId: b.produkId || "", kamera: b.kamera, vendor: b.vendor,
        pelanggan: auth.currentUser.uid, namaPelanggan: akun()?.nama || akun()?.email,
        bintang, teks, waktu: firebase.firestore.FieldValue.serverTimestamp(),
      });
      b.ulasan = bintang;
      simpan("keepcam_bookings", bookings);
      toast("Terima kasih, ulasanmu terbit ⭐");
      bukaBookingSaya();
    } catch (err) {
      toast("Ulasan gagal: " + (err.code || err.message));
    }
  });

  // ---------- Notifikasi ----------
  function daftarNotifikasi() {
    const u = akun();
    if (!u) return [];
    const hasil = [];
    bookings.forEach((b) => {
      if (u.peran === "vendor") {
        if (b.vendor === u.toko || b.vendorUid === auth.currentUser?.uid) {
          if (b.status === "Menunggu verifikasi DP")
            hasil.push({ ikon: "💳", judul: "DP masuk, perlu diverifikasi",
              teks: `${b.namaPelanggan || b.email} booking ${b.kamera}, DP ${rupiah(b.dp)} via ${b.metodeBayar || "-"}.`,
              aksi: "dasbor" });
          else if (b.status === "Menunggu pembayaran DP")
            hasil.push({ ikon: "🛎️", judul: "Booking baru masuk",
              teks: `${b.namaPelanggan || b.email} booking ${b.kamera} ${b.mulai} s.d. ${b.selesai}.`,
              aksi: "dasbor" });
          else if (b.status === "DP dibayar di toko")
            hasil.push({ ikon: "🏪", judul: "DP dibayar di toko",
              teks: `${b.namaPelanggan || b.email} untuk ${b.kamera}.`, aksi: "dasbor" });
        }
      } else if (b.email === sesi) {
        const peta = {
          "Menunggu pembayaran DP": ["⏰", "Selesaikan pembayaran DP", `Booking ${b.kamera} menunggu DP ${rupiah(b.dp)}.`],
          "Menunggu verifikasi DP": ["⏳", "DP sedang diverifikasi vendor", `${b.vendor} memeriksa pembayaranmu untuk ${b.kamera}.`],
          "DP terkonfirmasi": ["✅", "DP terkonfirmasi!", `${b.kamera} siap diambil di ${b.vendor} pada ${b.mulai}.`],
          "Sedang disewa": ["📷", "Kamera sedang kamu sewa", `${b.kamera} kembali paling lambat ${b.selesai}.`],
          "Selesai": ["🎉", "Sewa selesai", `Terima kasih sudah menyewa ${b.kamera}. Beri ulasan di Booking Saya ya.`],
          "Ditolak": ["❌", "Booking ditolak vendor", `${b.vendor} menolak booking ${b.kamera}.`],
        };
        const n = peta[b.status];
        if (n) hasil.push({ ikon: n[0], judul: n[1], teks: n[2], aksi: "booking" });
      }
    });
    return hasil.reverse();
  }

  window.bukaNotifikasi = function () {
    if (!akun()) { bukaAuth("masuk", "Masuk dulu untuk melihat notifikasi."); return; }
    const daftar = daftarNotifikasi();
    $("#notifikasi-isi").innerHTML = `
      <h1>🔔 Notifikasi</h1>
      <p class="muted">Info booking dan pembayaran terbarumu.</p>
      ${daftar.length ? daftar.map((n, i) => `
        <button class="notif-item" type="button" data-notif="${i}">
          <span class="notif-ikon">${n.ikon}</span>
          <span class="notif-teks"><strong>${esc(n.judul)}</strong><small>${esc(n.teks)}</small></span>
          <span class="peran-panah">→</span>
        </button>`).join("")
        : `<div class="card"><p>Belum ada notifikasi.</p>
           <p class="muted">Info booking, DP, dan status sewa akan muncul di sini.</p></div>`}`;
    tampilHalaman("notifikasi");
    document.querySelectorAll("[data-notif]").forEach((btn) => btn.onclick = () => {
      const n = daftar[Number(btn.dataset.notif)];
      if (n.aksi === "dasbor") bukaDasbor(); else bukaBookingSaya();
    });
  };

  const navNotif = $("#nav-notifikasi");
  if (navNotif) navNotif.onclick = (e) => { e.preventDefault(); window.bukaNotifikasi(); };
  document.querySelectorAll("[data-notif-mobile]").forEach((a) =>
    a.onclick = (e) => { e.preventDefault(); window.bukaNotifikasi(); });

  // Badge jumlah notifikasi di menu
  setInterval(() => {
    if (!akun() || !navNotif) return;
    const jumlah = daftarNotifikasi().length;
    navNotif.textContent = jumlah ? `Notifikasi (${jumlah})` : "Notifikasi";
  }, 4000);
})();

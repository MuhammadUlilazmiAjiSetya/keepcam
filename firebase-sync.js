// KeepCam online: Firebase Authentication + Cloud Firestore (project keepcam-e25a4).
// Akun, produk vendor, stok, dan booking tersimpan online dan terhubung antarperangkat.
(function () {
  const config = {
    apiKey: "AIzaSyCMa0MUOKXhF4fp9eAWi5LlknLGRuFC2r0",
    authDomain: "keepcam-e25a4.firebaseapp.com",
    projectId: "keepcam-e25a4",
    storageBucket: "keepcam-e25a4.firebasestorage.app",
    messagingSenderId: "360132504047",
    appId: "1:360132504047:web:c8ca5e3cc8ec18d505ee1a",
  };
  if (!window.firebase) { console.warn("Firebase SDK belum termuat"); return; }
  firebase.initializeApp(config);
  const auth = firebase.auth();
  const db = firebase.firestore();
  let uidSaya = null;
  let berhenti = [];
  const idProdukOnline = new Set();
  const bersih = (o) => JSON.parse(JSON.stringify(o));

  function segarkanTampilan() {
    renderKatalog();
    if (!document.querySelector("#page-dasbor").hidden) bukaDasbor();
    else if (!document.querySelector("#page-produk").hidden) bukaProdukSaya();
    else if (!document.querySelector("#page-booking-saya").hidden) bukaBookingSaya();
    else if (!document.querySelector("#page-aksesori").hidden) bukaAksesori();
  }

  // ---------- Sinkron keluar: dipanggil simpan() di app.js ----------
  window.__sinkron = function (kunci, nilai) {
    if (!uidSaya) return;
    try {
      if (kunci === "keepcam_kamera_vendor" || kunci === "keepcam_aksesori_vendor") {
        const jenis = kunci.includes("kamera") ? "kamera" : "aksesori";
        const ids = new Set(nilai.map((p) => p.id));
        nilai.forEach((p) => {
          if (p.pemilik !== sesi) return; // hanya produk sendiri yang ditulis
          const data = bersih(p);
          data.pemilikEmail = p.pemilik;
          data.pemilik = uidSaya;
          data.jenis = jenis;
          db.collection("produk").doc(p.id).set(data, { merge: true }).catch(() => {});
        });
        // produk sendiri yang hilang dari daftar = dihapus
        idProdukOnline.forEach((id) => {
          if (!ids.has(id)) {
            const masihAda = [...kameraVendor, ...aksesoriVendor].some((p) => p.id === id);
            if (!masihAda) db.collection("produk").doc(id).delete().catch(() => {});
          }
        });
      } else if (kunci === "keepcam_bookings") {
        nilai.forEach((b) => {
          const data = bersih(b);
          if (!data.pelanggan) data.pelanggan = uidSaya;
          db.collection("bookings").doc(b.id).set(data, { merge: true }).catch(() => {});
        });
      } else if (kunci === "keepcam_stok_bawaan") {
        Object.entries(nilai).forEach(([id, stok]) =>
          db.collection("stok").doc(id).set({ stok }, { merge: true }).catch(() => {}));
      } else if (kunci === "keepcam_pengguna") {
        const u = akun();
        if (u) {
          const data = bersih(u); delete data.sandi;
          db.collection("users").doc(uidSaya).set(data, { merge: true }).catch(() => {});
        }
      } else if (kunci === "keepcam_sesi" && nilai === null) {
        auth.signOut().catch(() => {});
      }
    } catch (e) { console.warn("sinkron", e); }
  };

  // Stok produk online berubah dari booking vendor/pelanggan lain:
  // app.js mengubah stok di daftar lokal lalu simpan(); produk bukan milik
  // sendiri tetap perlu ditulis stoknya saja (diizinkan rules).
  const sinkronAsli = window.__sinkron;
  window.__sinkron = function (kunci, nilai) {
    sinkronAsli(kunci, nilai);
    if (!uidSaya) return;
    if (kunci === "keepcam_kamera_vendor" || kunci === "keepcam_aksesori_vendor") {
      nilai.forEach((p) => {
        if (p.pemilik !== sesi && idProdukOnline.has(p.id)) {
          db.collection("produk").doc(p.id)
            .update({ stok: p.stok ?? 1, tersedia: p.tersedia !== false && (p.stok ?? 1) > 0 })
            .catch(() => {});
        }
      });
    }
  };

  // ---------- Sinkron masuk ----------
  function dengarkanProduk() {
    berhenti.push(db.collection("produk").onSnapshot((snap) => {
      const kamera = [], aksesori = [];
      idProdukOnline.clear();
      snap.forEach((doc) => {
        const p = doc.data(); p.id = doc.id;
        p.pemilikUid = p.pemilik; p.pemilik = p.pemilikEmail || p.pemilik;
        idProdukOnline.add(doc.id);
        (p.jenis === "aksesori" ? aksesori : kamera).push(p);
      });
      kameraVendor = kamera;
      aksesoriVendor = aksesori;
      localStorage.setItem("keepcam_kamera_vendor", JSON.stringify(kamera));
      localStorage.setItem("keepcam_aksesori_vendor", JSON.stringify(aksesori));
      segarkanTampilan();
    }, () => {}));
    berhenti.push(db.collection("stok").onSnapshot((snap) => {
      snap.forEach((doc) => { stokBawaan[doc.id] = doc.data().stok; });
      localStorage.setItem("keepcam_stok_bawaan", JSON.stringify(stokBawaan));
      segarkanTampilan();
    }, () => {}));
  }

  function dengarkanBooking(profil) {
    const hasil = new Map();
    const gabung = () => {
      bookings = [...hasil.values()].sort((a, b) => String(a.id).localeCompare(String(b.id)));
      localStorage.setItem("keepcam_bookings", JSON.stringify(bookings));
      segarkanTampilan();
    };
    const dengar = (query) => berhenti.push(query.onSnapshot((snap) => {
      snap.forEach((doc) => hasil.set(doc.id, Object.assign({ id: doc.id }, doc.data())));
      gabung();
    }, () => {}));
    dengar(db.collection("bookings").where("pelanggan", "==", uidSaya));
    if (profil.peran === "vendor") {
      dengar(db.collection("bookings").where("vendorUid", "==", uidSaya));
      if (profil.toko) dengar(db.collection("bookings").where("vendor", "==", profil.toko));
    }
  }

  async function muatProfil(user, peranBaru, tokoBaru) {
    const ref = db.collection("users").doc(user.uid);
    const snap = await ref.get();
    let profil;
    if (snap.exists) {
      profil = snap.data();
    } else {
      profil = {
        nama: user.displayName || (user.email || "").split("@")[0],
        email: user.email,
        peran: peranBaru || "pelanggan",
        toko: peranBaru === "vendor" ? (tokoBaru || "Toko Saya") : "",
      };
      await ref.set(profil);
    }
    profil.uid = user.uid;
    pengguna = [profil];
    sesi = profil.email;
    localStorage.setItem("keepcam_pengguna", JSON.stringify(pengguna));
    localStorage.setItem("keepcam_sesi", JSON.stringify(sesi));
    return profil;
  }

  let peranPending = localStorage.getItem("kc_peran_pending"), tokoPending = localStorage.getItem("kc_toko_pending") || "";
  auth.onAuthStateChanged(async (user) => {
    berhenti.forEach((f) => f()); berhenti = [];
    if (!user) {
      uidSaya = null;
      if (sesi) { sesi = null; localStorage.setItem("keepcam_sesi", "null"); }
      renderAuthArea();
      dengarkanProduk();
      return;
    }
    uidSaya = user.uid;
    try {
      const profil = await muatProfil(user, peranPending, tokoPending);
      peranPending = null; tokoPending = ""; localStorage.removeItem("kc_peran_pending"); localStorage.removeItem("kc_toko_pending");
      renderAuthArea();
      dengarkanProduk();
      dengarkanBooking(profil);
      if (pendingBookingId) { const id = pendingBookingId; pendingBookingId = null; bukaBooking(id); }
      else if (profil.peran === "vendor" && !document.querySelector("#page-beranda").hidden) bukaDasbor();
    } catch (e) {
      console.warn("profil", e);
      toast("Gagal memuat akun online, periksa koneksi internet ya.");
    }
  });

  function selesaiAuth() {
    $("#modal-auth").hidden = true;
    toast("Selamat datang di KeepCam.com!");
  }
  function pesanError(e) {
    const kode = e && e.code || "";
    if (kode.includes("email-already-in-use")) return "Email sudah terdaftar, silakan masuk.";
    if (kode.includes("invalid-credential") || kode.includes("wrong-password") || kode.includes("user-not-found")) return "Email atau kata sandi salah.";
    if (kode.includes("weak-password")) return "Kata sandi minimal 6 karakter.";
    if (kode.includes("invalid-email")) return "Format email tidak valid.";
    if (kode.includes("popup-closed")) return "Login Google dibatalkan.";
    if (kode.includes("network")) return "Koneksi internet bermasalah, coba lagi ya.";
    return "Gagal: " + (e.message || kode);
  }

  // ---------- Form daftar/masuk online ----------
  $("#form-auth").onsubmit = async (e) => {
    e.preventDefault();
    const email = $("#auth-email").value.trim().toLowerCase();
    const sandi = $("#auth-sandi").value;
    $("#auth-error").textContent = "";
    $("#auth-submit").disabled = true;
    try {
      if (modeAuth === "daftar") {
        peranPending = $("#auth-peran").value;
        tokoPending = $("#auth-toko").value.trim();
        const hasil = await auth.createUserWithEmailAndPassword(email, sandi);
        const nama = $("#auth-nama").value.trim();
        if (nama) await hasil.user.updateProfile({ displayName: nama });
        // profil dibuat onAuthStateChanged; nama disimpan menyusul
        if (nama) setTimeout(() => {
          const u = akun(); if (u) { u.nama = nama; simpan("keepcam_pengguna", pengguna); renderAuthArea(); }
        }, 1200);
      } else {
        await auth.signInWithEmailAndPassword(email, sandi);
      }
      selesaiAuth();
    } catch (err) {
      $("#auth-error").textContent = pesanError(err);
    } finally {
      $("#auth-submit").disabled = false;
    }
  };

  // ---------- Login Google ----------
  document.querySelectorAll("[data-sosial]").forEach((b) => b.onclick = async () => {
    if (b.dataset.sosial !== "Google") {
      toast("Login " + b.dataset.sosial + " belum terhubung, pakai Google atau email ya.");
      return;
    }
    peranPending = peranTerpilih;
    tokoPending = $("#auth-toko").value.trim();
    localStorage.setItem("kc_peran_pending", peranPending);
    localStorage.setItem("kc_toko_pending", tokoPending);
    try {
      // Redirect, bukan popup: popup Google sering diblokir browser HP.
      await auth.signInWithRedirect(new firebase.auth.GoogleAuthProvider());
    } catch (err) {
      $("#auth-error").textContent = pesanError(err);
    }
  });

  // ---------- Akun vendor demo online ----------
  $("#auth-demo-vendor").onclick = async () => {
    $("#auth-error").textContent = "";
    try {
      peranPending = "vendor"; tokoPending = "Toko Kamera Jogja";
      try {
        await auth.signInWithEmailAndPassword("vendor@keepcam.id", "vendor123");
      } catch (e) {
        const hasil = await auth.createUserWithEmailAndPassword("vendor@keepcam.id", "vendor123");
        await hasil.user.updateProfile({ displayName: "Vendor Demo" });
      }
      selesaiAuth();
      setTimeout(() => bukaDasbor(), 600);
    } catch (err) {
      $("#auth-error").textContent = pesanError(err);
    }
  };

  // Lupa sandi: kirim email reset beneran
  $("#lupa-sandi").onclick = async (e) => {
    e.preventDefault();
    const email = $("#auth-email").value.trim().toLowerCase();
    if (!email) { $("#auth-error").textContent = "Isi email dulu, lalu pencet Lupa password."; return; }
    try {
      await auth.sendPasswordResetEmail(email);
      toast("Link reset kata sandi dikirim ke " + email);
    } catch (err) {
      $("#auth-error").textContent = pesanError(err);
    }
  };
})();

// Chat pelanggan-vendor KeepCam lewat Cloud Firestore.
(function () {
  if (!window.firebase) return;
  const db = firebase.firestore();
  const auth = firebase.auth();
  let berhentiChat = [];
  let chatAktif = null;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const jam = (t) => t?.toDate ? t.toDate().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : "";

  function wajibMasukChat() {
    if (akun() && auth.currentUser) return true;
    bukaAuth("masuk", "Masuk dulu untuk chat dengan vendor ya.");
    return false;
  }

  // Buka/tampilkan daftar percakapan
  window.bukaChat = function () {
    if (!wajibMasukChat()) return;
    const u = akun();
    const isi = $("#chat-isi");
    isi.innerHTML = `<h1>${u.peran === "vendor" ? "Chat Pelanggan" : "Chat Vendor"}</h1>
      <p class="muted">Percakapan tersimpan online, bisa dilanjutkan dari HP mana pun.</p>
      <div id="chat-daftar"><p class="muted">Memuat percakapan…</p></div>`;
    tampilHalaman("chat");
    berhentiChat.forEach((f) => f()); berhentiChat = [];
    const hasil = new Map();
    const gambar = () => {
      const daftar = [...hasil.values()].sort((a, b) =>
        (b.terakhir?.toMillis?.() || 0) - (a.terakhir?.toMillis?.() || 0));
      const el = $("#chat-daftar"); if (!el) return;
      el.innerHTML = daftar.length ? daftar.map((c) => `
        <button class="chat-item" type="button" data-chat="${c.id}">
          <span class="chat-avatar">${esc((u.peran === "vendor" ? c.namaPelanggan : c.vendor) || "?").charAt(0).toUpperCase()}</span>
          <span class="chat-item-teks">
            <strong>${esc(u.peran === "vendor" ? c.namaPelanggan : c.vendor)}</strong>
            <small>${esc(c.produk || "")}${c.pesanTerakhir ? " · " + esc(c.pesanTerakhir) : ""}</small>
          </span>
          <span class="chat-jam">${jam(c.terakhir)}</span>
        </button>`).join("")
        : `<div class="card"><p>Belum ada percakapan.</p>
           <p class="muted">${u.peran === "vendor"
             ? "Chat dari pelanggan akan muncul di sini."
             : "Buka Detail kamera lalu pencet Chat Vendor untuk mulai bertanya."}</p></div>`;
      el.querySelectorAll("[data-chat]").forEach((b) =>
        b.onclick = () => bukaRuangChat(hasil.get(b.dataset.chat)));
    };
    const dengar = (q) => berhentiChat.push(q.onSnapshot((snap) => {
      snap.forEach((doc) => hasil.set(doc.id, Object.assign({ id: doc.id }, doc.data())));
      gambar();
    }, (e) => {
      const el = $("#chat-daftar");
      if (el) el.innerHTML = `<div class="card"><p>Chat belum bisa dimuat (${esc(e.code || e.message)}).</p></div>`;
    }));
    if (u.peran === "vendor") {
      dengar(db.collection("chats").where("vendorUid", "==", auth.currentUser.uid));
      if (u.toko) dengar(db.collection("chats").where("vendor", "==", u.toko));
    } else {
      dengar(db.collection("chats").where("pelanggan", "==", auth.currentUser.uid));
    }
  };

  function bukaRuangChat(c) {
    if (!c) return;
    chatAktif = c;
    const u = akun();
    const lawan = u.peran === "vendor" ? c.namaPelanggan : c.vendor;
    $("#chat-isi").innerHTML = `
      <button class="btn btn-outline" id="chat-kembali" type="button">← Semua chat</button>
      <div class="chat-kepala">
        <span class="chat-avatar">${esc(lawan || "?").charAt(0).toUpperCase()}</span>
        <div><strong>${esc(lawan)}</strong><small>${esc(c.produk || "")}</small></div>
      </div>
      <div class="chat-ruang" id="chat-ruang"><p class="muted">Memuat pesan…</p></div>
      <form class="chat-kirim" id="form-chat">
        <input id="chat-teks" type="text" placeholder="Tulis pesan…" autocomplete="off" maxlength="1000">
        <button class="btn" type="submit">Kirim</button>
      </form>`;
    tampilHalaman("chat");
    $("#chat-kembali").onclick = () => window.bukaChat();
    berhentiChat.forEach((f) => f()); berhentiChat = [];
    berhentiChat.push(db.collection("chats").doc(c.id).collection("pesan")
      .orderBy("waktu").onSnapshot((snap) => {
        const ruang = $("#chat-ruang"); if (!ruang) return;
        ruang.innerHTML = snap.empty
          ? `<p class="muted" style="text-align:center">Belum ada pesan. Sapa ${esc(lawan)} dulu ya 👋</p>`
          : snap.docs.map((doc) => {
              const p = doc.data();
              const saya = p.dari === auth.currentUser.uid;
              return `<div class="gelembung ${saya ? "saya" : "lawan"}">
                <span>${esc(p.teks)}</span><small>${jam(p.waktu)}</small></div>`;
            }).join("");
        ruang.scrollTop = ruang.scrollHeight;
      }, () => {}));
    $("#form-chat").onsubmit = async (e) => {
      e.preventDefault();
      const teks = $("#chat-teks").value.trim();
      if (!teks) return;
      $("#chat-teks").value = "";
      const waktu = firebase.firestore.FieldValue.serverTimestamp();
      try {
        await db.collection("chats").doc(c.id).collection("pesan").add({
          teks, dari: auth.currentUser.uid, nama: u.nama || u.email, waktu,
        });
        await db.collection("chats").doc(c.id).set(
          { pesanTerakhir: teks, terakhir: waktu }, { merge: true });
      } catch (err) {
        toast("Pesan gagal terkirim: " + (err.code || err.message));
      }
    };
    $("#chat-teks").focus();
  }

  // Mulai chat dari halaman Detail produk
  window.mulaiChatVendor = async function (produk) {
    if (!wajibMasukChat()) return;
    if (akun().peran === "vendor") { toast("Akun vendor membuka chat dari menu Chat Pelanggan."); window.bukaChat(); return; }
    const uid = auth.currentUser.uid;
    const kunciVendor = produk.pemilikUid || ("toko-" + produk.vendor.replace(/[^a-z0-9]+/gi, "-").toLowerCase());
    const id = uid + "__" + kunciVendor;
    const data = {
      pelanggan: uid,
      namaPelanggan: akun().nama || akun().email,
      emailPelanggan: akun().email,
      vendor: produk.vendor,
      vendorUid: produk.pemilikUid || "",
      produk: produk.nama,
      produkId: produk.id,
    };
    try {
      await db.collection("chats").doc(id).set(data, { merge: true });
      bukaRuangChat(Object.assign({ id }, data));
    } catch (err) {
      toast("Chat gagal dibuka: " + (err.code || err.message));
    }
  };

  const navChat = $("#nav-chat");
  if (navChat) navChat.onclick = (e) => { e.preventDefault(); window.bukaChat(); };
  document.querySelectorAll("[data-chat-mobile]").forEach((a) =>
    a.onclick = (e) => { e.preventDefault(); window.bukaChat(); });
})();

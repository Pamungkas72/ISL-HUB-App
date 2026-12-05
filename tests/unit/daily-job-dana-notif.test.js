// Jalankan: node tests/unit/daily-job-dana-notif.test.js (siapa diberi tahu saat dj_dana berubah)
const { pesanDana } = require("../../functions/dailyjob-dana-inti");
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : `dapat ${JSON.stringify(a)}, harus ${JSON.stringify(b)}`); };
const D = (o = {}) => ({ id: "p1", oleh: "o1", olehNama: "Budi", kategori: "Solar tambahan", nominal: 350000, status: "tunggu", diskusi: [], ...o });
const ring = (l) => l.map((m) => m.uid + ":" + m.title).join("|");

eq("baru (tunggu): kepala diberi tahu", ring(pesanDana(null, D(), ["k1"])), "k1:Pengajuan dana baru");
eq("baru oleh kepala (disetujui): tanpa pesan", pesanDana(null, D({ status: "disetujui" }), ["k1"]), []);
eq("isi pesan baru memuat nama, kategori, rupiah", pesanDana(null, D(), ["k1"])[0].body, "Budi: Solar tambahan Rp 350.000");
eq("tanpa kepala: tanpa pesan", pesanDana(null, D(), []), []);
eq("ditanya: pengaju", ring(pesanDana(D(), D({ status: "ditanya", putaran: 1, diskusi: [{}] }), ["k1"])), "o1:Pengajuan dana ditanya kepala");
eq("disetujui: pengaju", ring(pesanDana(D(), D({ status: "disetujui" }), ["k1"])), "o1:Pengajuan dana disetujui");
const tolak = pesanDana(D(), D({ status: "ditolak", putus: { alasan: "Tidak sesuai" } }), ["k1"]);
eq("ditolak: pengaju, alasan di isi", [ring(tolak), tolak[0].body], ["o1:Pengajuan dana ditolak", "Solar tambahan Rp 350.000: Tidak sesuai"]);
eq("dijawab (ditanya jadi tunggu): kepala", ring(pesanDana(D({ status: "ditanya", diskusi: [{}] }), D({ diskusi: [{}, {}] }), ["k1"])), "k1:Pengajuan dana dibalas");
eq("catatan/nota saat tunggu (diskusi +1): kepala", ring(pesanDana(D(), D({ diskusi: [{}] }), ["k1"])), "k1:Pengajuan dana dibalas");
eq("tag unik per balasan", pesanDana(D({ diskusi: [{}] }), D({ diskusi: [{}, {}] }), ["k1"])[0].tag !== pesanDana(D(), D({ diskusi: [{}] }), ["k1"])[0].tag, true);
eq("perubahan tanpa arti (tunggu tetap): tanpa pesan", pesanDana(D(), D(), ["k1"]), []);
eq("sudah disetujui lalu tulis ulang: tanpa pesan ganda", pesanDana(D({ status: "disetujui" }), D({ status: "disetujui" }), ["k1"]), []);
eq("dihapus: tanpa pesan", pesanDana(D(), null, ["k1"]), []);

// kirim(): akun nonaktif dilewati; token yang dokumen terbarunya milik akun lain tidak dipakai (admin SDK ditiru).
const Module = require("module"), terkirim = [], ori = Module._load;
const admin = { messaging: () => ({ sendEachForMulticast: async (m) => { terkirim.push(m.tokens); return { responses: m.tokens.map(() => ({ success: true })) }; } }) };
Module._load = function (id, ...r) { if (id === "firebase-admin") return admin; if (id.startsWith("firebase-functions") ) return { onDocumentWritten: () => {}, onSchedule: () => {}, onCall: () => {}, HttpsError: Error }; if (id === "./admin-ns") return {}; return ori.call(this, id, ...r); };
const { kirimDana } = require("../../functions/dailyjob-dana");
Module._load = ori;
const T = (id, uid, token, t) => ({ id, ref: { delete() { T.hapus.push(id); } }, get: (k) => ({ uid, token, diubah: { toMillis: () => t } })[k] });
T.hapus = [];
const basis = (akun, tokens) => ({ doc: (p) => ({ get: async () => ({ exists: !!akun[p.split("/")[1]], get: (k) => (akun[p.split("/")[1]] || {})[k] }) }),
  collection: () => ({ where: (k, _, v) => ({ get: async () => { const d = tokens.filter((x) => x.get(k) === v); return { empty: !d.length, docs: d }; } }) }) });
(async () => {
  const m = { uid: "u1", title: "t", body: "b", tag: "x" };
  const tk = [T("a", "u1", "TOK1", 5), T("b", "u1", "TOK2", 5), T("c", "u2", "TOK1", 9)];
  await kirimDana(basis({ u1: { status: "aktif" } }, tk), m);
  eq("token yang terbaru milik akun lain tidak dipakai", terkirim, [["TOK2"]]);
  terkirim.length = 0; await kirimDana(basis({ u1: { status: "nonaktif" } }, tk), m);
  eq("akun nonaktif tidak dikirimi", terkirim, []);
  await kirimDana(basis({}, tk), m);
  eq("akun tanpa dokumen tidak dikirimi", terkirim, []);
  console.log(gagal ? `\n${gagal} GAGAL` : "\nSemua lulus"); process.exit(gagal ? 1 : 0);
})();

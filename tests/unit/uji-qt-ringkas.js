// Uji ringkas quotation: dua salinan (functions dan public/js) harus identik hasilnya, kolom besar dan modal terbuang.
const assert = require("assert");
const path = require("path");
const fs = require("fs");
const fn = require("../../functions/qt-ringkas");

(async () => {
  const kl = await import("data:text/javascript;base64," + fs.readFileSync(path.join(__dirname, "../../public/js/qt-ringkas.js")).toString("base64")) // data URL: tidak bergantung pada "type":"module";
  assert.deepStrictEqual(kl.KOLOM_BESAR, fn.KOLOM_BESAR);
  const contoh = [
    { nomor: "001/QL", pemilikUid: "u1", tanggalTerbit: { toDate: () => new Date("2026-03-05T10:00:00Z") }, dokumenModel: { x: 1 }, tncCc: ["a"], tncDiperiksa: true, formLini: {}, _dok: {}, _dokFinal: {}, _ringkas: true,
      baris: [{ liniKey: "depo", liniNama: "Depo", item: "Stripping", jual: 100, qty: 2, satuan: "kontainer", jenis: "tarif", modal: 50, catatan: "x" }, { item: "B", jual: null, qty: undefined }] },
    { nomor: "002", dikirim: "2026-04-01T08:00:00.000Z", baris: [] },
    { nomor: "003", dibuat: { seconds: 1767225600 } },
    { nomor: "004", baris: [null, { item: "Z", jual: 0 }] },
  ];
  for (const q of contoh) assert.deepStrictEqual(kl.ringkasQt(q), fn.ringkasQt(q));

  const r = fn.ringkasQt(contoh[0]);
  for (const k of fn.KOLOM_BESAR.concat("_ringkas")) assert.ok(!(k in r), "harus terbuang: " + k);
  assert.ok(!("id" in r));
  assert.strictEqual(r.adaDokumenModel, true);
  assert.strictEqual(r.jumlahBaris, 2);
  assert.strictEqual(r.urutTgl, "2026-03-05");
  assert.deepStrictEqual(r.baris[0], { liniKey: "depo", liniNama: "Depo", item: "Stripping", jual: 100, qty: 2, satuan: "kontainer", jenis: "tarif" });
  assert.ok(!("modal" in r.baris[0]) && !("catatan" in r.baris[0]));
  assert.deepStrictEqual(r.baris[1], { item: "B" });
  assert.strictEqual(fn.ringkasQt(contoh[1]).urutTgl, "2026-04-01");
  assert.strictEqual(fn.ringkasQt(contoh[2]).urutTgl, "2026-01-01");
  assert.strictEqual(fn.ringkasQt(contoh[2]).jumlahBaris, 0);
  assert.strictEqual(fn.ringkasQt(contoh[2]).adaDokumenModel, false);
  assert.strictEqual(fn.ringkasQt({ nomor: "x" }).urutTgl, null);
  console.log("ok qt-ringkas");
})().catch((e) => { console.error(e); process.exit(1); });

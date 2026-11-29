// Status pengiriman Tracking (26 Nov 2026): Dikirim → Diterima → Menunggu POD → Selesai (+ Menunggu bayar, Tertunda, Dibatalkan). Otomatis dari fase; bisa dikoreksi manual (rinci.statusManual). Diuji tests/unit/daily-job-status.test.mjs.
import * as P from "./daily-job-pod.js";

export const STATUS_KIRIM = { dikirim: "Dikirim", diterima: "Diterima", pod: "Menunggu POD", bayar: "Menunggu bayar", selesai: "Selesai", tunggu: "Tertunda", batal: "Dibatalkan" };
export const WARNA = { dikirim: "info", diterima: "info", pod: "warn", bayar: "warn", selesai: "ok", tunggu: "warn", batal: "mu" };
export const MANUAL = ["dikirim", "diterima", "pod"];
/** Status dari fase (belum, jalan, pod, bayar, selesai, batal): dicatat berarti sudah dikirim; sebelum resi POD ada = Diterima; resi ada tetapi POD belum kembali = Menunggu POD. */
export function otomatis(j, fase) {
  if (j.status === "batal" || fase === "batal") return "batal";
  if (j.status === "selesai" || fase === "selesai") return "selesai";
  if (j.status === "tunggu") return "tunggu";
  if (fase === "pod") return P.resiAda(j) ? "pod" : "diterima";
  if (fase === "bayar") return P.podKembali(j) ? "bayar" : "pod";
  return "dikirim";
}
/** Status tampil: koreksi manual (hanya untuk job yang masih berjalan) menimpa yang otomatis. */
export function status(j, fase) {
  const o = otomatis(j, fase), m = ((j.rinci || {}).statusManual) || "";
  return MANUAL.includes(m) && !["batal", "selesai", "tunggu"].includes(o) ? m : o;
}
/** Nilai pilihan di form: "" (otomatis), dikirim/diterima/pod (koreksi), tunggu, selesai, batal. */
export const nilaiForm = (j) => (j.status === "batal" || j.status === "tunggu" || j.status === "selesai" ? j.status : ((j.rinci || {}).statusManual) || "");
/** Dari pilihan form ke { status job, statusManual }. */
export const dariForm = (v) => ({ status: MANUAL.includes(v) || v === "" ? "proses" : v, statusManual: MANUAL.includes(v) ? v : null });

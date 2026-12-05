#!/usr/bin/env python3
"""Konversi Excel DATABASE TRUCKING menjadi JSON impor arsip Tracking (dibaca impor.js).
Pakai: python3 -I scripts/impor-arsip/konversi.py <berkas.xlsx> <keluaran.json>
Hasil JSON berisi data asli: JANGAN di-commit (di-.gitignore), enkripsi dulu dengan openssl. Log hanya mencetak jumlah."""
import sys, re, json, hashlib, datetime, collections
import openpyxl

SUMBER = "DATABASE TRUCKING"
# Nama kolom Excel (beda antar sheet) -> kunci baku.
ALIAS = {"COSTOMER": "CUSTOMER", "NO. CONT": "KONT", "NO. CONTAINER": "KONT", "NO. B/L": "BL", "NAMA SUPIR": "SUPIR", "SUPIR": "SUPIR",
         "SJ/EIR/INVOICE": "SJEIR", "SJ/EIR": "SJEIR", "NO.": "NO", "NO": "NO", ".": "NO", "TUJUAN": "T1", "TUJUAN 2": "T2", "TUJUAN 3": "T3", "TUJUAN 4": "T4",
         "TGL. IN GUDANG": "TGLIN", "JAM IN.": "JAMIN", "TGL OUT GUDANG": "TGLOUT", "JAM OUT": "JAMOUT", "NO. INVOICE": "INV", "HARGA BELI": "BELI", "HARGA JUAL": "JUAL",
         "TYPE JOB": "JOB", "ISL/LIANI": "ENT", "EMPTY DEPO": "DEPO", "PICK UP": "PICK", "TGL KEGIATAN": "TGL", "NO POL": "NOPOL", "B. BONGKAR": "BBONGKAR",
         "B. INAP": "BINAP", "B. DOKUMEN": "BDOK", "TUSLAH & KAWALAN": "TUSLAH", "GATE PASS": "GATE", "TGL SELESAI BONGKAR": "TGLBONGKAR", "F/E": "FE"}
BIAYA = [("LOLO", "LOLO"), ("REPAIR", "Repair"), ("BBONGKAR", "B. Bongkar"), ("GATE", "Gate pass"), ("BINAP", "B. Inap"), ("TUSLAH", "Tuslah & Kawalan"), ("BDOK", "B. Dokumen"), ("PARKIR", "Parkir"), ("TOL", "Tol"), ("ASURANSI", "Asuransi")]
POLA_KONT = re.compile(r"^[A-Z]{4}\d{7}$")

def norm(h):
    return re.sub(r"\s+", " ", str(h if h is not None else "").replace("\xa0", " ")).strip().upper()

def kolom(hdr):
    """Peta indeks kolom -> kunci; kolom tanpa judul ditebak dari tetangga (ISL/LIANI, CUSTOMER, TYPE JOB, NO. CONTAINER)."""
    nm = [ALIAS.get(norm(h), norm(h)) if norm(h) else None for h in hdr]
    for i, n in enumerate(nm):
        if n is not None: continue
        p = next((nm[j] for j in range(i - 1, -1, -1) if nm[j]), None); q = next((nm[j] for j in range(i + 1, len(nm)) if nm[j]), None)
        if p == "NO" and q == "CUSTOMER": nm[i] = "ENT"
        elif p in ("NO", "ENT") and q == "SHIPMENT": nm[i] = "CUSTOMER"
        elif p == "SHIPMENT" and q in ("KONT", "BL"): nm[i] = "JOB"
        elif p in ("SHIPMENT", "JOB") and q == "BL": nm[i] = "KONT"
    return nm

def baca(path):
    """[(sheet, baris, {kunci: nilai})] dari semua sheet data (HARGA JUAL diabaikan); tiap blok punya header sendiri."""
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True); out = []
    for ws in wb.worksheets:
        if ws.title.upper().startswith("HARGA"): continue
        nm = None
        for i, r in enumerate(ws.iter_rows(values_only=True), 1):
            if "SHIPMENT" in [norm(c) for c in r] and norm(r[0]) in ("NO.", "NO", "."): nm = kolom(r); continue
            if nm is None: continue
            d = {n: r[k] for k, n in enumerate(nm) if n and k < len(r) and r[k] not in (None, "")}
            if any(k in d for k in ("CUSTOMER", "KONT", "SHIPMENT", "JOB", "PICK", "T1")): out.append((ws.title, i, d))
    return out

def teks(v): return re.sub(r"\s+", " ", str(v).replace("\xa0", " ")).strip() if v not in (None, "") else ""
def tanggal(v):
    if isinstance(v, datetime.datetime): return v.strftime("%Y-%m-%d")
    for f in ("%d-%b-%y", "%d-%b-%Y", "%d/%m/%Y", "%d/%m/%y", "%Y-%m-%d"):
        try: return datetime.datetime.strptime(str(v).strip(), f).strftime("%Y-%m-%d")
        except ValueError: pass
    return ""
def jam(v):
    if isinstance(v, (datetime.time, datetime.datetime)): return v.strftime("%H:%M")
    m = re.match(r"^(\d{1,2})[:.](\d{2})", str(v).strip()); return f"{int(m[1]):02d}:{m[2]}" if m else ""

def uang(v):
    """Nominal rupiah: angka, atau teks seperti 'Rp.3.700.000' / '135,000+132,600' (jumlah semua angka di dalamnya)."""
    if isinstance(v, bool) or v in (None, ""): return 0, ""
    if isinstance(v, (int, float)): return max(0, round(v)), ""
    if isinstance(v, datetime.datetime): return 0, ""
    t = str(v); tot = 0
    for m in re.findall(r"\d[\d.,]*", t):
        m = m.rstrip(".,")
        tot += int(re.sub(r"[.,]", "", m)) if re.fullmatch(r"\d{1,3}([.,]\d{3})*", m) else round(float(m.replace(",", ".")))
    return tot, teks(t) if not re.fullmatch(r"\s*(Rp\.?\s*)?[\d.,]+\s*", t, re.I) else ""

def armada(t):
    """Armada Distribusi {jenis, box} dari teks bebas (CDD S DRY, CDE LONG CHILLER, TWB, GRANDMAX...). None bila tak dikenali."""
    u = " " + re.sub(r"[^A-Z0-9]+", " ", norm(t)) + " "
    if re.search(r"GRAND ?MAX|L300|BLIND", u): j = "Blind Van"
    elif re.search(r" (TRONTON|TWB|WB|WINGBOX|TOWING|LOWBED|SELFLOADER) ", u): j = "Tronton"
    elif " FUSO " in u: j = "Fuso"
    elif re.search(r" CDD", u): j = "CDD" + (" Long" if re.search(r" CDD ?(L|LONG) | LONG ", u) else "")
    elif re.search(r" CDE", u): j = "CDE" + (" Long" if re.search(r" CDE ?(L|LONG) | LONG ", u) else "")
    else: return None
    box = "Reefer" if re.search(r"CHILL?ER|FROZEN", u) else "Wing box" if re.search(r" (TWB|WB|WINGBOX|WING) ", u) else "Losbak" if "LOSBAK" in u else "Bak" if " BAK " in u else "Box dry"
    return {"jenis": j, "box": "" if j == "Blind Van" else box}

JENIS = {"REPOAN": "repo", "REPO": "repo", "IMPORT": "impor", "EXPORT": "ekspor", "DOMESTIK": "domestik", "ONCALL": "distribusi", "LTL": "distribusi", "DAILYRENT": "distribusi", "DAILYRENT/STORAGE": "distribusi"}

def rekam(sheet, baris, x):
    """Satu baris Excel -> rekaman baku, atau (None, alasan) bila bukan data pengiriman."""
    job = re.sub(r"\s+", "", norm(x.get("JOB")))
    if job == "TYPEJOB": return None, "header"
    tgl = tanggal(x.get("TGL")) or tanggal(x.get("TGLIN"))
    kont = teks(x.get("KONT")).upper(); plat = teks(x.get("NOPOL")).upper(); cust = teks(x.get("CUSTOMER"))
    if not tgl: return None, "tanpa tanggal"
    if not (cust or kont or plat): return None, "tanpa isi"
    tebak = job not in JENIS
    jenis = JENIS.get(job) or ("repo" if POLA_KONT.match(kont) else "distribusi")
    teks_ar = " ".join(dict.fromkeys(t for t in (teks(x.get("TYPE")), teks(x.get("SIZE")), "" if POLA_KONT.match(kont) else kont) if t and not re.fullmatch(r"(LCL|LTL|FCL|FULL|\d+( OQ)?)", norm(t))))
    ukuran = re.sub(r"\s+", " ", norm(x.get("SIZE")))
    tipe = norm(x.get("TYPE")); tipe = tipe if tipe in ("DRY", "TNK", "RF", "FLT") else ""
    fe = {"FCL": "FCL", "FULL": "FCL", "LCL": "LCL", "LTL": "LCL", "MTY": "MTY", "EMPTY": "MTY", "EMTY DIRTY": "MTY"}.get(norm(x.get("FE")), "")
    biaya, catatan = [], [teks(x.get("CATATAN"))]
    for k, kat in BIAYA:
        n, sisa = uang(x.get(k))
        if n > 0: biaya.append({"kat": kat, "nom": n})
        if sisa: catatan.append(f"{kat}: {sisa}")
    rate, sisa = uang(x.get("BELI")); status = teks(x.get("STATUS")); rawbeli = teks(x.get("BELI")) if isinstance(x.get("BELI"), str) else ""
    if isinstance(x.get("TGLIN"), str) and not tanggal(x.get("TGLIN")): catatan.append(teks(x.get("TGLIN")))
    if sisa and not rate and not re.match(r"^(BATAL|CANCEL)", norm(sisa)): catatan.append(f"Harga beli: {sisa}")
    batal = next((s for s in (status, rawbeli) if re.match(r"^(BATAL|CANCEL)", norm(s))), "")
    vend = teks(x.get("VENDOR")); ent = norm(x.get("ENT"))
    t = [teks(x.get(k)) for k in ("T1", "T2", "T3", "T4")]
    return {
        "sheet": sheet, "baris": baris, "tgl": tgl, "jenis": jenis, "jobAsli": job, "tebak": tebak, "customer": cust, "consignee": teks(x.get("SHIPMENT")),
        "entitas": "LIANI" if ent in ("LPCL", "LIANI") else "ISL", "kontainer": kont if POLA_KONT.match(kont) else "", "ukuran": ukuran if re.fullmatch(r"\d+( OQ)?", ukuran) else "", "tipe": tipe,
        "bl": teks(x.get("BL")), "aju": teks(x.get("AJU")), "fe": fe, "feAsli": teks(x.get("FE")) if not fe else "", "depo": teks(x.get("DEPO")), "pick": teks(x.get("PICK")), "tujuan": [s for s in t if s],
        "vendor": "Internal" if norm(vend) in ("ISL", "") else vend, "plat": plat, "driver": teks(x.get("SUPIR")),
        "armada": armada(teks_ar) if jenis == "distribusi" else None, "armadaAsli": teks_ar if jenis == "distribusi" else "", "rate": rate, "biaya": biaya, "noInvoice": teks(x.get("INV")),
        "catatan": " · ".join(c for c in catatan if c), "statusAsli": status, "sjEir": teks(x.get("SJEIR")), "batal": teks(batal),
        "tglIn": tanggal(x.get("TGLIN")), "jamIn": jam(x.get("JAMIN")), "tglOut": tanggal(x.get("TGLOUT")), "jamOut": jam(x.get("JAMOUT")), "tglBongkar": tanggal(x.get("TGLBONGKAR")),
    }, ""

def kunci(r):
    """Kunci duplikat antar sheet: tgl kegiatan, kontainer|nopol, customer, pick up, tujuan 1."""
    return "|".join([r["tgl"], (r["kontainer"] or r["plat"]).upper(), r["customer"].upper(), r["pick"].upper(), (r["tujuan"] or [""])[0].upper()])

def isi(r): return sum(1 for v in r.values() if v not in ("", None, [], 0, False))

def main(masuk, keluar):
    baris = baca(masuk); ket = collections.Counter(); per_sheet = collections.Counter(); grup = {}; urut = []
    ocu = collections.Counter()  # urutan kemunculan kunci yang sama dalam satu sheet: baris kembar satu sheet tetap dua job
    for sheet, i, x in baris:
        r, alasan = rekam(sheet, i, x)
        if r is None: ket["dilewati: " + alasan] += 1; continue
        per_sheet[sheet] += 1; k = kunci(r); n = ocu[(sheet, k)]; ocu[(sheet, k)] += 1; kk = f"{k}#{n}"
        if n: ket["kembar dalam satu sheet (tetap disimpan)"] += 1
        if kk in grup:
            ket["duplikat antar sheet dibuang"] += 1
            if isi(r) > isi(grup[kk]): r["dupDari"] = grup[kk]["sheet"]; grup[kk] = r
            continue
        grup[kk] = r; urut.append(kk)
    job = []
    for kk in urut:
        r = grup[kk]; r["id"] = "imp-trk-" + hashlib.sha1(kk.encode()).hexdigest()[:10]; r.pop("dupDari", None); job.append(r)
    assert len({r["id"] for r in job}) == len(job), "ID bentrok"
    json.dump({"sumber": SUMBER, "job": job}, open(keluar, "w", encoding="utf-8"), ensure_ascii=False)
    print(f"Baris data dibaca: {sum(per_sheet.values())} dari {len(per_sheet)} sheet · job unik: {len(job)}")
    for a, b in ket.items(): print(f"  {a}: {b}")
    for j, n in collections.Counter(r["jenis"] for r in job).items(): print(f"  jenis {j}: {n}")
    print(f"  batal: {sum(1 for r in job if r['batal'])} · jenis ditebak (TYPE JOB kosong): {sum(1 for r in job if r['tebak'])} · armada Distribusi tak dikenali: {sum(1 for r in job if r['jenis'] == 'distribusi' and not r['armada'])}")
    print("  per sheet:", ", ".join(f"{a}={b}" for a, b in per_sheet.items()))

if __name__ == "__main__":
    if len(sys.argv) != 3: sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])

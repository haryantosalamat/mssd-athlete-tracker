/**
 * Pangkalan data Smart Athletics, disimpan dalam Google Sheet ini.
 * @OnlyCurrentDoc
 *
 * Salin skrip ini daripada panel "Kongsi" dalam app, kerana app akan mengisi KOD untuk anda.
 * Sesiapa yang tahu KOD boleh membaca dan mengubah data, jadi jangan letak KOD di tempat awam.
 */
const KOD = 'TUKAR_KOD_INI';
const NAMA_HELAIAN = 'data';
const TAJUK = ['kunci', 'versi', 'masa', 'oleh', 'dipadam', 'rekod'];
const KUNCI_SAH = /^(atlet|catatan|program|laporan|sasaran|tetapan)\/.{1,120}$/;

function doGet() {
  return ContentService.createTextOutput('Pangkalan data Smart Athletics aktif.');
}

// Terima { kod, sejak, ubah, oleh }: simpan perubahan, kemudian pulangkan semua rekod yang berubah selepas versi "sejak".
function doPost(e) {
  let hasil;
  try {
    const minta = JSON.parse(e.postData.contents);
    if (KOD.length < 12 || minta.kod !== KOD) hasil = { ok: false, ralat: 'kod' };
    else hasil = segerak(minta);
  } catch (err) {
    hasil = { ok: false, ralat: String((err && err.message) || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(hasil)).setMimeType(ContentService.MimeType.JSON);
}

function segerak(minta) {
  // Kunci memastikan dua guru yang menyimpan serentak diproses satu demi satu.
  const kunci = LockService.getScriptLock();
  kunci.waitLock(25000);
  try {
    const helaian = bukaHelaian();
    const n = helaian.getLastRow() - 1;
    const baris = n > 0 ? helaian.getRange(2, 1, n, TAJUK.length).getValues() : [];
    let versi = baris.reduce((m, b) => Math.max(m, Number(b[1]) || 0), 0);
    const ubah = Array.isArray(minta.ubah) ? minta.ubah : [];
    if (ubah.length) {
      const versiBaharu = versi + 1;
      let ditulis = false;
      const masa = new Date().toISOString();
      const oleh = String(minta.oleh || '').replace(/^[=+\-@'\s]+/, '').slice(0, 60);
      const cari = new Map(baris.map((b, i) => [b[0], i]));
      ubah.forEach(op => {
        if (!KUNCI_SAH.test(op.k)) return;
        const i = cari.get(op.k);
        const ada = i !== undefined && !baris[i][4];
        if (!ada && !op.baru) return; // rekod sudah dipadam oleh guru lain
        const lama = i !== undefined ? JSON.parse(baris[i][5]) : {};
        const teks = JSON.stringify(op.d ? lama : terapkan(ada ? lama : {}, op));
        if (teks.length > 45000) throw new Error('Rekod terlalu besar: ' + op.k);
        const b = [op.k, versiBaharu, masa, oleh, op.d ? 'ya' : '', teks];
        if (i === undefined) { cari.set(op.k, baris.length); baris.push(b); } else baris[i] = b;
        ditulis = true;
      });
      // Versi naik hanya jika ada baris ditulis. Jika tidak, versi yang sama akan diguna semula
      // untuk perubahan guru lain, dan telefon ini akan terlepas perubahan itu.
      if (ditulis) {
        versi = versiBaharu;
        const kurang = baris.length + 1 - helaian.getMaxRows();
        if (kurang > 0) helaian.insertRowsAfter(helaian.getMaxRows(), kurang + 200);
        helaian.getRange(2, 1, baris.length, TAJUK.length).setValues(baris);
        SpreadsheetApp.flush();
      }
    }
    const sejak = Number(minta.sejak) || 0;
    return { ok: true, versi: versi, rekod: baris.filter(b => Number(b[1]) > sejak)
      .map(b => b[4] ? { k: b[0], d: 1 } : { k: b[0], r: JSON.parse(b[5]) }) };
  } finally {
    kunci.releaseLock();
  }
}

// Ubah medan yang dihantar sahaja. p = medan baharu, h = medan dibuang, t/b = tambah/buang item senarai.
function terapkan(rekod, op) {
  const r = Object.assign({}, rekod, op.p || {});
  (op.h || []).forEach(m => delete r[m]);
  Object.keys(op.b || {}).forEach(m => { r[m] = (r[m] || []).filter(x => op.b[m].indexOf(x) < 0); });
  Object.keys(op.t || {}).forEach(m => { r[m] = (r[m] || []).concat(op.t[m].filter(x => (r[m] || []).indexOf(x) < 0)); });
  return r;
}

function bukaHelaian() {
  const buku = SpreadsheetApp.getActiveSpreadsheet();
  let h = buku.getSheetByName(NAMA_HELAIAN);
  if (!h) {
    h = buku.insertSheet(NAMA_HELAIAN);
    h.getRange(1, 1, 1, TAJUK.length).setValues([TAJUK]);
    h.setFrozenRows(1);
  }
  return h;
}

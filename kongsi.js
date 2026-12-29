// ============================================================
// Kongsi data antara guru.
// Setiap telefon masih menyimpan salinan sendiri (jadi app berfungsi tanpa internet),
// dan menghantar PERUBAHAN sahaja ke Google Sheet melalui apps-script/Kod.gs.
// Alamat dan kod pasukan disimpan dalam telefon, bukan dalam repo ini, kerana repo ini awam.
// ============================================================

const KUNCI_KONGSI = 'mssd-kongsi';
const KUNCI_SEBELUM = 'mssd-sebelum-kongsi';
const SELANG_SEMAK = 30000;
const SENARAI_KONGSI = ['atlet', 'catatan', 'program', 'laporan'];

// ---------- Tukar data app <-> rekod berasingan ----------
const salin = (x) => JSON.parse(JSON.stringify(x));
const sama = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function keRekod(d) {
  const r = {};
  SENARAI_KONGSI.forEach(s => (d[s] || []).forEach(x => { r[`${s}/${x.id}`] = x; }));
  Object.entries(d.sasaran || {}).forEach(([k, v]) => { r['sasaran/' + k] = { v }; });
  if (d.telefon) r['tetapan/telefon'] = { v: d.telefon };
  return salin(r);
}
function dariRekod(rekod, d) {
  const baru = { ...d, sasaran: {}, telefon: '' };
  SENARAI_KONGSI.forEach(s => { baru[s] = []; });
  Object.entries(salin(rekod)).forEach(([k, r]) => {
    const i = k.indexOf('/'), s = k.slice(0, i);
    if (s === 'sasaran') baru.sasaran[k.slice(i + 1)] = r.v;
    else if (s === 'tetapan') baru.telefon = r.v;
    else baru[s].push(r);
  });
  return baru;
}

// ---------- Kira dan terapkan perubahan ----------
function beza(lama, baru) {
  const ops = [];
  for (const k of Object.keys(baru)) {
    const a = lama[k], b = baru[k];
    if (!a) { ops.push({ k, baru: 1, p: b }); continue; }
    if (sama(a, b)) continue;
    const op = { k, p: {}, h: Object.keys(a).filter(m => !(m in b)), t: {}, b: {} };
    for (const m of Object.keys(b)) {
      if (sama(a[m], b[m])) continue;
      // Senarai acara atlet: hantar item yang ditambah/dibuang, supaya dua guru boleh menambah acara serentak.
      if (m === 'acara' && Array.isArray(a[m]) && Array.isArray(b[m])) {
        op.t[m] = b[m].filter(x => !a[m].includes(x));
        op.b[m] = a[m].filter(x => !b[m].includes(x));
      } else op.p[m] = b[m];
    }
    // Susunan medan atau item yang berbeza sahaja bukan perubahan
    if ([op.p, op.t.acara || [], op.b.acara || [], op.h].some(x => Object.keys(x).length)) ops.push(op);
  }
  for (const k of Object.keys(lama)) if (!baru[k]) ops.push({ k, d: 1 });
  return ops;
}
// Sama seperti terapkan() dalam Kod.gs
function terapOp(rekod, ops) {
  const hasil = { ...rekod };
  for (const op of ops) {
    if (op.d) { delete hasil[op.k]; continue; }
    if (!hasil[op.k] && !op.baru) continue;
    const r = { ...hasil[op.k], ...op.p };
    (op.h || []).forEach(m => delete r[m]);
    Object.entries(op.b || {}).forEach(([m, x]) => { r[m] = (r[m] || []).filter(y => !x.includes(y)); });
    Object.entries(op.t || {}).forEach(([m, x]) => { r[m] = [...(r[m] || []), ...x.filter(y => !(r[m] || []).includes(y))]; });
    hasil[op.k] = r;
  }
  return hasil;
}
function terapRekod(asas, rekod) {
  const hasil = { ...asas };
  rekod.forEach(x => { if (x.d) delete hasil[x.k]; else hasil[x.k] = x.r; });
  return hasil;
}

// Kali pertama menyertai: tambah catatan yang sudah ada dalam telefon ini, tetapi jangan timpa atau padam data pasukan.
function gabungSertai(tempatan, pasukan, dipadam) {
  const asal = keRekod(dataAsal());
  const d = salin(tempatan);
  // Atlet sama yang ditambah berasingan pada dua telefon: guna id pasukan
  const ikutNama = {};
  Object.entries(pasukan).forEach(([k, r]) => { if (k.startsWith('atlet/')) ikutNama[r.nama] = r.id; });
  const tukar = {};
  d.atlet.forEach(a => { if (!asal['atlet/' + a.id] && !pasukan['atlet/' + a.id] && ikutNama[a.nama]) tukar[a.id] = ikutNama[a.nama]; });
  const idBaru = (x) => tukar[x] || x;
  d.atlet.forEach(a => {
    if (!tukar[a.id]) return;
    const p = pasukan['atlet/' + tukar[a.id]];
    a.acara = [...p.acara, ...a.acara.filter(x => !p.acara.includes(x))];
  });
  const acaraTambahan = d.atlet.filter(a => tukar[a.id])
    .map(a => ({ k: 'atlet/' + tukar[a.id], t: { acara: a.acara } }));
  d.atlet = d.atlet.filter(a => !tukar[a.id]);
  d.catatan.forEach(c => { c.atletId = idBaru(c.atletId); });
  (d.laporan || []).forEach(l => { l.atletId = idBaru(l.atletId); });
  (d.program || []).forEach(p => { p.atlet = p.atlet.map(idBaru); });

  const kini = keRekod(d);
  const ops = beza(asal, kini).filter(op => {
    if (op.d || dipadam.has(op.k)) return false;
    const p = pasukan[op.k];
    if (op.baru) return !p;
    if (!p) return false;
    // Medan yang sudah diubah oleh pasukan kekal
    Object.keys(op.p).forEach(m => { if (!sama(p[m], asal[op.k][m])) delete op.p[m]; });
    op.h = [];
    op.b = {};
    return true;
  });
  const hasil = terapOp(pasukan, [...ops, ...acaraTambahan]);
  Object.keys(hasil).forEach(k => {
    if (/^(catatan|laporan)\//.test(k) && !pasukan[k] && !hasil['atlet/' + hasil[k].atletId]) delete hasil[k];
  });
  return hasil;
}

// ---------- Hubungan dengan Google Sheet ----------
let kongsi = null; // { u: alamat, k: kod, nama, versi, asas }
try { kongsi = JSON.parse(localStorage.getItem(KUNCI_KONGSI)); } catch {}
let masaSemak = null; // kali terakhir data pasukan berjaya disemak
let sedangSegerak = false, perluUlang = false, ralatKongsi = '', paparTertunda = false, pemasa = null;

async function panggil(u, badan) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 60000);
  try {
    // Tiada header Content-Type khas: Apps Script tidak menyokong semakan CORS "preflight"
    const r = await fetch(u, { method: 'POST', body: JSON.stringify(badan), signal: c.signal });
    const j = await r.json();
    if (!j.ok) throw Object.assign(new Error(j.ralat), { pelayan: true });
    return j;
  } finally { clearTimeout(t); }
}
function simpanKongsi() {
  localStorage.setItem(KUNCI, JSON.stringify(data));
  localStorage.setItem(KUNCI_KONGSI, JSON.stringify(kongsi));
}
const belumHantar = () => kongsi ? beza(kongsi.asas, keRekod(data)).length : 0;

async function segerak() {
  if (!kongsi) return;
  if (sedangSegerak) { perluUlang = true; return; }
  sedangSegerak = true;
  paparStatusKongsi();
  const sesi = kongsi;
  try {
    const dihantar = keRekod(data);
    const j = await panggil(sesi.u, { kod: sesi.k, sejak: sesi.versi, ubah: beza(sesi.asas, dihantar), oleh: sesi.nama });
    if (kongsi !== sesi) return; // perkongsian dihentikan semasa menunggu
    // Catatan yang dibuat semasa menunggu jawapan masih perlu dikekalkan
    const kini = keRekod(data);
    sesi.asas = terapRekod(sesi.asas, j.rekod);
    sesi.versi = Math.max(sesi.versi, j.versi);
    const gabung = terapOp(sesi.asas, beza(dihantar, kini));
    const berubah = beza(kini, gabung).length > 0;
    if (berubah) data = dariRekod(gabung, data);
    simpanKongsi();
    ralatKongsi = '';
    masaSemak = new Date();
    if (berubah) paparDataBaharu();
  } catch (e) {
    ralatKongsi = !e.pelayan ? 'talian' : e.message === 'kod' ? 'kod' : e.message;
  } finally {
    sedangSegerak = false;
    paparStatusKongsi();
    if (perluUlang) { perluUlang = false; if (!ralatKongsi) segerak(); }
  }
}
// Dipanggil oleh simpan() dalam app.js
function dataDisimpan() {
  if (!kongsi) return;
  paparTertunda = false;
  paparStatusKongsi();
  clearTimeout(pemasa);
  pemasa = setTimeout(segerak, 800);
}

// Jangan lukis semula skrin ketika guru sedang menaip atau membuka kad.
function paparDataBaharu(paksa) {
  const sibuk = document.querySelector('.tab.active details[open]') || (document.activeElement && document.activeElement.matches('main input, main select, main textarea'));
  if (sibuk && !paksa) { paparTertunda = true; return; }
  paparTertunda = false;
  paparSemua(); paparSasaran();
  if (typeof PLAN !== 'undefined') paparPlan();
  paparStatusKongsi();
}

const rawak = (n) => {
  const huruf = 'abcdefghjkmnpqrstuvwxyz23456789';
  return [...crypto.getRandomValues(new Uint32Array(n))].map(x => huruf[x % huruf.length]).join('');
};
const alamatSah = (u) => /^https:\/\/script\.google\.com\/(a\/macros\/[^/]+|macros)\/s\/[\w-]+\/exec$/.test(u) ||
  (location.hostname === 'localhost' && u.startsWith('http://localhost:'));
const pautanJemputan = () => `${location.origin}${location.pathname}#sertai=${kod({ u: kongsi.u, k: kongsi.k })}`;
function bacaJemputan(teks) {
  const m = String(teks).match(/#sertai=([\w-]+)/);
  try {
    const j = m && nyahkod(m[1]);
    return j && alamatSah(j.u) && typeof j.k === 'string' ? j : null;
  } catch { return null; }
}

async function sertai(u, k, nama) {
  const j = await panggil(u, { kod: k, sejak: 0, ubah: [] });
  localStorage.setItem(KUNCI_SEBELUM, JSON.stringify(data));
  const pasukan = terapRekod({}, j.rekod);
  if (j.versi > 0) data = dariRekod(gabungSertai(data, pasukan, new Set(j.rekod.filter(x => x.d).map(x => x.k))), data);
  kongsi = { u, k, nama, versi: j.versi, asas: pasukan };
  simpanKongsi();
  await segerak();
  paparDataBaharu(true);
}

// Pulihkan backup semasa berkongsi: tambah rekod yang hilang sahaja, supaya kerja guru lain tidak ditimpa.
function pulihkanKongsi(d) {
  const kini = keRekod(data), lama = keRekod(d);
  const hilang = Object.keys(lama).filter(k => !kini[k]);
  hilang.forEach(k => { kini[k] = lama[k]; });
  data = dariRekod(kini, data);
  return hilang.length;
}

// ---------- Paparan ----------
function paparStatusKongsi() {
  const s = el('#status-kongsi');
  const n = belumHantar();
  const [kelas, teks] = !kongsi ? ['', 'Data pada telefon ini sahaja. Tekan untuk kongsi dengan guru lain']
    : paparTertunda ? ['baharu', 'Ada data baharu daripada guru lain. Tekan untuk papar']
    : ralatKongsi === 'kod' ? ['ralat', 'Kod pasukan sudah ditukar. Minta pautan jemputan baharu']
    : ralatKongsi === 'talian' ? ['ralat', `Tidak dapat berhubung.${n ? ` ${n} perubahan disimpan pada telefon ini dan akan dihantar nanti` : ' Akan dicuba semula'}`]
    : ralatKongsi ? ['ralat', 'Data belum dihantar: ' + ralatKongsi]
    : n ? ['', `Menghantar ${n} perubahan...`]
    : ['ok', '✓ Dikongsi dengan pasukan' + (masaSemak ? ` · disemak ${String(masaSemak.getHours()).padStart(2, '0')}:${String(masaSemak.getMinutes()).padStart(2, '0')}` : '')];
  s.className = kelas;
  s.textContent = teks;
}

function bukaKongsi(jemputan) {
  document.querySelectorAll('nav button, .tab').forEach(x => x.classList.remove('active'));
  el('#kongsi').classList.add('active');
  paparKongsi(jemputan);
  window.scrollTo(0, 0);
}

function paparKongsi(jemputan) {
  const v = el('#kongsi');
  if (kongsi) {
    const teks = `Jemputan guru untuk mengemas kini data atlet SMK Arshad. Buka pautan ini, isi nama anda, kemudian tekan Sertai. Jangan kongsi pautan ini kepada orang lain:\n${pautanJemputan()}`;
    v.innerHTML = `
      <h2>Data dikongsi</h2>
      <p>Anda menyertai sebagai <b>${esc(kongsi.nama)}</b>. Perubahan anda dihantar secara automatik, dan data guru lain disemak setiap 30 saat ketika app dibuka.</p>
      <h2>Jemput guru lain</h2>
      <p class="hint">Sesiapa yang ada pautan ini boleh melihat, mengubah dan memadam data. Hantar terus kepada guru sahaja.</p>
      <div class="actions">
        <a class="btn-wa" target="_blank" rel="noopener" href="${esc(pautanWA('', teks))}">Jemput via WhatsApp</a>
        <button id="kg-salin">Salin pautan jemputan</button>
      </div>
      <details class="card kg-lain"><summary><b>Tukar kod pasukan</b></summary>
        <p class="hint">Guna jika pautan jemputan terlepas kepada orang lain. Ketua: tukar nilai KOD dalam Apps Script (sekurang-kurangnya 12 aksara), tekan Deploy, Manage deployments, Edit, Version: New version, Deploy. Kemudian isi kod yang sama di sini dan jemput semula guru.</p>
        <form id="kg-kod"><input name="kod" minlength="12" placeholder="Kod baharu" autocomplete="off" required><button>Simpan kod</button></form>
      </details>
      <p><button id="kg-henti" class="kg-henti">Berhenti berkongsi pada telefon ini</button></p>`;
    el('#kg-salin').onclick = async (e) => { await navigator.clipboard.writeText(pautanJemputan()); e.target.textContent = 'Disalin!'; };
    el('#kg-kod').onsubmit = async (e) => {
      e.preventDefault();
      kongsi.k = e.target.kod.value.trim(); simpanKongsi();
      await segerak(); paparKongsi();
    };
    el('#kg-henti').onclick = () => {
      const n = belumHantar();
      if (!confirm((n ? `${n} perubahan belum dihantar kepada pasukan. ` : '') + 'Berhenti berkongsi? Data kekal pada telefon ini, tetapi tidak lagi dikemas kini.')) return;
      kongsi = null; ralatKongsi = ''; localStorage.removeItem(KUNCI_KONGSI);
      paparStatusKongsi(); paparKongsi();
    };
    return;
  }
  v.innerHTML = `
    <h2>Sertai pasukan</h2>
    <form id="kg-sertai">
      ${jemputan ? '<p>Anda dijemput untuk mengemas kini data atlet bersama guru lain. Catatan yang sudah ada dalam telefon ini akan ditambah kepada data pasukan.</p>'
        : '<textarea name="pautan" rows="3" placeholder="Tampal pautan jemputan daripada ketua pasukan" required></textarea>'}
      <input name="nama" placeholder="Nama anda, contoh: Cikgu Ali" maxlength="40" required>
      <button>Sertai</button>
      <p class="kg-ralat" role="alert"></p>
    </form>
    ${jemputan ? '' : `<details class="card kg-lain" id="kg-mula"><summary><b>Saya ketua: sediakan pangkalan data</b></summary>
      <p class="hint">Sekali sahaja, lebih mudah menggunakan komputer. Guna akaun Gmail peribadi jika akaun sekolah tidak membenarkan pilihan "Anyone".</p>
      <ol>
        <li>Buka <a href="https://sheets.new" target="_blank" rel="noopener">Google Sheet baharu</a> dan namakan "Data Smart Athletics".</li>
        <li>Tekan <b>Extensions</b>, kemudian <b>Apps Script</b>. Padam semua kod yang ada.</li>
        <li>Salin skrip ini, tampal di sana, dan tekan ikon simpan.
          <textarea id="kg-skrip" rows="4" readonly>Memuatkan skrip...</textarea>
          <button type="button" id="kg-salin-skrip" disabled>Salin skrip</button></li>
        <li>Tekan <b>Deploy</b>, <b>New deployment</b>, ikon gear, <b>Web app</b>. Pilih Execute as: <b>Me</b> dan Who has access: <b>Anyone</b>. Tekan <b>Deploy</b>.</li>
        <li>Tekan <b>Authorize access</b>. Jika Google memberi amaran "hasn't verified this app", tekan <b>Advanced</b>, kemudian <b>Go to</b>. Amaran ini muncul kerana skrip itu milik anda sendiri.</li>
        <li>Salin <b>Web app URL</b> dan tampal di sini:</li>
      </ol>
      <form id="kg-sedia">
        <input name="alamat" placeholder="https://script.google.com/macros/s/.../exec" required>
        <input name="nama" placeholder="Nama anda, contoh: Cikgu Ali" maxlength="40" required>
        <button>Mula berkongsi</button>
        <p class="kg-ralat" role="alert"></p>
      </form>
      <p class="hint">Jangan ubah atau susun semula Google Sheet itu dengan tangan. Kemas kini data melalui app.</p>
    </details>`}`;

  const cuba = async (borang, u, k) => {
    const r = borang.querySelector('.kg-ralat'), b = borang.querySelector('button');
    r.textContent = ''; b.disabled = true; b.textContent = 'Menyambung...';
    try {
      await sertai(u, k, borang.nama.value.trim());
      localStorage.removeItem('mssd-kod-sedia');
      if (location.hash) history.replaceState(null, '', location.pathname + location.search);
      paparKongsi();
    } catch (e) {
      r.textContent = !e.pelayan ? 'Tidak dapat berhubung. Semak internet, dan ketua perlu pastikan "Who has access" ialah Anyone.'
        : e.message === 'kod' ? 'Kod tidak sepadan. Minta pautan jemputan baharu, atau salin dan deploy skrip sekali lagi.' : 'Ralat: ' + e.message;
      b.disabled = false; b.textContent = 'Cuba lagi';
    }
  };
  el('#kg-sertai').onsubmit = (e) => {
    e.preventDefault();
    const j = jemputan || bacaJemputan(e.target.pautan.value);
    if (!j) { e.target.querySelector('.kg-ralat').textContent = 'Pautan jemputan tidak sah. Salin keseluruhan pautan.'; return; }
    cuba(e.target, j.u, j.k);
  };
  if (jemputan) return;

  // Kod dijana sekali dan diingati, supaya ia sepadan walaupun halaman dimuat semula semasa persediaan
  const kodSedia = localStorage.getItem('mssd-kod-sedia') || rawak(20);
  localStorage.setItem('mssd-kod-sedia', kodSedia);
  el('#kg-mula').ontoggle = async () => {
    const kotak = el('#kg-skrip'), b = el('#kg-salin-skrip');
    if (!b.disabled) return;
    try {
      const r = await fetch('apps-script/Kod.gs?v=202612291300');
      if (!r.ok) throw new Error();
      kotak.value = (await r.text()).replace('TUKAR_KOD_INI', kodSedia);
      b.disabled = false;
    } catch { kotak.value = 'Skrip gagal dimuatkan. Tutup dan buka semula bahagian ini.'; }
  };
  el('#kg-salin-skrip').onclick = async (e) => {
    try { await navigator.clipboard.writeText(el('#kg-skrip').value); e.target.textContent = 'Disalin!'; } catch { el('#kg-skrip').select(); }
  };
  el('#kg-sedia').onsubmit = (e) => {
    e.preventDefault();
    const u = e.target.alamat.value.trim();
    if (!alamatSah(u)) { e.target.querySelector('.kg-ralat').textContent = 'Alamat mesti bermula dengan https://script.google.com dan berakhir dengan /exec.'; return; }
    cuba(e.target, u, kodSedia);
  };
}

// ---------- Mula ----------
function semakJemputan() {
  const j = bacaJemputan(location.hash);
  if (!j) return;
  if (kongsi && kongsi.u === j.u) {
    kongsi.k = j.k; simpanKongsi();
    history.replaceState(null, '', location.pathname + location.search);
    segerak();
  } else if (kongsi) alert('Telefon ini sudah menyertai pasukan lain. Berhenti berkongsi dahulu, kemudian buka semula pautan jemputan.');
  else bukaKongsi(j);
}
if (!pk) { // paparan atlet (?p=) tidak pernah menyentuh data pasukan
  el('#status-kongsi').onclick = () => paparTertunda ? paparDataBaharu(true) : bukaKongsi();
  paparStatusKongsi();
  semakJemputan();
  segerak();
  setInterval(() => { if (!document.hidden) segerak(); }, SELANG_SEMAK);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) segerak(); });
  window.addEventListener('online', segerak);
  window.addEventListener('hashchange', semakJemputan);
  // App dibuka dalam dua tab: ambil data yang disimpan oleh tab satu lagi
  window.addEventListener('storage', (e) => {
    if (e.key !== KUNCI && e.key !== KUNCI_KONGSI) return;
    data = muat();
    try { kongsi = JSON.parse(localStorage.getItem(KUNCI_KONGSI)); } catch {}
    paparDataBaharu(); paparStatusKongsi();
  });
}

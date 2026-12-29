// ============================================================
// Penjejak Atlet SMK Arshad untuk MSSD Kota Belud
// Data awal: seed-mssd-2026.js (keputusan MSSD 2026).
// Data disimpan dalam pelayar (localStorage) pada peranti ini,
// dan dikongsi antara guru melalui kongsi.js jika diaktifkan.
// ============================================================

const SASARAN_EMAS = 10;
const KUNCI = 'mssd-tracker-v2';
const NAMA_KATEGORI = { L15: 'Lelaki 15', P15: 'Perempuan 15', L18: 'Lelaki 18', P18: 'Perempuan 18',
  LT: 'Lelaki Terbuka', PT: 'Perempuan Terbuka', CT: 'Campuran Terbuka' };

// ---------- Simpan & muat data ----------
function dataAsal() {
  return {
    acara: SEED.acara,
    atlet: SEED.atlet.map(a => ({ ...a, tamat: false })),
    catatan: SEED.catatan,
    sasaran: {},
  };
}
function muat() {
  try {
    const d = JSON.parse(localStorage.getItem(KUNCI));
    if (d && Array.isArray(d.atlet)) return d;
  } catch {}
  return dataAsal();
}
let data = muat();
function simpan() { localStorage.setItem(KUNCI, JSON.stringify(data)); paparSemua(); dataDisimpan(); }

// ---------- Fungsi bantu ----------
const el = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
// Tarikh ikut waktu peranti. toISOString() guna UTC, jadi sebelum 8 pagi di Malaysia ia memberi tarikh semalam.
function tarikhHariIni() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const cariAcara = (key) => data.acara.find(a => a.key === key);
const cariAtlet = (aid) => data.atlet.find(a => a.id === aid);
const lebihBaik = (jenis, a, b) => jenis === 'masa' ? a < b : a > b;

// 137.81 -> "2:17.81"; 11.5 -> "11.50s"; 14.19 m -> "14.19m"
function format(nilai, jenis) {
  if (nilai == null) return '-';
  if (jenis === 'jarak') return nilai.toFixed(2) + 'm';
  if (jenis === 'mata') return nilai + ' mata';
  if (nilai >= 60) {
    const m = Math.floor(nilai / 60), s = (nilai - m * 60).toFixed(2).padStart(5, '0');
    return `${m}:${s}`;
  }
  return nilai.toFixed(2) + 's';
}
// "2:17.81" -> 137.81; "11.45" -> 11.45
function baca(teks) {
  teks = teks.trim().replace(',', '.');
  const m = teks.match(/^(\d+):(\d+(?:\.\d+)?)$/);
  if (m) return +m[1] * 60 + +m[2];
  const n = parseFloat(teks);
  return isNaN(n) ? null : n;
}

const sasaranFor = (ac) => data.sasaran[ac.key] ?? ac.emas;

// Rekod terbaik seorang atlet dalam satu acara
function terbaik(aid, key) {
  const ac = cariAcara(key);
  return data.catatan.filter(c => c.atletId === aid && c.acara === key)
    .reduce((best, c) => best == null || lebihBaik(ac.jenis, c.nilai, best.nilai) ? c : best, null);
}

// Jurang dalam peratus (positif = belum capai)
function jurangPeratus(ac, nilai) {
  const s = sasaranFor(ac);
  if (nilai == null || !s) return null;
  return (ac.jenis === 'masa' ? (nilai - s) : (s - nilai)) / s * 100;
}

// ---------- Paparan: Peluang Emas ----------
function analisisAcara() {
  return data.acara.map(ac => {
    const calon = data.atlet.filter(a => !a.tamat && a.acara.includes(ac.key))
      .map(a => ({ a, best: terbaik(a.id, ac.key) }))
      .filter(x => x.best)
      .sort((x, y) => lebihBaik(ac.jenis, x.best.nilai, y.best.nilai) ? -1 : 1);
    const top = calon[0];
    return { ac, calon, top, jurang: top ? jurangPeratus(ac, top.best.nilai) : null };
  });
}

// Catatan terbaru yang dimasukkan oleh mana-mana guru. Senarai acara di bawahnya hanya menunjukkan rekod TERBAIK,
// jadi catatan yang tidak memecahkan rekod atlet hanya kelihatan di sini dan dalam tab Catat.
function paparTerkini() {
  const baris = data.catatan.filter(c => !c.id.startsWith('m26-')).slice(-5).reverse().map(c => {
    const a = cariAtlet(c.atletId), ac = cariAcara(c.acara);
    if (!a || !ac) return '';
    const best = terbaik(a.id, ac.key);
    return `<div class="row"><span>${butangNama(a)} <small>${esc(ac.kategori)} ${esc(ac.acara)} · ${esc(c.tarikh)}${c.oleh ? ' · oleh ' + esc(c.oleh) : ''}</small></span>
      <span class="nilai">${format(c.nilai, ac.jenis)}<small>${best.id === c.id ? 'terbaik' : 'terbaik ' + format(best.nilai, ac.jenis)}</small></span></div>`;
  }).join('');
  el('#terkini').innerHTML = baris ? `<div class="card terkini"><b>Kemas kini terkini</b>${baris}</div>` : '';
}

function paparEmas() {
  paparTerkini();
  const semua = analisisAcara();
  const capai = semua.filter(x => x.jurang != null && x.jurang <= 0).length;
  const dekat = semua.filter(x => x.jurang != null && x.jurang > 0 && x.jurang <= 3).length;
  const emas2026 = data.acara.filter(a => a.pasukanPemenang === 'SMK ARSHAD').length;
  el('#ringkasan').innerHTML = `
    <div class="stats">
      <div><b>${capai}</b><span>acara sudah capai standard emas</span></div>
      <div><b>${dekat}</b><span>acara dalam lingkungan 3%</span></div>
      <div><b>${SASARAN_EMAS}</b><span>sasaran emas 2027</span></div>
    </div>
    <p class="hint">SMK Arshad memenangi ${emas2026} emas di MSSD 2026. Atlet bertanda "tamat sekolah" tidak dikira.</p>`;

  const kat = el('#tapis-kategori').value;
  const adaSahaja = el('#tapis-ada').checked;
  const senarai = semua
    .filter(x => !kat || x.ac.kategori === kat)
    .filter(x => !adaSahaja || x.top)
    .sort((x, y) => (x.jurang ?? Infinity) - (y.jurang ?? Infinity));

  el('#senarai-emas').innerHTML = senarai.map(({ ac, calon, top, jurang }) => {
    const kelas = jurang == null ? '' : jurang <= 0 ? 'capai' : jurang <= 3 ? 'dekat' : 'jauh';
    const status = jurang == null ? 'Tiada atlet / catatan'
      : jurang <= 0 ? 'Capai standard emas' : `Kurang ${jurang.toFixed(1)}%`;
    const pemenang = ac.pasukanPemenang ? `Emas 2026: ${format(ac.emas, ac.jenis)} (${esc(ac.pasukanPemenang)})` : '';
    return `<details class="card ${kelas}">
      <summary>
        <div><b>${esc(ac.kategori)} · ${esc(ac.acara)}</b>
          <small>${top ? butangNama(top.a) + ' ' + format(top.best.nilai, ac.jenis) : '-'} · sasaran ${format(sasaranFor(ac), ac.jenis)}</small></div>
        <span class="badge">${status}</span>
      </summary>
      <p class="hint">${pemenang}${ac.rekodMSSD ? ' · Rekod MSSD: ' + esc(ac.rekodMSSD) : ''}</p>
      ${calon.map(c => `<div class="row"><span>${butangNama(c.a)}</span><span>${format(c.best.nilai, ac.jenis)}</span></div>`).join('') || '<p class="hint">Belum ada atlet SMK Arshad dalam acara ini.</p>'}
    </details>`;
  }).join('');
}

// ---------- Paparan: semua rekod seorang atlet ----------
const butangNama = (a) => `<button type="button" class="nama-atlet" data-rekod="${esc(a.id)}">${esc(a.nama)}</button>`;
// Nota daripada buku keputusan mengandungi syarat kelayakan yang tidak berguna di sini
const kemasNota = (n) => String(n || '').replace(/\s+\d+ tempat teratas \(q\) dan/, '');

// Setiap catatan disimpan berasingan dalam data.catatan; di sini semuanya dikumpul mengikut acara, terbaru di atas.
function rekodAtlet(a) {
  const punya = data.catatan.filter(c => c.atletId === a.id && cariAcara(c.acara));
  const kump = [...new Set([...a.acara, ...punya.map(c => c.acara)])].map(cariAcara).filter(Boolean).map(ac => {
    const best = terbaik(a.id, ac.key);
    return { tajuk: `${ac.acara} (${ac.kategori})`, rekod: punya.filter(c => c.acara === ac.key)
      .map(c => ({ tarikh: c.tarikh, teks: format(c.nilai, ac.jenis), nota: kemasNota(c.nota), oleh: c.oleh, terbaik: c.id === best.id })) };
  });
  // Ujian jarak lain (contoh jalan kaki 1 km) tiada acara sepadan, jadi ia hanya ada dalam laporan atlet
  const lain = (data.laporan || []).filter(l => l.atletId === a.id).flatMap(l => (l.ujian || [])
    .filter(([n], i) => !data.catatan.some(c => c.id === `lap-${l.id}-${i}`) && !data.acara.some(ac => `${ac.kategori} ${ac.acara}` === n))
    .map(([n, j, v]) => ({ tarikh: l.tarikh, teks: format(v, j), nota: n + (l.nota ? ': ' + l.nota : '') })));
  if (lain.length) kump.push({ tajuk: 'Ujian lain', rekod: lain });
  kump.forEach(k => k.rekod.reverse().sort((x, y) => y.tarikh.localeCompare(x.tarikh)));
  return kump;
}
const bilRekod = (kump) => kump.reduce((n, k) => n + k.rekod.length, 0);
const htmlRekod = (kump) => kump.map(k => `<div class="rekod-acara">
  <h3>${esc(k.tajuk)} <small>${k.rekod.length} rekod</small></h3>
  ${k.rekod.map(x => `<div class="row"><span>${esc(x.tarikh)}<small>${[x.nota, x.oleh && 'oleh ' + x.oleh].filter(Boolean).map(esc).join(' · ')}</small></span>
    <span class="nilai">${x.teks}${x.terbaik ? '<small class="terbaik">terbaik</small>' : ''}</span></div>`).join('') || '<p class="hint">Belum ada rekod.</p>'}
</div>`).join('');

let rekodDibuka = null; // id atlet yang rekodnya sedang dipaparkan
function paparRekod() {
  const d = el('#rekod-atlet'), a = rekodDibuka && cariAtlet(rekodDibuka);
  if (!a) { if (d.open) d.close(); return; }
  const kump = rekodAtlet(a);
  el('#rekod-isi').innerHTML = `<h2>${esc(a.nama)}</h2>
    <p class="hint">${esc(NAMA_KATEGORI[a.kategori] || a.kategori)} · ${bilRekod(kump)} rekod</p>${htmlRekod(kump)}`;
  if (!d.open) { d.showModal(); d.scrollTop = 0; }
}
el('#rekod-atlet').onclose = () => { rekodDibuka = null; };
el('#rekod-atlet').onclick = (e) => { if (e.target.id === 'rekod-atlet' || e.target.id === 'rekod-tutup') el('#rekod-atlet').close(); };
document.addEventListener('click', (e) => {
  if (e.target.dataset.rekod) { rekodDibuka = e.target.dataset.rekod; paparRekod(); }
});

// ---------- Paparan: Atlet ----------
function paparAtlet() {
  const q = el('#cari-atlet').value.toLowerCase();
  const senarai = data.atlet.filter(a => a.nama.toLowerCase().includes(q));
  el('#senarai-atlet').innerHTML = senarai.map(a => { const kump = rekodAtlet(a); return `
    <details class="card ${a.tamat ? 'tamat' : ''}">
      <summary>
        <div><b>${esc(a.nama)}</b><small>${esc(NAMA_KATEGORI[a.kategori] || a.kategori)}${a.bib ? ' · BIB ' + esc(a.bib) : ''}${a.tamat ? ' · tamat sekolah' : ''} · ${bilRekod(kump)} rekod</small></div>
      </summary>
      ${a.ahli ? `<p class="hint">Ahli: ${a.ahli.map(esc).join(', ')}</p>` : ''}
      ${htmlRekod(kump)}
      <div class="actions">
        <select data-tambah-acara="${esc(a.id)}">
          <option value="">+ Tambah acara...</option>
          ${data.acara.filter(ac => !a.acara.includes(ac.key)).map(ac => `<option value="${esc(ac.key)}">${esc(ac.kategori)} · ${esc(ac.acara)}</option>`).join('')}
        </select>
        <select data-kategori="${esc(a.id)}" title="Kategori">
          ${Object.entries(NAMA_KATEGORI).map(([k, v]) => `<option value="${k}" ${k === a.kategori ? 'selected' : ''}>${v}</option>`).join('')}
        </select>
        <label class="inline"><input type="checkbox" data-tamat="${esc(a.id)}" ${a.tamat ? 'checked' : ''}> Tamat sekolah</label>
        <button class="del" data-del-atlet="${esc(a.id)}">Padam</button>
      </div>
    </details>`; }).join('') || '<p class="hint">Tiada atlet.</p>';
}

// ---------- Paparan: Catat ----------
function isiPilihanCatat() {
  const sel = el('#form-catat [name=atlet]');
  const dulu = sel.value;
  sel.innerHTML = data.atlet.filter(a => !a.tamat)
    .map(a => `<option value="${esc(a.id)}">${esc(a.nama)} (${esc(a.kategori)})</option>`).join('');
  if (dulu && cariAtlet(dulu)) sel.value = dulu;
  isiAcaraCatat();
}
function isiAcaraCatat() {
  const a = cariAtlet(el('#form-catat [name=atlet]').value);
  const sel = el('#form-catat [name=acara]'), dulu = sel.value;
  sel.innerHTML = (a ? a.acara : [])
    .map(k => `<option value="${esc(k)}">${esc(cariAcara(k).acara)}</option>`).join('');
  if (a && a.acara.includes(dulu)) sel.value = dulu;
}
function paparCatatan() {
  // Tarikh sama: yang paling baru dimasukkan di atas
  const senarai = [...data.catatan].reverse().sort((a, b) => b.tarikh.localeCompare(a.tarikh)).slice(0, 40);
  el('#senarai-catatan').innerHTML = senarai.map(c => {
    const a = cariAtlet(c.atletId), ac = cariAcara(c.acara);
    if (!a || !ac) return '';
    return `<div class="card flat">
      <div>${butangNama(a)} ${format(c.nilai, ac.jenis)}
        <small>${esc(c.tarikh)} · ${esc(ac.kategori)} ${esc(ac.acara)}${c.nota ? ' · ' + esc(c.nota) : ''}${c.oleh ? ' · oleh ' + esc(c.oleh) : ''}</small></div>
      <button class="del" data-del-catatan="${esc(c.id)}" title="Padam">✕</button>
    </div>`;
  }).join('');
}

// ---------- Paparan: Sasaran ----------
function paparSasaran() {
  el('#senarai-sasaran').innerHTML = Object.keys(NAMA_KATEGORI).map(k => {
    const acara = data.acara.filter(a => a.kategori === k);
    if (!acara.length) return '';
    return `<h2>${NAMA_KATEGORI[k]}</h2>` + acara.map(ac => `
      <div class="target-row">
        <span>${esc(ac.acara)}<small>Emas 2026: ${format(ac.emas, ac.jenis)} · ${esc(ac.pasukanPemenang || '-')}</small></span>
        <input placeholder="${format(ac.emas, ac.jenis)}" value="${data.sasaran[ac.key] != null ? format(data.sasaran[ac.key], ac.jenis).replace(/[sm]$|\s*mata$/, '') : ''}" data-sasaran="${esc(ac.key)}">
      </div>`).join('');
  }).join('');
}

function paparSemua() { paparEmas(); paparAtlet(); isiPilihanCatat(); paparCatatan(); paparProgram(); paparRekod(); }

// ---------- Tindakan ----------
document.querySelectorAll('nav button').forEach(b => b.onclick = () => {
  document.querySelectorAll('nav button, .tab').forEach(x => x.classList.remove('active'));
  b.classList.add('active');
  el('#' + b.dataset.tab).classList.add('active');
});

el('#tapis-kategori').onchange = paparEmas;
el('#tapis-ada').onchange = paparEmas;
el('#cari-atlet').oninput = paparAtlet;
el('#form-catat [name=atlet]').onchange = isiAcaraCatat;

el('#form-atlet [name=kategori]').onchange = () => {
  const k = el('#form-atlet [name=kategori]').value;
  el('#form-atlet [name=acara]').innerHTML = data.acara.filter(a => a.kategori === k)
    .map(a => `<option value="${esc(a.key)}">${esc(a.acara)}</option>`).join('');
};

el('#form-atlet').onsubmit = (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  data.atlet.push({ id: id(), nama: f.get('nama').trim().toUpperCase(), bib: '', kategori: f.get('kategori'), acara: [f.get('acara')], tamat: false });
  e.target.nama.value = '';
  simpan();
};

el('#form-catat').onsubmit = (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const nilai = baca(f.get('nilai'));
  if (nilai == null) { alert('Nilai tidak sah. Contoh: 11.45 atau 2:17.81'); return; }
  if (!cariAtlet(f.get('atlet'))) { alert('Atlet ini sudah dipadam oleh guru lain.'); paparSemua(); return; }
  data.catatan.push({ id: id(), atletId: f.get('atlet'), acara: f.get('acara'), tarikh: f.get('tarikh'), nilai, nota: f.get('nota').trim(),
    ...(kongsi ? { oleh: kongsi.nama } : {}) });
  e.target.nilai.value = ''; e.target.nota.value = '';
  simpan();
};

document.addEventListener('click', (e) => {
  const da = e.target.dataset.delAtlet, dc = e.target.dataset.delCatatan;
  if (da && confirm('Padam atlet ini dan semua catatannya?' + (kongsi ? ' Ia akan dipadam untuk semua guru.' : ''))) {
    data.atlet = data.atlet.filter(a => a.id !== da);
    data.catatan = data.catatan.filter(c => c.atletId !== da);
    simpan();
  }
  if (dc && confirm('Padam catatan ini?' + (kongsi ? ' Ia akan dipadam untuk semua guru.' : ''))) {
    data.catatan = data.catatan.filter(c => c.id !== dc);
    simpan();
  }
});

document.addEventListener('change', (e) => {
  const t = e.target.dataset;
  const aid = t.tambahAcara || t.kategori || t.tamat;
  if (aid && !cariAtlet(aid)) { alert('Atlet ini sudah dipadam oleh guru lain.'); paparSemua(); return; }
  if (t.tambahAcara && e.target.value) { cariAtlet(t.tambahAcara).acara.push(e.target.value); simpan(); }
  if (t.kategori) { cariAtlet(t.kategori).kategori = e.target.value; simpan(); }
  if (t.tamat) { cariAtlet(t.tamat).tamat = e.target.checked; simpan(); }
  if (t.sasaran) {
    const v = baca(e.target.value);
    if (v == null) delete data.sasaran[t.sasaran]; else data.sasaran[t.sasaran] = v;
    simpan();
  }
});

el('#eksport').onclick = () => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `mssd-backup-${tarikhHariIni()}.json`;
  a.click();
};

el('#import').onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const d = JSON.parse(await file.text());
    if (!Array.isArray(d.atlet) || !Array.isArray(d.catatan) || !Array.isArray(d.acara)) throw new Error();
    if (kongsi) {
      if (confirm('Tambah rekod yang hilang daripada backup ini untuk semua guru? Data yang ada sekarang tidak akan diubah.')) {
        const n = pulihkanKongsi(d); simpan(); paparSasaran(); alert(`${n} rekod ditambah.`);
      }
    } else if (confirm('Ganti semua data sekarang dengan backup ini?')) { data = d; simpan(); paparSasaran(); }
  } catch { alert('Fail backup tidak sah.'); }
  e.target.value = '';
};

el('#reset').onclick = () => {
  if (kongsi) { alert('Data ini dikongsi dengan guru lain, jadi ia tidak boleh diset semula. Berhenti berkongsi pada telefon ini dahulu.'); return; }
  if (confirm('Buang semua catatan latihan dan kembali ke data asal MSSD 2026? Muat turun backup dahulu jika perlu.')) {
    data = dataAsal(); simpan(); paparSasaran();
  }
};

// ---------- Program latihan ----------
// Program dihantar sebagai pautan: data program dikod dalam alamat (?p=...), tiada pelayan diperlukan.
const kod = (obj) => btoa(unescape(encodeURIComponent(JSON.stringify(obj)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const nyahkod = (str) => JSON.parse(decodeURIComponent(escape(atob(str.replace(/-/g, '+').replace(/_/g, '/')))));
// wa.me perlukan kod negara: 012-345 6789 -> 60123456789
function kemasTelefon(t) {
  const n = String(t || '').replace(/\D/g, '');
  return n.startsWith('0') ? '6' + n : n;
}
const pautanWA = (telefon, teks) => `https://wa.me/${kemasTelefon(telefon)}?text=${encodeURIComponent(teks)}`;

function isiBorangProgram() {
  el('#pilih-atlet-program').innerHTML = data.atlet.filter(a => !a.tamat && !a.ahli)
    .map(a => `<label><input type="checkbox" value="${esc(a.id)}"> ${esc(a.nama)} <small>(${esc(a.kategori)})</small></label>`).join('');
  el('#form-program [name=ujian]').innerHTML = '<option value="">Tiada ujian</option>' +
    data.acara.filter(a => !a.relay).map(a => `<option value="${esc(a.key)}">${esc(a.kategori)} · ${esc(a.acara)}</option>`).join('');
  el('#telefon-jurulatih').value = data.telefon || '';
  el('#status-telefon').textContent = data.telefon ? `Laporan atlet akan dihantar ke +${kemasTelefon(data.telefon)}.`
    : 'Belum diisi. Isi sebelum berkongsi program supaya laporan atlet terus sampai kepada anda.';
}

// Kotak keputusan untuk minggu ujian program 2027: [kunci acara | null, label, jenis].
// Kunci null = jarak ujian berbeza daripada acara sebenar, jadi ia tidak boleh masuk sebagai rekod acara.
function kotakUjian(a, kump) {
  const acara = a.acara.map(cariAcara)
    .filter(ac => ac && !ac.relay && ac.jenis !== 'mata' && `${kumpulanAcara(ac.acara)} ${umurAtlet(a)}` === kump);
  if (kump.startsWith('Jalan Kaki')) return [[null, 'Jalan kaki 1 km', 'masa'], [null, 'Jalan kaki 2 km', 'masa']];
  if (kump === 'Jarak Jauh 15') return [[null, 'Time trial 2 km', 'masa']];
  if (kump === 'Jarak Jauh 18') {
    const tiga = acara.find(ac => ac.acara === '3000 m');
    return [[tiga ? tiga.key : null, 'Time trial 3 km', 'masa']];
  }
  return acara.map(ac => [ac.key, `${ac.kategori} ${ac.acara}`, ac.jenis]);
}
// Kumpulan bagi program minggu ujian, dibaca daripada tajuk "Pecut 15 · Minggu 4 (...)"
function kumpulanUjian(pr) {
  const m = typeof PLAN !== 'undefined' && pr.tajuk.match(/^(.+) · Minggu (\d+) \(/);
  const minggu = m && PLAN.program[m[1]] && PLAN.program[m[1]][m[2] - 1];
  return minggu && minggu.some(s => s[1] === 'Ujian') ? m[1] : null;
}

function pautanProgram(pr) {
  const ac = pr.ujian ? cariAcara(pr.ujian) : null;
  const pakej = { i: pr.id, t: pr.tajuk, s: pr.sesi, w: data.telefon || '',
    u: ac ? { k: ac.key, n: `${ac.kategori} ${ac.acara}`, j: ac.jenis } : null,
    a: pr.atlet.map(aid => { const a = cariAtlet(aid); return a ? [a.id, a.nama] : null; }).filter(Boolean) };
  const kump = kumpulanUjian(pr);
  if (kump) {
    pakej.x = []; pakej.e = {}; // x = senarai kotak, e = kotak bagi setiap atlet
    pr.atlet.map(cariAtlet).filter(Boolean).forEach(a => {
      pakej.e[a.id] = kotakUjian(a, kump).map(k => {
        let i = pakej.x.findIndex(y => y[0] === k[0] && y[1] === k[1]);
        if (i < 0) i = pakej.x.push(k) - 1;
        return i;
      });
    });
  }
  return location.origin + location.pathname + '?p=' + kod(pakej);
}

function paparProgram() {
  if (!data.program) data.program = [];
  isiBorangProgram();
  el('#senarai-program').innerHTML = [...data.program].reverse().map(pr => {
    const laporan = (data.laporan || []).filter(l => l.program === pr.id);
    return `<details class="card">
      <summary><div><b>${esc(pr.tajuk)}</b><small>${pr.atlet.length} atlet · ${pr.sesi.length} sesi · ${laporan.length} laporan</small></div></summary>
      <ol>${pr.sesi.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
      <div class="actions">
        <a class="btn-wa" data-kongsi target="_blank" href="${pautanWA('', `Program latihan: ${pr.tajuk}\nBuka pautan ini, pilih nama anda, dan hantar laporan selepas selesai:\n${pautanProgram(pr)}`)}">Kongsi via WhatsApp</a>
        <button data-salin-program="${esc(pr.id)}">Salin pautan</button>
        <button class="del" data-del-program="${esc(pr.id)}">Padam</button>
      </div>
      <h3 class="hint">Laporan diterima</h3>
      ${laporan.map(l => { const a = cariAtlet(l.atletId); return `<div class="laporan"><b>${esc(a ? a.nama : l.atletId)}</b> · ${esc(l.tarikh)} · ${l.siap.length}/${pr.sesi.length} sesi${(l.ujian || []).map(([n, j, v]) => ' · ' + esc(n) + ': ' + format(v, j)).join('')}${l.nota ? ' · ' + esc(l.nota) : ''}</div>`; }).join('') || '<p class="hint">Belum ada laporan.</p>'}
    </details>`;
  }).join('') || '<p class="hint">Belum ada program.</p>';
}

el('#form-program').onsubmit = (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const atlet = [...document.querySelectorAll('#pilih-atlet-program input:checked')].map(x => x.value);
  if (!atlet.length) { alert('Pilih sekurang-kurangnya seorang atlet.'); return; }
  data.program = data.program || [];
  data.program.push({ id: id(), tajuk: f.get('tajuk').trim(), sesi: f.get('sesi').split('\n').map(x => x.trim()).filter(Boolean),
    ujian: f.get('ujian'), atlet, dibuat: tarikhHariIni() });
  e.target.reset(); el('#buat-program').open = false;
  simpan();
};

document.addEventListener('click', async (e) => {
  const t = e.target.dataset;
  if (('kongsi' in t || t.salinProgram) && !data.telefon &&
    !confirm('Nombor WhatsApp jurulatih belum diisi, jadi atlet perlu pilih sendiri penerima laporan. Kongsi juga?')) { e.preventDefault(); return; }
  if (t.salinProgram) {
    await navigator.clipboard.writeText(pautanProgram(data.program.find(p => p.id === t.salinProgram)));
    e.target.textContent = 'Disalin!';
  }
  if (t.delProgram && confirm('Padam program ini?' + (kongsi ? ' Ia akan dipadam untuk semua guru.' : ''))) {
    data.program = data.program.filter(p => p.id !== t.delProgram); simpan();
  }
});

el('#telefon-jurulatih').onchange = (e) => {
  const n = kemasTelefon(e.target.value);
  if (n && (n.length < 10 || n.length > 15)) { alert('Nombor tidak lengkap. Contoh: 012-345 6789'); e.target.value = data.telefon || ''; return; }
  data.telefon = n;
  simpan();
};

// Laporan daripada atlet mengandungi baris "KOD:xxxx"
el('#proses-laporan').onclick = () => {
  const teks = el('#tampal-laporan').value;
  const m = teks.match(/KOD:([A-Za-z0-9_-]+)/);
  if (!m) { alert('Tiada KOD dalam mesej. Pastikan anda tampal keseluruhan mesej.'); return; }
  let r;
  try { r = nyahkod(m[1]); } catch { alert('KOD rosak. Minta atlet hantar semula.'); return; }
  data.laporan = data.laporan || [];
  if (data.laporan.some(l => l.id === r.id)) { alert('Laporan ini sudah dimasukkan.'); return; }
  const a = cariAtlet(r.a);
  if (!a) { alert('Atlet dalam laporan tidak dijumpai dalam app ini.'); return; }
  const keputusan = (Array.isArray(r.k) ? r.k : []).filter(k => typeof k[3] === 'number');
  const ujian = keputusan.map(([, n, j, v]) => [n, j, v]);
  keputusan.forEach(([key, , , v], i) => {
    if (!key || !cariAcara(key)) return;
    if (!a.acara.includes(key)) a.acara.push(key);
    data.catatan.push({ id: `lap-${r.id}-${i}`, atletId: r.a, acara: key, tarikh: r.d, nilai: v, nota: 'Ujian' + (r.n ? ': ' + r.n : '') });
  });
  data.laporan.push({ id: r.id, program: r.p, atletId: r.a, tarikh: r.d, siap: r.s, nota: r.n, ujian });
  if (r.u && r.v != null && cariAcara(r.u)) {
    if (!a.acara.includes(r.u)) a.acara.push(r.u);
    data.catatan.push({ id: 'lap-' + r.id, atletId: r.a, acara: r.u, tarikh: r.d, nilai: r.v, nota: 'Laporan atlet' + (r.n ? ': ' + r.n : '') });
  }
  el('#tampal-laporan').value = '';
  simpan();
  alert(`Laporan ${a.nama} dimasukkan.`);
};

// Paparan atlet: dibuka bila alamat ada ?p=
function paparanAtlet(pk) {
  document.body.classList.add('mod-atlet');
  document.querySelectorAll('.tab').forEach(x => x.classList.remove('active'));
  const v = el('#paparan-atlet'); v.classList.add('active');
  v.innerHTML = `
    <h2>${esc(pk.t)}</h2>
    <select id="pa-nama"><option value="">Pilih nama anda...</option>${pk.a.map(([i, n]) => `<option value="${esc(i)}">${esc(n)}</option>`).join('')}</select>
    <p class="hint">Tandakan sesi yang sudah selesai:</p>
    ${pk.s.map((x, i) => `<label class="sesi"><input type="checkbox" data-sesi="${i}"> <span>${esc(x)}</span></label>`).join('')}
    ${pk.u ? `<p class="hint">Keputusan ujian ${esc(pk.u.n)} (${pk.u.j === 'masa' ? 'masa, contoh 12.45 atau 2:20.5' : 'jarak dalam meter'}):</p><input id="pa-nilai">` : ''}
    <div id="pa-ujian"></div>
    <p class="hint">Nota (rasa penat, sakit, dll):</p>
    <textarea id="pa-nota" rows="2"></textarea>
    <p><button class="btn-wa" id="pa-hantar">Hantar laporan kepada jurulatih</button></p>`;
  const kotak = () => ((pk.e || {})[el('#pa-nama').value] || []).map(i => pk.x[i]);
  el('#pa-nama').onchange = () => {
    const ks = kotak();
    el('#pa-ujian').innerHTML = ks.length ? '<p class="hint">Keputusan ujian (biar kosong jika tidak buat):</p>' +
      ks.map(([, n, j], i) => `<label class="kotak-ujian">${esc(n)}<input data-ujian="${i}" placeholder="${j === 'masa' ? 'masa, contoh 12.45 atau 2:20.5' : 'jarak terbaik dalam meter, contoh 4.85'}"></label>`).join('') : '';
  };
  el('#pa-hantar').onclick = () => {
    const aid = el('#pa-nama').value;
    if (!aid) { alert('Pilih nama anda dahulu.'); return; }
    const nama = pk.a.find(x => x[0] === aid)[1];
    const siap = [...document.querySelectorAll('[data-sesi]:checked')].map(x => +x.dataset.sesi);
    const nilai = pk.u ? baca(el('#pa-nilai').value || '') : null;
    const nota = el('#pa-nota').value.trim();
    const k = [];
    for (const [i, [key, n, j]] of kotak().entries()) {
      const t = el(`[data-ujian="${i}"]`).value.trim();
      if (!t) continue;
      const v = baca(t);
      if (v == null || v <= 0) { alert(`Keputusan ${n} tidak sah. Contoh: ${j === 'masa' ? '12.45 atau 2:20.5' : '4.85'}`); return; }
      k.push([key, n, j, v]);
    }
    const r = { id: id(), p: pk.i, a: aid, d: tarikhHariIni(), s: siap, n: nota, u: pk.u && pk.u.k, v: nilai, k };
    const teks = `Laporan latihan: ${pk.t}\nNama: ${nama}\nSesi siap: ${siap.length}/${pk.s.length}\n` +
      pk.s.map((x, i) => `${siap.includes(i) ? '✅' : '⬜'} ${x}`).join('\n') +
      (nilai != null ? `\nUjian ${pk.u.n}: ${format(nilai, pk.u.j)}` : '') + k.map(([, n, j, v]) => `\nUjian ${n}: ${format(v, j)}`).join('') + (nota ? `\nNota: ${nota}` : '') +
      `\n\nKOD:${kod(r)}`;
    location.href = pautanWA(pk.w, teks);
  };
}

// ---------- Program 2027 (daripada program-2027.js) ----------
const HARI = ['Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat'];
function kumpulanAcara(nama) {
  const n = nama.toLowerCase();
  if (n.includes('berpagar')) return 'Lari Berpagar';
  if (n.includes('jalan kaki')) return 'Jalan Kaki';
  if (n.includes('berhalangan') || n.startsWith('3000')) return 'Jarak Jauh';
  if (n.startsWith('800') || n.startsWith('1500')) return 'Jarak Sederhana';
  for (const k of ['Lompat Jauh', 'Lompat Kijang', 'Lompat Tinggi', 'Lontar Peluru', 'Lempar Cakera', 'Rejam Lembing'])
    if (n.includes(k.toLowerCase())) return k;
  return 'Pecut';
}
const umurAtlet = (a) => a.kategori.endsWith('15') ? '15' : '18';
function atletKumpulan(kump) {
  return data.atlet.filter(a => !a.tamat && !a.ahli &&
    a.acara.some(k => `${kumpulanAcara(cariAcara(k).acara)} ${umurAtlet(a)}` === kump));
}
function tarikhMinggu(w, hari = 0) {
  const d = new Date(PLAN.mula + 'T00:00:00'); d.setDate(d.getDate() + (w - 1) * 7 + hari); return d;
}
const tglPendek = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
const fasaMinggu = (w) => PLAN.fasa.find(f => w >= f.dari && w <= f.hingga).nama + (PLAN.deload.includes(w) ? ' (pemulihan)' : '');

function sediaPlan() {
  if (typeof PLAN === 'undefined') return;
  el('#plan-kumpulan').innerHTML = Object.keys(PLAN.program).map(k => {
    const n = atletKumpulan(k).length;
    return `<option value="${esc(k)}">${esc(k)} (${n} atlet)</option>`;
  }).join('');
  el('#plan-minggu').innerHTML = PLAN.program[Object.keys(PLAN.program)[0]].map((_, i) =>
    `<option value="${i + 1}">Minggu ${i + 1} · ${tglPendek(tarikhMinggu(i + 1))}</option>`).join('');
  // pilih minggu semasa secara automatik
  const kini = Math.floor((new Date() - tarikhMinggu(1)) / (7 * 864e5)) + 1;
  el('#plan-minggu').value = Math.min(Math.max(kini, 1), PLAN.mingguPertandingan);
  el('#plan-kumpulan').onchange = el('#plan-minggu').onchange = paparPlan;
  paparPlan();
}

function sesiPlan(kump, w) {
  return PLAN.program[kump][w - 1].map(([hari, kat, sesi, intens, extra, nota]) => ({ hari, kat, sesi, intens, extra, nota }));
}

function paparPlan() {
  const kump = el('#plan-kumpulan').value, w = +el('#plan-minggu').value;
  const atlet = atletKumpulan(kump);
  el('#plan-paparan').innerHTML = `
    <div class="plan-fasa"><b>Minggu ${w}</b> · ${esc(fasaMinggu(w))} · ${tglPendek(tarikhMinggu(w))} hingga ${tglPendek(tarikhMinggu(w, 4))}</div>
    ${sesiPlan(kump, w).map(s => `<div class="plan-sesi ${s.kat === 'Ujian' ? 'ujian' : ''}">
      <b>${HARI[s.hari]} ${tglPendek(tarikhMinggu(w, s.hari))}</b> · ${esc(s.kat)} ${s.intens ? '· ' + esc(s.intens) : ''}
      <div>${esc(s.sesi)}${s.extra ? ' · ' + esc(s.extra) : ''}</div>
      ${s.nota ? `<small>${esc(s.kat === 'Ujian' ? 'Atlet isi keputusan melalui pautan program, atau catat sendiri dalam tab Catat.' : s.nota)}</small>` : ''}
    </div>`).join('')}
    <p class="hint">Atlet: ${atlet.map(a => esc(a.nama)).join(', ') || 'tiada'}</p>
    <button id="plan-guna" ${atlet.length ? '' : 'disabled'}>Sediakan minggu ini untuk dikongsi</button>`;
  const btn = el('#plan-guna');
  if (btn) btn.onclick = () => {
    const tajuk = `${kump} · Minggu ${w} (${tglPendek(tarikhMinggu(w))})`;
    data.program = data.program || [];
    if (data.program.some(p => p.tajuk === tajuk)) { alert('Program minggu ini sudah ada dalam senarai di bawah.'); return; }
    data.program.push({ id: id(), tajuk, atlet: atlet.map(a => a.id), ujian: '', dibuat: tarikhHariIni(),
      sesi: sesiPlan(kump, w).map(s => `${HARI[s.hari]} ${tglPendek(tarikhMinggu(w, s.hari))}: ${s.sesi}${s.extra ? ' (' + s.extra + ')' : ''}${s.intens && s.intens !== '—' ? ' @' + s.intens : ''}`) });
    simpan();
    alert('Program ditambah ke senarai di bawah. Tekan "Kongsi via WhatsApp" pada program itu.');
  };
}

// ---------- Mula ----------
const pilihanKategori = Object.entries(NAMA_KATEGORI).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
el('#tapis-kategori').innerHTML = '<option value="">Semua kategori</option>' + pilihanKategori;
el('#form-atlet [name=kategori]').innerHTML = pilihanKategori;
el('#form-atlet [name=kategori]').onchange();
el('#form-catat [name=tarikh]').value = tarikhHariIni();
paparSasaran();
paparSemua();
sediaPlan();
const pk = new URLSearchParams(location.search).get('p');
if (pk) { try { paparanAtlet(nyahkod(pk)); } catch { alert('Pautan program rosak.'); } }

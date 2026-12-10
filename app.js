// ============================================================
// Penjejak Atlet SMK Arshad untuk MSSD Kota Belud
// Data awal: seed-mssd-2026.js (keputusan MSSD 2026).
// Data disimpan dalam pelayar (localStorage) pada peranti ini.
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
function simpan() { localStorage.setItem(KUNCI, JSON.stringify(data)); paparSemua(); }

// ---------- Fungsi bantu ----------
const el = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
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

function paparEmas() {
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
          <small>${top ? esc(top.a.nama) + ': ' + format(top.best.nilai, ac.jenis) : '-'} · sasaran ${format(sasaranFor(ac), ac.jenis)}</small></div>
        <span class="badge">${status}</span>
      </summary>
      <p class="hint">${pemenang}${ac.rekodMSSD ? ' · Rekod MSSD: ' + esc(ac.rekodMSSD) : ''}</p>
      ${calon.map(c => `<div class="row"><span>${esc(c.a.nama)}</span><span>${format(c.best.nilai, ac.jenis)}</span></div>`).join('') || '<p class="hint">Belum ada atlet SMK Arshad dalam acara ini.</p>'}
    </details>`;
  }).join('');
}

// ---------- Paparan: Atlet ----------
function paparAtlet() {
  const q = el('#cari-atlet').value.toLowerCase();
  const senarai = data.atlet.filter(a => a.nama.toLowerCase().includes(q));
  el('#senarai-atlet').innerHTML = senarai.map(a => `
    <details class="card ${a.tamat ? 'tamat' : ''}">
      <summary>
        <div><b>${esc(a.nama)}</b><small>${esc(NAMA_KATEGORI[a.kategori] || a.kategori)}${a.bib ? ' · BIB ' + esc(a.bib) : ''}${a.tamat ? ' · tamat sekolah' : ''}</small></div>
      </summary>
      ${a.ahli ? `<p class="hint">Ahli: ${a.ahli.map(esc).join(', ')}</p>` : ''}
      ${a.acara.map(k => {
        const ac = cariAcara(k), b = terbaik(a.id, k);
        return `<div class="row"><span>${esc(ac.acara)} <small>(${esc(ac.kategori)})</small></span><span>${b ? format(b.nilai, ac.jenis) : '-'}</span></div>`;
      }).join('')}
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
    </details>`).join('') || '<p class="hint">Tiada atlet.</p>';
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
  el('#form-catat [name=acara]').innerHTML = (a ? a.acara : [])
    .map(k => `<option value="${esc(k)}">${esc(cariAcara(k).acara)}</option>`).join('');
}
function paparCatatan() {
  const senarai = [...data.catatan].sort((a, b) => b.tarikh.localeCompare(a.tarikh)).slice(0, 40);
  el('#senarai-catatan').innerHTML = senarai.map(c => {
    const a = cariAtlet(c.atletId), ac = cariAcara(c.acara);
    if (!a || !ac) return '';
    return `<div class="card flat">
      <div><b>${esc(a.nama)}</b> ${format(c.nilai, ac.jenis)}
        <small>${esc(c.tarikh)} · ${esc(ac.kategori)} ${esc(ac.acara)}${c.nota ? ' · ' + esc(c.nota) : ''}</small></div>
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

function paparSemua() { paparEmas(); paparAtlet(); isiPilihanCatat(); paparCatatan(); }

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
  data.catatan.push({ id: id(), atletId: f.get('atlet'), acara: f.get('acara'), tarikh: f.get('tarikh'), nilai, nota: f.get('nota').trim() });
  e.target.nilai.value = ''; e.target.nota.value = '';
  simpan();
};

document.addEventListener('click', (e) => {
  const da = e.target.dataset.delAtlet, dc = e.target.dataset.delCatatan;
  if (da && confirm('Padam atlet ini dan semua catatannya?')) {
    data.atlet = data.atlet.filter(a => a.id !== da);
    data.catatan = data.catatan.filter(c => c.atletId !== da);
    simpan();
  }
  if (dc && confirm('Padam catatan ini?')) {
    data.catatan = data.catatan.filter(c => c.id !== dc);
    simpan();
  }
});

document.addEventListener('change', (e) => {
  const t = e.target.dataset;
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
  a.download = `mssd-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
};

el('#import').onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const d = JSON.parse(await file.text());
    if (!Array.isArray(d.atlet) || !Array.isArray(d.catatan) || !Array.isArray(d.acara)) throw new Error();
    if (confirm('Ganti semua data sekarang dengan backup ini?')) { data = d; simpan(); paparSasaran(); }
  } catch { alert('Fail backup tidak sah.'); }
  e.target.value = '';
};

el('#reset').onclick = () => {
  if (confirm('Buang semua catatan latihan dan kembali ke data asal MSSD 2026? Muat turun backup dahulu jika perlu.')) {
    data = dataAsal(); simpan(); paparSasaran();
  }
};

// ---------- Mula ----------
const pilihanKategori = Object.entries(NAMA_KATEGORI).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
el('#tapis-kategori').innerHTML = '<option value="">Semua kategori</option>' + pilihanKategori;
el('#form-atlet [name=kategori]').innerHTML = pilihanKategori;
el('#form-atlet [name=kategori]').onchange();
el('#form-catat [name=tarikh]').value = new Date().toISOString().slice(0, 10);
paparSasaran();
paparSemua();

// Ujian dua telefon: Kod.gs sebenar dijalankan dengan Google Sheet tiruan, dan app dibuka dalam pelayar berasingan.
const fs = require('fs'), http = require('http'), path = require('path'), vm = require('vm'), assert = require('assert');
const { chromium } = require('playwright');
const AKAR = path.join(__dirname, '..');

// ---------- Google Apps Script tiruan ----------
let helaian = null, maksBaris = 100, pelayan = null, putus = false, lambat = 0, hilangJawapan = false;
const sheet = {
  getLastRow: () => helaian.length, getMaxRows: () => maksBaris,
  insertRowsAfter: (_, n) => { maksBaris += n; }, setFrozenRows() {},
  getRange: (r, c, n, m) => {
    assert(r + n - 1 <= maksBaris, 'julat melebihi helaian');
    return { getValues: () => helaian.slice(r - 1, r - 1 + n).map(b => b.slice(c - 1, c - 1 + m)),
      setValues: (v) => { assert.equal(v.length, n); v.forEach((b, i) => {
        assert.equal(b.length, m); b.forEach(x => assert(!String(x).startsWith('='), 'formula')); helaian[r - 1 + i] = [...b]; }); } };
  },
};
function muatSkrip(teks) {
  pelayan = vm.createContext({
    SpreadsheetApp: { flush() {}, getActiveSpreadsheet: () => ({ getSheetByName: () => helaian && sheet, insertSheet: () => { helaian = []; return sheet; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: (t) => ({ t, setMimeType() { return this; } }) },
  });
  vm.runInContext(teks, pelayan);
}
const jawapan = {};
const srv = http.createServer((q, s) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname === '/exec') { // seperti Google: jalankan doPost, kemudian 302 ke alamat lain
    assert.equal(q.method, 'POST', 'tiada preflight');
    let b = ''; q.on('data', d => b += d).on('end', () => {
      if (putus) return q.socket.destroy();
      const t = pelayan.doPost({ postData: { contents: b } }).t, n = Object.keys(jawapan).length;
      if (hilangJawapan) { hilangJawapan = false; return q.socket.destroy(); }
      jawapan[n] = t;
      setTimeout(() => { s.writeHead(302, { Location: '/echo?n=' + n, 'Access-Control-Allow-Origin': '*' }); s.end(); }, lambat);
    });
  } else if (u.pathname === '/echo') { s.setHeader('Access-Control-Allow-Origin', '*'); s.end(jawapan[u.searchParams.get('n')]); }
  else {
    const f = path.join(AKAR, u.pathname === '/' ? 'index.html' : u.pathname);
    if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); }
    s.setHeader('Content-Type', { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream');
    s.end(fs.readFileSync(f));
  }
});

(async () => {
  await new Promise(r => srv.listen(0, r));
  const asal = `http://localhost:${srv.address().port}/`;
  const br = await chromium.launch();
  const ralat = [];
  const telefon = async (nama) => {
    const c = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const p = await c.newPage();
    p.on('pageerror', e => ralat.push(nama + ': ' + e.message));
    p.on('dialog', d => d.accept());
    await p.goto(asal);
    return p;
  };
  const catat = (p, nilai, atlet = '0533') => p.evaluate(([n, a]) => {
    document.querySelector('[data-tab=catat]').click();
    const f = document.querySelector('#form-catat');
    f.atlet.value = a; f.atlet.onchange(); f.nilai.value = n; f.requestSubmit();
  }, [nilai, atlet]);
  const seg = async (p) => { await p.evaluate(async () => { clearTimeout(pemasa); await segerak(); while (sedangSegerak) await new Promise(r => setTimeout(r, 20)); }); };
  const nilai = (p) => p.evaluate(() => data.catatan.filter(c => !c.id.startsWith('m26-')).map(c => c.nilai).sort((a, b) => a - b));
  const kunci = (p) => p.evaluate(() => JSON.stringify(Object.entries(keRekod(data)).sort((a, b) => a[0] < b[0] ? -1 : 1)
    .map(([k, r]) => [k, Object.entries(r).sort((a, b) => a[0] < b[0] ? -1 : 1)])));
  const lulus = (t) => console.log('✓ ' + t);
  const foto = process.env.FOTO;

  // Ketua sudah ada catatan sebelum berkongsi
  const A = await telefon('A');
  await catat(A, '1.50');
  await A.click('#status-kongsi');
  if (foto) await A.screenshot({ path: foto + '/1-kongsi.png' });
  await A.click('#kg-mula summary');
  await A.waitForSelector('#kg-salin-skrip:not([disabled])');
  if (foto) await A.screenshot({ path: foto + '/2-ketua.png', fullPage: true });
  muatSkrip(await A.inputValue('#kg-skrip'));
  await A.fill('#kg-sedia [name=alamat]', asal + 'exec');
  await A.fill('#kg-sedia [name=nama]', '=Cikgu A');
  await A.click('#kg-sedia button');
  await A.waitForSelector('#kg-salin');
  if (foto) await A.screenshot({ path: foto + '/3-jemput.png' });
  assert(helaian.length > 200); assert.match(await A.textContent('#status-kongsi'), /^✓ Dikongsi dengan pasukan · disemak \d\d:\d\d$/);
  lulus('ketua memulakan perkongsian, semua data dihantar');

  // B ada catatan sendiri, dan atlet baharu yang sama nama dengan A
  await A.evaluate(() => { data.atlet.push({ id: 'aaa', nama: 'ALI', bib: '', kategori: 'L15', acara: ['L15|100 m'], tamat: false }); cariAtlet('0532').tamat = true; simpan(); });
  await seg(A);
  const B = await telefon('B');
  await catat(B, '1.60');
  await B.evaluate(() => {
    data.atlet.push({ id: 'bbb', nama: 'ALI', bib: '', kategori: 'L15', acara: ['L15|200 m'], tamat: false });
    data.catatan.push({ id: 'cb', atletId: 'bbb', acara: 'L15|200 m', tarikh: '2026-12-01', nilai: 25, nota: '' });
    simpan();
  });
  await B.goto(await A.evaluate(() => pautanJemputan()));
  await B.reload();
  if (foto) await B.screenshot({ path: foto + '/4-sertai.png' });
  await B.fill('#kg-sertai [name=nama]', 'Cikgu B');
  await B.click('#kg-sertai button');
  await B.waitForSelector('#kg-salin'); await seg(A);
  assert.deepEqual(await nilai(A), [1.5, 1.6, 25]); assert.equal(await kunci(A), await kunci(B));
  assert.deepEqual(await A.evaluate(() => data.atlet.filter(a => a.nama === 'ALI').map(a => [a.id, a.acara])), [['aaa', ['L15|100 m', 'L15|200 m']]]);
  assert.equal(await B.evaluate(() => cariAtlet('0532').tamat), true);
  assert(!B.url().includes('sertai'));
  lulus('guru kedua menyertai: catatan lama digabung, atlet sama nama tidak berganda');

  // Serentak: catatan berbeza, acara berbeza pada atlet sama, medan berbeza
  await A.evaluate(() => { cariAtlet('0533').acara.push('L15|200 m'); cariAtlet('0533').tamat = true; simpan(); });
  await B.evaluate(() => { cariAtlet('0533').acara.push('L15|400 m'); cariAtlet('0533').kategori = 'L18'; simpan(); });
  await catat(A, '1.70', 'aaa'); await catat(B, '1.80', 'aaa');
  await Promise.all([seg(A), seg(B)]); await seg(A); await seg(B);
  const x = await A.evaluate(() => cariAtlet('0533'));
  assert(x.acara.includes('L15|200 m') && x.acara.includes('L15|400 m') && x.tamat && x.kategori === 'L18');
  assert.deepEqual(await nilai(B), [1.5, 1.6, 1.7, 1.8, 25]); assert.equal(await kunci(A), await kunci(B));
  lulus('dua guru mengubah atlet yang sama serentak, tiada yang hilang');

  // Tanpa internet, muat semula, kemudian pulih
  putus = true; await catat(B, '1.90', 'aaa'); await seg(B);
  assert.match(await B.textContent('#status-kongsi'), /1 perubahan disimpan/);
  await B.reload(); putus = false; await seg(B); await seg(A);
  assert((await nilai(A)).includes(1.9));
  lulus('catatan tanpa internet dihantar selepas talian pulih');

  // Jawapan hilang selepas data disimpan: tidak berganda
  await catat(A, '2.00', 'aaa'); await A.evaluate(() => clearTimeout(pemasa)); hilangJawapan = true; await seg(A); await seg(A); await seg(B);
  assert.equal((await nilai(B)).filter(n => n === 2).length, 1);
  lulus('hantaran yang terputus tidak menghasilkan catatan berganda');

  // Catatan dibuat semasa menunggu jawapan
  lambat = 600; const tunggu = seg(A); await catat(A, '2.10', 'aaa'); await tunggu; lambat = 0; await seg(A); await seg(B);
  assert((await nilai(A)).includes(2.1) && (await nilai(B)).includes(2.1));
  lulus('catatan semasa penghantaran dikekalkan');

  // Padam, dan suntingan pada atlet yang sudah dipadam
  await A.evaluate(() => { document.querySelector('[data-del-atlet=aaa]').click(); }); await seg(A);
  await B.evaluate(() => { cariAtlet('aaa').tamat = true; simpan(); }); await seg(B); await seg(A);
  assert.equal(await B.evaluate(() => !!cariAtlet('aaa')), false); assert.equal(await kunci(A), await kunci(B));
  assert(helaian.some(b => b[0] === 'atlet/aaa' && b[4] === 'ya' && b[5].includes('ALI')));
  lulus('padam sampai kepada semua guru, salinan kekal dalam Sheet');

  // Skrin tidak dilukis semula semasa menaip
  await B.evaluate(() => document.querySelector('[data-tab=catat]').click());
  await B.fill('#form-catat [name=nota]', 'separuh taip'); await catat(A, '3.30', '0533');
  await A.evaluate(() => { cariAtlet('0533').tamat = false; simpan(); }); await catat(A, '3.40'); await seg(A); await seg(B);
  assert.match(await B.textContent('#status-kongsi'), /Ada data baharu/);
  assert.equal(await B.inputValue('#form-catat [name=nota]'), 'separuh taip');
  await B.click('#status-kongsi'); assert.match(await B.textContent('#senarai-catatan'), /3\.40m/);
  if (foto) await B.screenshot({ path: foto + '/5-catat.png' });
  lulus('data baharu tidak mengganggu guru yang sedang menaip');

  // Catatan yang tidak memecahkan rekod tetap kelihatan pada telefon guru lain
  await A.evaluate(() => document.querySelector('[data-tab=emas]').click());
  await catat(B, '1.10'); await seg(B); await A.evaluate(() => document.querySelector('[data-tab=emas]').click()); await seg(A);
  assert.match(await A.textContent('#terkini .row'), /oleh Cikgu B[^]*1\.10m[^]*terbaik 3\.40m/);
  assert.match(await A.textContent('#senarai-catatan .card'), /1\.10m/);
  if (foto) await A.screenshot({ path: foto + '/6-terkini.png' });
  lulus('catatan terbaru guru lain kelihatan walaupun bukan rekod terbaik');

  // Pulihkan backup menambah sahaja; kod salah ditolak
  const n1 = helaian.length;
  assert(await A.evaluate(() => { const n = pulihkanKongsi(JSON.parse(localStorage.getItem(KUNCI_SEBELUM))); return n === 0; }));
  assert.equal(helaian.length, n1);
  const r = JSON.parse(pelayan.doPost({ postData: { contents: JSON.stringify({ kod: 'salah', sejak: 0 }) } }).t);
  assert.deepEqual(r, { ok: false, ralat: 'kod' });
  await B.evaluate(() => { kongsi.k = 'salah'; }); await seg(B);
  assert.match(await B.textContent('#status-kongsi'), /Kod pasukan sudah ditukar/);
  lulus('kod salah tidak dapat membaca data');

  // Pautan atlet kekal seperti biasa dan tidak menyentuh data pasukan
  await A.goto(asal + '?p=' + await A.evaluate(() => kod({ i: 'x', t: 'Ujian', s: ['Lari'], w: '', u: null, a: [['0533', 'AZRA']] })));
  assert.equal(await A.isVisible('#status-kongsi'), false); assert.equal(await A.isVisible('#pa-hantar'), true);
  lulus('paparan atlet tidak berubah');

  assert.deepEqual(ralat, []);
  await br.close(); srv.close(); console.log('Semua lulus');
})().catch(e => { console.error(e); process.exit(1); });

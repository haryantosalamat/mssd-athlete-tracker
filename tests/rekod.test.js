// Ujian: tekan nama atlet untuk melihat semua rekodnya.
const path = require('path'), assert = require('assert');
const { chromium } = require('playwright');

(async () => {
  const br = await chromium.launch();
  const p = await (await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
  const ralat = [], foto = process.env.FOTO;
  p.on('pageerror', e => ralat.push(e.message));
  p.on('dialog', d => d.accept());
  await p.goto('file://' + path.join(__dirname, '..', 'index.html'));
  const tab = (t) => p.click(`[data-tab=${t}]`);
  const catat = async (tarikh, nilai, nota = '') => {
    await tab('catat');
    await p.selectOption('#form-catat [name=atlet]', '0533');
    await p.fill('#form-catat [name=tarikh]', tarikh); await p.fill('#form-catat [name=nilai]', nilai); await p.fill('#form-catat [name=nota]', nota);
    await p.click('#form-catat button');
  };
  const baris = () => p.$$eval('#rekod-isi .nilai', x => x.map(y => y.textContent));

  const asal = await p.evaluate(() => data.catatan.filter(c => c.atletId === '0533').length);
  await catat('2026-12-20', '1.65', 'Latihan'); await catat('2026-12-27', '1.50'); await catat('2026-12-27', '1.55', '<b>x</b>');

  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390);
  // Dari tab Catat: semua catatan, terbaru di atas, bukan yang terbaik sahaja
  await p.click('#senarai-catatan .nama-atlet >> nth=0');
  const b = await baris();
  assert.equal(b.length, asal + 3);
  assert.deepEqual(b.slice(0, 3), ['1.55m', '1.50m', '1.65mterbaik']);
  assert.match(await p.textContent('#rekod-isi'), /<b>x<\/b>/);
  if (foto) await p.screenshot({ path: foto + '/rekod.png' });
  await p.click('#rekod-tutup'); assert.equal(await p.isVisible('#rekod-atlet'), false);

  // Dari Peluang Emas: nama dalam kad membuka rekod tanpa membuka kad
  await tab('emas');
  await p.click('#senarai-emas summary .nama-atlet >> nth=0');
  assert.equal(await p.isVisible('#rekod-atlet'), true);
  assert.equal(await p.$$eval('#senarai-emas details[open]', x => x.length), 0);
  await p.keyboard.press('Escape'); assert.equal(await p.isVisible('#rekod-atlet'), false);
  if (foto) await p.screenshot({ path: foto + '/emas.png' });
  await p.click('#terkini .nama-atlet >> nth=0'); assert.equal((await baris()).length, asal + 3);
  await p.mouse.click(5, 5); assert.equal(await p.isVisible('#rekod-atlet'), false);

  // Dari tab Atlet: kad atlet menunjukkan rekod yang sama
  await tab('atlet'); await p.fill('#cari-atlet', 'AZRA EFENDY');
  await p.click('#senarai-atlet summary');
  assert.equal((await p.$$('#senarai-atlet .nilai')).length, asal + 3);
  if (foto) await p.screenshot({ path: foto + '/atlet.png' });

  // Ujian jarak lain daripada laporan dikira sekali; ujian yang sudah menjadi catatan tidak berganda
  assert.deepEqual(await p.evaluate(() => {
    data.laporan = [{ id: 'L', program: 'x', atletId: '0533', tarikh: '2026-12-28', siap: [], nota: '',
      ujian: [['Jalan kaki 1 km', 'masa', 330], ['L15 Lompat Tinggi', 'jarak', 1.6]] }];
    data.catatan.push({ id: 'lap-L-1', atletId: '0533', acara: 'L15|Lompat Tinggi', tarikh: '2026-12-28', nilai: 1.6, nota: 'Ujian' });
    return rekodAtlet(cariAtlet('0533')).map(k => [k.tajuk, k.rekod.length]);
  }), [['Lompat Tinggi (L15)', asal + 4], ['Ujian lain', 1]]);

  // Setiap catatan bagi setiap atlet dipaparkan, dan kekal selepas app dibuka semula
  assert(await p.evaluate(() => { simpan(); return data.atlet.every(a => rekodAtlet(a).filter(k => k.tajuk !== 'Ujian lain').flatMap(k => k.rekod).length === data.catatan.filter(c => c.atletId === a.id).length); }));
  await p.reload();
  assert.equal(await p.evaluate(() => bilRekod(rekodAtlet(cariAtlet('0533')))), asal + 5);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390);
  assert.deepEqual(ralat, []);
  await br.close();
  console.log('✓ semua rekod atlet dipaparkan');
})().catch(e => { console.error(e); process.exit(1); });

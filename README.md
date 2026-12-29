# Penjejak Atlet MSSD Kota Belud

App ringkas untuk jurulatih olahraga sekolah menjejak atlet ke arah sasaran **10 emas di MSSD Kota Belud 2027**.

## Fungsi
- **Atlet**: senarai atlet mengikut kategori (L/P 12, 15, 18) dan acara.
- **Rekod atlet**: tekan nama atlet untuk melihat semua rekodnya mengikut acara, terbaru di atas.
- **Catat**: rekod masa atau jarak setiap percubaan latihan.
- **Sasaran**: masukkan keputusan pemenang emas MSSD tahun lepas.
- **Peluang Emas**: rekod terbaik setiap atlet berbanding standard emas, dan berapa acara sudah capai standard.
- **Backup**: muat turun / pulihkan data sebagai fail `.json`.

## Fail
| Fail | Fungsi |
|------|--------|
| `index.html` | Struktur halaman |
| `style.css` | Rupa (warna, susun atur, mesra telefon) |
| `app.js` | Logik: simpan data, kira rekod terbaik, bandingkan dengan sasaran |
| `kongsi.js` | Kongsi data antara guru: hantar dan terima perubahan |
| `apps-script/Kod.gs` | Skrip Google Sheet yang menjadi pangkalan data |
| `tests/` | Ujian dua telefon serentak dengan Google Sheet tiruan |
| `manifest.webmanifest`, `icons/` | Nama dan ikon app bila ditambah ke skrin utama telefon |

## Nota penting
Tanpa perkongsian, data disimpan dalam pelayar pada peranti yang digunakan sahaja. Tekan **Muat turun data (backup)** dengan kerap.

## Ubah acara atau kategori
Edit senarai `ACARA` dan `KATEGORI` di bahagian atas `app.js`.

## Data MSSD 2026
`seed-mssd-2026.js` dijana daripada buku keputusan MSSD Kota Belud 2026 menggunakan skrip dalam `tools/`:
```
pdftotext -layout bukukeputusan.pdf buku.txt
python3 tools/parse.py buku.txt parsed.json
python3 tools/build_seed.py parsed.json seed-mssd-2026.js
```
Ia mengandungi 72 acara (kategori 15, 18 dan terbuka), keputusan emas 2026 sebagai sasaran, dan semua atlet SMK Arshad dengan keputusan mereka.

## Ikon app
Ikon Smart Athletics (huruf S sebagai trek emas dengan garisan penamat) berada dalam `icons/`. Sumber asal ialah `icons/icon.svg`; fail PNG/ICO dijana daripadanya. Rujukan ikon ada dalam `index.html` (favicon, apple-touch-icon) dan `manifest.webmanifest` (Android). Jika ikon ditukar lagi, naikkan nombor `?v=` supaya telefon tidak guna ikon lama.

## Kongsi data antara guru
Tekan bar status di bawah tajuk app. Ketua menyediakan Google Sheet sekali sahaja mengikut langkah dalam panel itu, kemudian menghantar pautan jemputan kepada guru lain.

- Setiap telefon menyimpan salinan sendiri dan menghantar perubahan sahaja, jadi app berfungsi tanpa internet dan menghantar kemudian.
- Jika dua guru mengubah medan yang sama, perubahan yang terakhir sampai digunakan. Perubahan pada rekod atau medan berbeza digabungkan.
- Rekod yang dipadam ditanda `ya` dalam lajur `dipadam` pada Google Sheet, jadi isinya masih ada di situ.
- **Repo ini awam: jangan sesekali commit kod pasukan, pautan jemputan atau alamat Web app.**

Jalankan ujian: `node tests/kongsi.test.js` dan `node tests/rekod.test.js` (perlukan Playwright).

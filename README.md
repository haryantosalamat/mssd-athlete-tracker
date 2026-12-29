# Penjejak Atlet MSSD Kota Belud

App ringkas untuk jurulatih olahraga sekolah menjejak atlet ke arah sasaran **10 emas di MSSD Kota Belud 2027**.

## Fungsi
- **Atlet**: senarai atlet mengikut kategori (L/P 12, 15, 18) dan acara.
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
| `manifest.webmanifest`, `icons/` | Nama dan ikon app bila ditambah ke skrin utama telefon |

## Nota penting
Data disimpan dalam pelayar pada peranti yang digunakan sahaja. Tekan **Muat turun data (backup)** dengan kerap.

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

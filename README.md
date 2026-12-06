# Bank Sampah Digital

Aplikasi PWA untuk operasional bank sampah: frontend statis di GitHub Pages dan REST API Google Apps Script dengan Google Sheets sebagai database. Antarmuka mengikuti layar Stitch di `stitch_bank_sampah_digital_dashboard/`.

## Struktur

- `frontend/` — halaman web, CSS/JavaScript, konfigurasi URL GAS, manifest, dan service worker.
- `gas/` — backend GAS, setup database, autentikasi, transaksi, migrasi spreadsheet, CRM, dan antrean notifikasi.
- `PRD-Bank-Sampah-Digital.md` — kebutuhan produk dan alur aplikasi.
- `stitch_bank_sampah_digital_dashboard/` — referensi desain.

## Pratinjau lokal

Jalankan server statis dari folder proyek:

```powershell
python -m http.server 8765 --directory frontend
```

Buka `http://localhost:8765/?demo=1` untuk melihat pratinjau dengan data fiktif. Mode demo hanya untuk mencoba antarmuka; perubahan tidak tersimpan ke database dan bukan autentikasi produksi. Tanpa `?demo=1`, aplikasi menolak login sampai `GAS_URL` dikonfigurasi.

## Menyiapkan backend

Ikuti [petunjuk backend GAS](./gas/README.md). Ringkasnya: buat spreadsheet database, salin file `.gs` ke proyek Apps Script, set `SPREADSHEET_ID` di Script Properties, jalankan `setupAppEnvironment()`, lalu masukkan data admin sementara dan jalankan `createFirstAdminFromProperties()`. Setelah itu deploy sebagai Web App. Jangan memasukkan token, PIN, API key, atau ID sumber daya rahasia ke frontend atau repository publik.

## Menghubungkan frontend

Setelah deployment GAS, isi `GAS_URL` di `frontend/js/config.js` dengan URL Web App `/exec`. URL ini bukan token rahasia; seluruh aksi privat tetap memerlukan sesi yang diverifikasi backend. POST browser menggunakan `text/plain;charset=utf-8`.

Frontend dapat di-host melalui HTTPS di GitHub Pages. Publikasikan hanya isi `frontend/` ke repository frontend dan deploy backend secara terpisah. Untuk push pertama dan aktivasi GitHub Pages, gunakan Terminal/Git agar struktur direktori tetap utuh. Deployment belum dilakukan dari workspace ini.

## Integrasi opsional

- **Scan AI:** belum aktif sampai adaptor HTTPS dan kunci provider disetel di Script Properties. Foto hanya dikirim setelah persetujuan eksplisit; hasilnya adalah saran yang harus dikonfirmasi petugas.
- **WhatsApp:** belum aktif sampai token Fonnte disetel di Script Properties dan kanal diaktifkan admin. Pengiriman dilakukan lewat antrean backend; opt-out dan persetujuan kanal tetap berlaku.
- **GPS:** hanya diminta saat petugas menyetujui penggunaan lokasi pada transaksi. HTTPS diperlukan pada perangkat/browser; alamat manual tersedia sebagai alternatif.

## Batasan verifikasi

Frontend dapat dipratinjau secara lokal. Backend Apps Script perlu diuji di akun Google yang memiliki spreadsheet dan otorisasi yang sesuai. Belum ada URL GAS, spreadsheet produksi, kredensial provider AI/Fonnte, atau repository GitHub yang dikonfigurasi.

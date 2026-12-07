# Backend GAS — Bank Sampah Digital

Implementasi ini hanya mencakup backend Google Apps Script. Backend adalah REST API JSON untuk frontend statis; tidak memakai `HtmlService`, iframe, ataupun `google.script.run`.

## Berkas

- `Kode.gs` — skema Sheets, setup idempoten, autentikasi HMAC, validasi, dispatcher REST, dan utilitas.
- `Data.gs` — akun/nasabah, kategori/harga, setoran, penarikan, transaksi, dashboard, dan laporan.
- `Notifikasi.gs` — scan foto melalui adaptor AI, CRM, antrean WA/email, kampanye, serta pemroses trigger.
- `Migrasi.gs` — migrasi spreadsheet sumber dengan pemindaian/dry-run dan upsert aman.

## Penyiapan dan deployment

1. Buat proyek Apps Script baru pada akun Google yang memang berhak mengakses spreadsheet operasional. Salin seluruh file `.gs` ke proyek tersebut.
2. Buat spreadsheet database kosong dan tambahkan Script Property `SPREADSHEET_ID` berisi ID spreadsheet itu. Jangan menyimpan ID, token, atau kredensial dalam sheet atau kode.
3. Jalankan `setupAppEnvironment()` dari editor Apps Script. Fungsi ini hanya membuat sheet yang belum ada dan header-nya; tidak menghapus/menimpa baris yang sudah ada. Header sheet yang sudah terisi tetapi tidak cocok akan menghasilkan error, bukan diubah otomatis. Fungsi ini membuat `SESSION_SECRET` dari digest SHA-256 atas UUID GAS jika belum ada, menyimpannya hanya di Script Properties, dan tidak mencatat nilainya. Fungsi ini juga memasang trigger `prosesAntrianNotif` satu menit sekali.
4. Di **Project Settings → Script Properties**, tambahkan sementara `INITIAL_ADMIN_NAME`, `INITIAL_ADMIN_PHONE`, dan `INITIAL_ADMIN_PIN`. Pilih fungsi `createFirstAdminFromProperties` di editor Apps Script, lalu klik **Run** dan berikan otorisasi. Fungsi ini hanya berhasil sebelum admin pertama ada dan menghapus ketiga property bootstrap setelah dicoba, termasuk jika pembuatan gagal. PIN harus 6–12 angka; jangan kirimkan PIN melalui chat. Simpan akses editor proyek dan spreadsheet hanya untuk personel tepercaya.
5. Opsional, tambahkan Script Properties:
   - `FONNTE_TOKEN` — token gateway Fonnte. Tetap nonaktif sampai admin mengaktifkan kanal lewat API.
   - `AI_API_URL` dan `AI_API_KEY` — endpoint adaptor AI dan kuncinya. Penyedia harus menerima format request dan menghasilkan format response yang dijelaskan di bawah.
   - `NOTIF_WA_ENABLED` dan `NOTIF_EMAIL_ENABLED` tidak perlu diisi saat setup; default keduanya nonaktif. Ubah kanal lewat action `notifications.settings`.
6. Berikan otorisasi Apps Script untuk Sheets, pemicu waktu, `UrlFetchApp`, dan `MailApp` (bila kanal email digunakan). Deploy sebagai **Web app**, **Execute as: Me**, akses yang dapat membuka endpoint untuk frontend publik. Login dan setiap pemeriksaan peran tetap dilakukan backend.
7. Gunakan URL `/exec` deployment versi aktif pada frontend. Setiap perubahan kode setelah deploy membutuhkan versi deployment baru. Tidak ada kredensial live di workspace ini dan deployment belum dilakukan.

Tidak ada sheet konfigurasi rahasia. Sumber konfigurasi sensitif adalah Script Properties melalui helper `prop_`, `setProp_`, `setProps_`, dan `delProp_`. `Users` menyimpan hanya salt dan hash PIN iteratif, bukan PIN mentah; lindungi akses spreadsheet karena hash kredensial tetap data sensitif.

## Kontrak HTTP

Semua operasi aplikasi menggunakan **POST** dengan header:

```http
Content-Type: text/plain;charset=utf-8
```

Body JSON selalu berbentuk `{ "action": "...", "token": "...opsional...", "data": {...} }`. Contoh login:

```json
{"action":"auth.login","data":{"identifier":"<NOMOR_TELEPON_ATAU_ANGGOTA>","pin":"<PIN_DARI_PENGGUNA>"}}
```

Jangan gunakan `application/json` untuk POST browser ke GAS karena dapat memicu CORS preflight. Token HMAC dikirim hanya di body, bukan URL. Respons:

```json
{"success":true,"data":{},"meta":{"ms":12,"version":"1.0.0","cached":false}}
```

Respons gagal tetap memakai `success:false`, `message`, dan `meta`. `doGet` sengaja tidak menyediakan data pribadi atau endpoint GET. Jangan menggunakan pola `no-cors`; frontend perlu membaca respons JSON GAS.

### Aksi

Semua aksi di bawah selain `auth.login` dan `auth.register` memerlukan token valid di body. Token HMAC berlaku 12 jam; peran dibaca ulang dari sheet `Users` pada setiap request, jadi klaim peran dari klien tidak dipercaya.

| Action | Akses | Data penting |
|---|---|---|
| `auth.login` | Publik | `identifier` (email, telepon, atau nomor anggota), `pin` |
| `auth.register` | Publik | `name`, `method:"email"|"phone"`, `identifier`, `pin` |
| `auth.me`, `auth.logout`, `app.boot` | Semua peran | — |
| `dashboard.summary` | Admin, petugas, nasabah | `from`, `to`; nasabah hanya melihat saldo/aktivitasnya |
| `members.list`, `members.get` | Semua peran sesuai kepemilikan | `search`, `limit`, `offset`, `memberId`; email hanya untuk admin/nasabah pemilik. Petugas hanya mendapat alamat melalui `members.get` dengan `includeAddress:true` dan alasan akses (dicatat audit) |
| `members.create`, `members.update` | Admin | Nama, telepon, email, alamat, nomor anggota, status, consent, dan `reason` untuk update |
| `users.list`, `users.create`, `users.update` | Admin | `pin` hanya pada request create/reset; tidak pernah dikembalikan |
| `categories.list` | Semua peran | Admin dapat meminta `includeInactive:true` |
| `categories.create`, `categories.update` | Admin | `name`, `unit`, `active`, `reason` |
| `prices.list` | Semua peran | `categoryId`, `limit`, `offset` |
| `prices.create` | Admin | `categoryId`, `pricePerUnit`, `effectiveFrom` |
| `deposits.create` | Admin, petugas | `memberId`, `idempotencyKey`, `details:[{categoryId,weight,scanId?}]`, `location?`; harga/satuan dihitung di server |
| `deposits.list`, `deposits.review` | Sesuai peran/kepemilikan | review memakai `depositId`, `decision:"approve"|"reject"`, alasan penolakan |
| `withdrawals.create` | Admin, petugas, nasabah | `memberId`, `amount`, `idempotencyKey`; nasabah hanya boleh mengajukan untuk dirinya sendiri (field `memberId` opsional atau harus sama dengan sesi) |
| `withdrawals.list` | Semua peran sesuai kepemilikan | Nasabah hanya melihat penarikannya sendiri |
| `withdrawals.review` | Admin, petugas | `withdrawalId`, `decision`, alasan penolakan; saldo dicek ulang saat persetujuan |
| `transactions.list`, `reports.transactions` | Semua peran sesuai kepemilikan | `from`, `to`, `memberId`, `categoryId`, `status`, `limit`, `offset` |
| `reports.summary` | Semua peran sesuai kepemilikan | `from`, `to`, opsional `memberId`; maksimal 366 hari |
| `scan.classify` | Admin, petugas | `mimeType`, `imageBase64`, `consentExternalProcessing:true` |
| `scans.list`, `scan.confirm` | Admin, petugas | `depositId` atau `scanId` + `categoryId` |
| `notifications.list`, `notifications.settings`, `notifications.telemetry`, `notifications.queue` | Admin | status antrean dan kegagalan enqueue tanpa data penerima; antrean kampanye menggunakan kontak CRM dan `confirmConsent:true` |
| `crm.contacts.list` | Admin | Kontak lengkap (termasuk telepon, email, catatan) |
| `crm.interactions.list/create` | Admin, petugas | filter/pencatatan interaksi |
| `crm.campaigns.list` | Admin | status kampanye dan jumlah penerima antrean |
| `crm.contacts.create/update`, `crm.campaign.queue` | Admin | consent, opt-out, kanal, kontak/segmen, pesan kampanye |

`limit` maksimal 100; `offset` maksimal 20.000. List mengembalikan `{items,page:{limit,offset,total,nextOffset}}`. Email nasabah hanya dikembalikan kepada admin dan nasabah pemiliknya; petugas tidak mendapat email dari API nasabah/CRM. Daftar nasabah tidak membuka alamat untuk petugas; akses alamat petugas diminta eksplisit pada detail dan masuk audit. Lokasi transaksi hanya ditampilkan kepada admin, nasabah pemilik transaksi, atau petugas pencatat setoran tersebut. `location` pada setoran mendukung jenis `bank_sampah`, `alamat_nasabah`, atau `lainnya`. Koordinat hanya disimpan bila `consentLocation:true` dan lintang/bujur lolos validasi.

`members.list`, `prices.list`, dan `transactions.list` memakai cache ScriptCache berversi dengan TTL 60 detik. Kunci hasil mencakup identitas sesi/peran, filter, dan halaman; token maupun rahasia tidak dicache. Perubahan data terkait menaikkan versi cache. Jika CacheService gagal atau hasil terlalu besar untuk dicache, backend tetap mengembalikan hasil lengkap dari Sheets.

Pada instalasi baru, sheet `Members` memiliki kolom `Email` di bagian akhir. Untuk instalasi lama, tambahkan header `Email` sebagai kolom terakhir pada sheet `Members` (tanpa mengubah baris data) sebelum menjalankan versi kode ini; setup sengaja menolak perubahan header otomatis.

Pendaftaran publik membuat profil nasabah dan akun aktif secara langsung. PIN disimpan sebagai hash bersalt; pendaftaran email/telepon belum memakai OTP sehingga kontak tidak dianggap terverifikasi. Akun dapat masuk menggunakan email/telepon yang didaftarkan atau nomor anggota, bersama PIN.

Setoran dan penarikan baru berstatus `Menunggu`. Saldo hanya menghitung yang `Disetujui`; review setoran/penarikan menggunakan lock, dan penarikan dicek kembali terhadap saldo saat disetujui. Wajibkan `idempotencyKey` unik untuk mencegah duplikasi saat klien mengulang request.

### Adaptor klasifikasi gambar

Jika `AI_API_URL` dan `AI_API_KEY` tersedia, backend mengirim JSON berisi `image:{mimeType,data}`, daftar kategori aktif, dan prompt; header autentikasi memakai API key dari Script Properties. Adaptor harus mengembalikan `{"categoryId":"ID_KATEGORI","confidence":0.0}` atau object yang sama di dalam `result`. Implementasi penyedia belum dipilih, sehingga endpoint/format ini mungkin memerlukan adaptor spesifik. Bila konfigurasi, provider, atau hasil tidak valid, backend mengembalikan error yang meminta pemilihan kategori manual. Saran AI tidak menetapkan berat/harga dan wajib dikonfirmasi melalui `scan.confirm` sebelum scan dapat dikaitkan ke detail setoran. Foto tidak disimpan ke Drive.

### WA, email, dan CRM

Antrean hanya diproses oleh trigger waktu, maksimal 10 pesan per eksekusi; request transaksi/kampanye tidak mengirim pesan langsung. Persetujuan setoran atau penarikan menambahkan notifikasi status ke antrean hanya bila kanal aktif dan kontak CRM memberi consent. Jika penambahan antrean gagal, transaksi tetap berhasil; backend mencatat kode generik tanpa penerima/rahasia ke audit dan Script Properties. Admin dapat memantau hitungan, status antrean, serta kegagalan terakhir lewat `notifications.telemetry`. Worker memeriksa ulang status opt-out/consent sebelum mengirim. Semua kanal nonaktif secara default; WA memerlukan `FONNTE_TOKEN` dan kanal aktif, email memerlukan kanal aktif. Kampanye wajib mengonfirmasi consent, mengabaikan kontak opt-out, dan hanya menargetkan kontak dengan alamat serta consent kanal yang sesuai. Token Fonnte dan kunci AI tidak pernah dikembalikan atau dicatat.

Pengiriman eksternal bersifat **at-least-once**, bukan exactly-once: bila eksekusi terputus sesudah provider menerima pesan tetapi sebelum status antrean diperbarui, pesan dapat terkirim ulang. Provider WA yang dikonfigurasi adalah Fonnte. Belum ada matriks template peristiwa otomatis atau validasi nomor WA; kampanye CRM dan antrean email/WA sudah tersedia.

## Migrasi spreadsheet lama

Jalankan `migrasiDryRun("ID_ATAU_URL_SUMBER")` terlebih dahulu dari editor. Setelah meninjau hitungan, jalankan `migrasiJalankan("ID_ATAU_URL_SUMBER", false)`. Fungsi bersifat editor-only (tidak dirutekan lewat API), membuka sumber hanya untuk dibaca, memetakan kolom berdasarkan nama header, memakai ID pertama sebagai kunci idempoten, dan menulis secara batch. Untuk ID yang telah ada di target, hanya sel kosong yang diisi; keputusan target yang sudah tercatat tidak ditimpa.

Hanya sheet dengan nama yang sama dengan skema target yang diproses. Baris/kolom rahasia seperti PIN, hash, salt, token, API key, dan credential tidak disalin. Email dipetakan berdasarkan nama header; persetujuan komunikasi tidak dipindahkan, sehingga kontak harus memberi persetujuan kembali di target sebelum dapat menerima pesan. Sheet `Users`, `Notifications`, dan `WACampaigns` sengaja dilewati; kolom `Members.UserID` juga tidak dipindahkan. Akun lama harus dibuat ulang/reset PIN dan ditautkan pada target. Sheet antrean tidak dimigrasikan agar pesan lama tidak terkirim ulang. Dry-run tidak mengunci penulisan; eksekusi nyata mengunci akses penulisan selama pemindaian dan penulisan, jadi jadwalkan di waktu pemeliharaan.

## Batasan dan hal yang perlu diputuskan sebelum produksi

- Identitas serta izin akun Google pemilik, spreadsheet database, URL deployment, dan izin deployment belum tersedia di workspace.
- Tentukan kebijakan siapa yang boleh menyetujui setoran/penarikan; implementasi saat ini mengizinkan admin dan petugas.
- Tetapkan provider/model AI, endpoint kompatibel, biaya, retensi, serta persetujuan pengguna sebelum pemrosesan foto diaktifkan.
- Fonnte, alamat pengirim email, template/matriks notifikasi, bukti PDF/CSV, serta kebijakan retensi foto belum dikonfigurasi. File foto tidak disimpan; ekspor/cetak diserahkan ke frontend.
- Google Sheets bukan database transaksi penuh: lock membantu serialisasi, tetapi operasi multi-sheet tidak atomik bila eksekusi Google gagal di tengah penulisan. Parent setoran ditulis terakhir agar detail tanpa transaksi tidak dihitung saldo.
- Pembacaan finansial/laporan dibatasi 20.000 baris per sheet dan rentang laporan 366 hari. Jika data melampaui batas ini, operasi berhenti dengan error alih-alih menghitung saldo parsial; evaluasi database lain sebelum skala lebih besar.
- Password/PIN policy saat ini 6–12 digit dan hash iteratif; lakukan uji beban dan peninjauan kebijakan PIN sebelum produksi. Beri hak akses sheet/proyek hanya kepada pengelola tepercaya.
- Tidak ada deployment, credential live, uji integrasi Google, atau uji provider. Frontend diuji lokal dalam mode demo; hasil itu tidak membuktikan integrasi GAS/Google maupun provider eksternal.

# PRD — Bank Sampah Digital

**Status:** Rancangan awal siap ditinjau  
**Platform:** Frontend PWA statis di GitHub Pages, GAS sebagai REST API JSON, Google Sheets sebagai database, dengan Google Drive/Gmail dan WhatsApp gateway opsional.

## 1. Ringkasan Eksekutif

Bank Sampah Digital membantu warga dan pengelola mencatat setoran sampah, menghitung nilai tabungan, memproses penarikan, dan memantau aktivitas bank sampah. Saat mencatat setoran, petugas dapat memotret sampah untuk memperoleh saran kategori berbantuan AI, lalu mengonfirmasinya sendiri. Aplikasi juga mendukung alamat nasabah dan lokasi setoran yang terpisah, dengan pencatatan GPS yang opsional. Frontend berbentuk PWA statis; autentikasi dan data transaksi dilayani oleh backend GAS melalui REST API.

## 2. Tujuan Produk & Nilai Bisnis

- Mengurangi pencatatan manual yang tercecer atau sulit direkap.
- Memudahkan petugas mencatat jenis dan berat sampah yang disetor.
- Memberikan informasi saldo dan riwayat transaksi kepada nasabah.
- Membantu admin mengelola harga sampah, pengguna, dan laporan.
- Menyediakan data yang lebih transparan untuk evaluasi kegiatan bank sampah.

## 3. Pengguna Target & Hak Akses

| Peran | Hak akses |
|---|---|
| **Admin** | Mengelola akun dan data nasabah, kategori serta harga sampah, melihat seluruh transaksi dan laporan, serta memproses koreksi dengan alasan yang tercatat. Akses alamat dan lokasi hanya untuk kebutuhan operasional yang berwenang. |
| **Petugas** | Mencari nasabah, mencatat setoran, dan melihat alamat/lokasi yang diperlukan untuk transaksi yang sedang ditangani; mengajukan atau mencatat penarikan sesuai kebijakan pengelola. |
| **Nasabah** | Melihat profil dan alamatnya sendiri, saldo, riwayat setoran dan penarikan, serta lokasi transaksi miliknya sendiri. |

Saldo dihitung dari transaksi yang disetujui, bukan diedit langsung. Koreksi transaksi harus menyimpan alasan dan identitas petugas yang melakukan perubahan.

## 4. Arsitektur Data & Integrasi Google Workspace

### Google Sheets

- **Pengguna:** ID pengguna, nama, nomor telepon/login, hash PIN/kredensial, peran, status akun.
- **Nasabah:** ID nasabah, ID pengguna, nomor anggota, alamat domisili, tanggal bergabung, status.
- **KategoriSampah:** ID kategori, nama, satuan, status aktif.
- **HargaSampah:** ID harga, ID kategori, harga per satuan, tanggal mulai berlaku, status.
- **Setoran:** ID transaksi, ID nasabah, tanggal, petugas, status, catatan.
- **DetailSetoran:** ID detail, ID transaksi, kategori, berat, harga saat transaksi, nilai.
- **PemindaianSampah:** ID pemindaian, ID transaksi/detail (jika tersedia), saran kategori, skor keyakinan, kategori hasil konfirmasi petugas, status pemindaian, waktu, dan ID berkas foto opsional.
- **LokasiSetoran:** ID lokasi, ID transaksi, jenis/nama lokasi, alamat lokasi setoran, koordinat lintang/bujur opsional, akurasi GPS, waktu pengambilan koordinat, status izin, dan waktu persetujuan lokasi.
- **Penarikan:** ID transaksi, ID nasabah, tanggal, jumlah, petugas, status, catatan.
- **AuditLog:** waktu, pengguna, tindakan, jenis dan ID data, alasan perubahan.
- **CRMContacts:** kontak, segmen/tag, sumber data, status opt-out, serta persetujuan WhatsApp/email.
- **CRMInteractions:** riwayat komunikasi dan catatan tindak lanjut.
- **Notifications:** antrean pesan, kanal, penerima, status, percobaan, dan waktu kirim.
- **WACampaigns:** ringkasan kampanye WhatsApp/email yang dibuat admin.

Harga yang digunakan disimpan pada detail transaksi supaya perubahan harga berikutnya tidak mengubah nilai transaksi lama. Saldo nasabah berasal dari total setoran yang disetujui dikurangi penarikan yang disetujui.

Alamat domisili disimpan pada data **Nasabah** dan tidak otomatis dianggap sebagai lokasi setoran. Setiap transaksi setoran menyimpan lokasi aktual secara terpisah, yang dapat berupa titik bank sampah, alamat nasabah, atau alamat lain. Simpan koordinat hanya jika pengguna memberi izin.

### Google Drive, Gmail, dan dokumen

- Bukti foto bersifat opsional; jika digunakan, berkas disimpan di folder Drive terbatas dan tidak dibagikan secara publik.
- Foto untuk klasifikasi AI diproses melalui layanan pengenalan gambar yang dipilih saat implementasi. Penyimpanan foto sumber tidak wajib; jika disimpan sebagai bukti, batasi akses dan masa retensinya.
- Bukti setoran dapat ditampilkan atau dicetak sebagai PDF.
- Notifikasi email bersifat opsional jika pengguna memiliki alamat email; aplikasi tetap menyediakan bukti transaksi tanpa email.

## 5. Persyaratan Fungsional

1. **Login dan pengelolaan akun:** Admin mengelola akun nasabah/petugas; login menggunakan identitas dan PIN. Sesi ditandatangani backend dan setiap fitur memeriksa peran serta kepemilikan data di sisi server.
2. **Pencatatan setoran:** Petugas memilih nasabah, memasukkan satu atau beberapa kategori dan berat, lalu sistem memakai harga yang berlaku untuk menghitung nilai.
3. **Scan jenis sampah:** Petugas mengambil/memilih foto sampah; layanan AI memberikan saran kategori dari daftar kategori aktif beserta skor keyakinan. Petugas wajib mengonfirmasi atau mengganti kategori sebelum transaksi disimpan. Jika layanan tidak tersedia, hasil tidak meyakinkan, atau kamera tidak dapat digunakan, petugas dapat memilih kategori secara manual. AI tidak menetapkan harga, berat, atau saldo.
4. **Alamat dan lokasi setoran:** Data nasabah menyimpan alamat domisili. Pada setiap setoran, petugas memilih jenis lokasi (bank sampah, alamat nasabah, atau lokasi lain), memasukkan/mengoreksi alamat setoran, dan secara opsional mengizinkan aplikasi mengambil koordinat GPS. Tampilkan lokasi pada detail transaksi; sediakan tautan untuk membuka koordinat di aplikasi peta bila tersedia. Aplikasi tidak melakukan pelacakan lokasi terus-menerus.
5. **Penarikan tabungan:** Sistem memvalidasi saldo tersedia sebelum penarikan disetujui dan dicatat.
6. **Saldo dan riwayat:** Nasabah dapat melihat saldo serta transaksi miliknya; petugas dan admin dapat mencari transaksi sesuai kewenangan.
7. **Pengelolaan kategori dan harga:** Admin dapat mengatur kategori dan harga dengan tanggal mulai berlaku.
8. **Dashboard dan laporan:** Menampilkan kartu ringkasan tabungan nasabah, nilai setoran, berat sampah terkumpul, dan penarikan dalam periode terpilih. Grafik merangkum setoran per kategori dan tren setoran dari waktu ke waktu. Tabel aktivitas menyediakan filter tanggal, nasabah, kategori, dan status. Petugas/admin yang berwenang dapat meninjau lokasi setoran pada detail transaksi.
9. **Ekspor dan bukti transaksi:** Admin dapat mengunduh laporan CSV/Excel dan mencetak atau mengunduh ringkasan PDF.
10. **Validasi:** Berat dan jumlah harus bernilai positif; transaksi wajib memiliki nasabah dan petugas; penarikan tidak boleh melebihi saldo yang tersedia. Kategori hasil scan wajib dikonfirmasi petugas. GPS bersifat opsional; jika izin ditolak atau tidak tersedia, alamat dapat diisi manual. Transaksi ditolak atau dibatalkan tidak dihitung dalam saldo.
11. **CRM dan notifikasi:** Admin mengelola kontak, tag/segmen, persetujuan kanal, opt-out, interaksi, dan kampanye. Notifikasi email/WhatsApp bersifat opsional, nonaktif secara default, dan hanya diproses melalui antrean backend setelah persetujuan yang sesuai.
12. **PWA:** Frontend dapat dipasang di perangkat dan menyimpan shell statis untuk akses cepat. Data pribadi/API tidak disimpan dalam cache service worker; aksi tulis saat offline harus ditolak dengan pesan yang jelas.

## 6. Batasan Teknis & Mitigasi Kuota GAS

- Google Sheets menjadi penyimpanan utama; sistem cocok untuk operasional skala komunitas dan perlu dievaluasi kembali bila volume pengguna atau transaksi tumbuh besar.
- GAS memiliki batas waktu eksekusi, umumnya hingga 6 menit. Operasi data menggunakan baca/tulis batch dan laporan dibatasi berdasarkan periode atau halaman.
- Pengiriman setoran dan penarikan memakai `LockService` untuk mengurangi risiko transaksi bersamaan menghasilkan saldo yang keliru.
- Cache hanya digunakan untuk data referensi yang relatif stabil, seperti kategori dan harga; cache bukan sumber saldo.
- Validasi, pemeriksaan peran, serta pengecekan kepemilikan data dilakukan di server—bukan hanya di antarmuka.
- Akses spreadsheet dan folder Drive dibatasi. Aplikasi tidak memberikan akses langsung kepada pengguna ke seluruh data.
- Scan AI memerlukan koneksi internet dan layanan pengenalan gambar eksternal yang dipilih saat implementasi; layanan, biaya, dan batas kuotanya perlu ditinjau sebelum diaktifkan. Simpan kredensial layanan hanya di Script Properties/server, jangan di HTML atau JavaScript yang dikirim ke browser.
- Foto dikompres dan dikirim hanya untuk kebutuhan klasifikasi; tampilkan kegagalan layanan secara jelas dan sediakan pemilihan kategori manual. Jangan menganggap saran AI sebagai keputusan final.
- GPS menggunakan izin lokasi perangkat/browser dan dapat tidak tersedia atau kurang akurat. Simpan koordinat hanya setelah persetujuan, catat akurasi/waktu jika tersedia, dan sediakan input alamat manual sebagai fallback. Jangan meminta lokasi di luar alur pencatatan setoran.
- Batasi akses alamat dan koordinat berdasarkan peran. Gunakan hanya untuk operasional setoran; jangan tampilkan alamat atau titik lokasi pribadi pada dashboard publik.
- Frontend hanya menyimpan URL GAS publik sebagai konfigurasi. Token Fonnte, kunci AI, PIN/hash, dan rahasia sesi disimpan hanya di Script Properties; jangan pernah dikirim ke browser.
- Semua operasi privat memakai POST dengan `Content-Type: text/plain;charset=utf-8` untuk menghindari CORS preflight GAS. Token sesi berada di body request, bukan URL.
- Service worker hanya menyimpan aset statis PWA; cache API, sesi, alamat, koordinat, dan transaksi dilarang.
- Pengiriman WA/email berjalan melalui antrean dan trigger waktu di backend, bukan di browser atau di dalam proses simpan transaksi. Kontak opt-out atau tanpa persetujuan tidak boleh menjadi penerima kampanye.

## 7. Spesifikasi Tampilan & Antarmuka

### Arah visual berdasarkan referensi

- **Gaya:** Dashboard finansial modern, minimalis, lapang, dan mudah dipindai; gunakan bidang putih/abu-abu muda, teks gelap, serta aksen hijau tua/teal yang sesuai dengan identitas bank sampah.
- **Struktur desktop:** Sidebar navigasi di kiri dan area konten utama di kanan. Header memuat sapaan pengguna, pencarian transaksi, notifikasi, dan profil akun.
- **Navigasi:** Dashboard, Setoran, Penarikan, Transaksi, Nasabah, Kategori & Harga, Laporan, Akun Pengguna, CRM & Notifikasi, dan Pengaturan. Menu yang tampil dan dapat digunakan mengikuti peran pengguna.
- **Responsif:** Pada layar kecil, sidebar berubah menjadi menu ringkas/hamburger; kartu ringkasan ditumpuk, grafik tetap terbaca, dan tabel dapat digulir atau disajikan sebagai daftar transaksi.

### Dashboard pengelola

- Kartu metrik untuk **saldo tabungan nasabah**, **nilai setoran**, **berat sampah terkumpul**, dan **jumlah/nilai penarikan** pada periode yang dipilih.
- Grafik donat untuk komposisi setoran berdasarkan kategori sampah.
- Grafik batang untuk tren berat atau nilai setoran per bulan; pilihan rentang waktu tersedia.
- Ringkasan transaksi terbaru dengan status yang jelas, serta pintasan untuk mencatat setoran dan membuka laporan.
- Gunakan label yang spesifik pada setiap metrik agar tidak tertukar antara berat (kg) dan nilai uang (Rp).

### Halaman transaksi dan nasabah

- Tabel aktivitas mengikuti referensi: tanggal/waktu, nasabah, jenis transaksi, kategori atau rincian sampah, berat, nilai (Rp), petugas, dan status.
- Sediakan pencarian serta filter tanggal, nasabah, kategori, dan status; ekspor data yang sudah difilter ke CSV/Excel atau PDF.
- Halaman detail menampilkan rincian transaksi dan bukti yang dapat dicetak.
- Dashboard nasabah menampilkan saldo milik nasabah tersebut, riwayat setoran/penarikan, serta rincian nilai dan berat setoran.

### Halaman dan interaksi

- Halaman utama: login, dashboard sesuai peran, pencatatan setoran, penarikan, daftar/riwayat transaksi, profil dan saldo nasabah, pengelolaan nasabah dan akun, pengaturan harga, CRM & notifikasi, laporan, serta pengaturan aplikasi.
- Form setoran mendukung beberapa kategori dalam satu transaksi dan menampilkan estimasi nilai sebelum disimpan.
- Pada form setoran, sediakan tombol **Scan Sampah** untuk membuka kamera perangkat atau memilih foto; tampilkan foto, saran kategori, skor keyakinan, dan pilihan konfirmasi/ganti kategori.
- Sediakan pilihan lokasi setoran terpisah dari alamat nasabah: titik bank sampah, alamat nasabah, atau lokasi lain. Tombol **Gunakan Lokasi Saya** meminta izin GPS secara eksplisit; alamat tetap dapat diketik atau diperbaiki secara manual.
- Tampilkan hasil scan dan lokasi sebagai bagian dari ringkasan sebelum transaksi disimpan. Jangan tampilkan atau simpan koordinat jika izin tidak diberikan.
- Gunakan status transaksi dan umpan balik berhasil/gagal yang mudah dikenali; konfirmasi diperlukan untuk tindakan sensitif seperti penarikan atau koreksi.

## 8. Deployment & Tahapan Pengujian

### Deployment

- Deploy sebagai **Web App GAS yang berjalan atas akun pemilik** agar aplikasi dapat mengakses spreadsheet tanpa membagikan spreadsheet kepada pengguna.
- Karena frontend GitHub Pages perlu mengakses endpoint, URL Web App dapat dibuka untuk dipanggil dari web; semua data dan aksi privat wajib dilindungi login, token sesi, validasi, serta pemeriksaan peran di server. Jangan mengandalkan penyembunyian menu di antarmuka sebagai pengamanan.
- Frontend statis dipublikasikan di GitHub Pages secara terpisah dari kode backend. Repository frontend tidak boleh berisi token, kredensial, atau berkas konfigurasi rahasia.
- Uji terlebih dahulu dengan data contoh dan sejumlah pengguna terbatas sebelum digunakan untuk transaksi nyata. PWA hanya boleh dinyatakan siap setelah manifest, ikon, HTTPS, dan service worker diverifikasi.

### Pengujian sebelum rilis

- Pastikan perhitungan nilai setoran menggunakan harga yang berlaku dan tetap konsisten setelah harga diperbarui.
- Pastikan saldo hanya menghitung transaksi yang disetujui dan penarikan melebihi saldo ditolak.
- Uji saran kategori AI dengan foto yang jelas, tidak jelas, dan tidak didukung; pastikan petugas dapat mengganti saran serta meneruskan proses secara manual saat layanan AI gagal.
- Uji akses kamera pada perangkat yang didukung, penolakan izin kamera, dan alur pilih foto sebagai alternatif.
- Uji GPS saat izin diberikan, ditolak, tidak tersedia, atau hasilnya tidak akurat; pastikan alamat manual tetap berfungsi dan alamat nasabah tidak tertimpa alamat lokasi setoran.
- Pastikan alamat dan koordinat hanya terlihat bagi peran yang berwenang serta tidak muncul di tampilan publik.
- Pastikan nasabah hanya dapat melihat data miliknya, sementara petugas dan admin hanya dapat melakukan tindakan sesuai peran.
- Uji pencatatan transaksi bersamaan, filter laporan, ekspor CSV, dan cetak PDF.
- Uji tampilan dan alur kerja pada ponsel serta desktop.

---

🎨 **Tahapan Khusus: Penentuan Visual UI/UX**
1. Referensi dashboard telah diberikan: gunakan inspirasi berupa sidebar navigasi, kartu metrik, grafik ringkasan, dan tabel aktivitas transaksi.
2. Pertahankan identitas Bank Sampah Digital: ganti label dan metrik finansial umum dengan istilah setoran, berat sampah, saldo tabungan, kategori sampah, dan penarikan; gunakan palet hijau/teal.
3. Jika ingin menyempurnakan desain, unggah referensi tambahan atau pratinjau Google Stitch untuk dijadikan acuan implementasi HTML/CSS.

# Panduan Lengkap Penggunaan Aplikasi SantriPay
**Ekosistem Transaksi Non-Tunai (Cashless) Terpadu YAYASAN PONDOK PESANTREN AL-HIDAYAH**

---

## Daftar Isi
1. [Gambaran Umum & Pembagian Peran](#1-gambaran-umum--pembagian-peran)
2. [Akses Masuk & Pengaturan Awal Sistem](#2-akses-masuk--pengaturan-awal-sistem)
3. [Panduan Admin / Bendahara Pondok](#3-panduan-admin--bendahara-pondok)
4. [Panduan Kasir Kantin / Merchant (POS)](#4-panduan-kasir-kantin--merchant-pos)
5. [Panduan Santri & Kios Mandiri](#5-panduan-santri--kios-mandiri)
6. [Panduan Wali Santri / Orang Tua](#6-panduan-wali-santri--orang-tua)
7. [Keamanan Kartu, PIN, & Pemecahan Masalah](#7-keamanan-kartu-pin--pemecahan-masalah)
8. [Kontak Layanan Keuangan Pondok](#8-kontak-layanan-keuangan-pondok)

---

## 1. Gambaran Umum & Pembagian Peran

**SantriPay** dirancang untuk menciptakan lingkungan pondok pesantren yang tertib tanpa peredaran uang tunai dan tanpa penggunaan ponsel oleh santri. Setiap transaksi dicatat secara otomatis menggunakan prinsip pembukuan berpasangan (*double-entry ledger*) sehingga posisi saldo sebelum dan sesudah transaksi selalu tercatat rapi.

Sistem memiliki **4 peran utama**:

| Peran | Media Akses | Fungsi Utama |
| :--- | :--- | :--- |
| **Santri** | Kartu Fisik PVC + QR Code & Anjungan Kios Mandiri | Membayar belanja memakai kartu QR + PIN, serta mengecek saldo & 5 mutasi terakhir secara mandiri. |
| **Admin / Bendahara Pondok** | Dashboard Web Bendahara | Mengelola data santri, cetak & ganti kartu QR, top-up tunai, atur limit, kelola merchant, *settlement* dana kantin, audit, dan hak akses pengguna. |
| **Kasir Kantin / Merchant** | Aplikasi Kasir POS (Tablet / Laptop + Scanner) | Menginput belanja/katalog, memindai QR kartu santri, verifikasi foto & PIN santri, melihat omzet harian, serta mencatat transaksi saat mode offline. |
| **Wali Santri / Orang Tua** | Portal Web Wali Santri | Memantau riwayat jajan anak, menerima notifikasi WhatsApp, mengatur batas jajan harian, dan melakukan top-up Virtual Account. |

---

## 2. Akses Masuk & Pengaturan Awal Sistem

### 2.1 Login ke Sistem
1. Buka halaman utama **SantriPay**.
2. Klik tombol **Masuk Sistem** di pojok kanan atas atau **Masuk dengan Akun Google** di halaman utama.
3. Pilih akun Google resmi yang terdaftar (untuk Admin utama, Kasir unit usaha, atau email Wali Santri).
4. Setelah berhasil masuk, menu navigasi di bagian atas otomatis menyesuaikan hak akses akun Anda:
   - **Admin / Bendahara** dapat mengakses seluruh modul: `Bendahara`, `Kasir POS`, `Kios Mandiri`, dan `Portal Wali`.
   - **Kasir Kantin / Kios** hanya dapat mengakses `Kasir POS` dan `Kios Mandiri`.
   - **Wali Santri** hanya dapat mengakses `Portal Wali`.

### 2.2 Memuat Data Awal (Untuk Instalasi Baru / Uji Coba)
Jika database pondok masih kosong:
1. Masuk menggunakan akun **Admin / Bendahara**.
2. Pada dashboard Bendahara, klik tombol **Muat Data Contoh Pesantren**.
3. Sistem akan otomatis membuat 4 profil santri lengkap dengan kartu QR terenkripsi, 3 unit merchant (Kantin Putra, Koperasi Pondok, Toko Kitab), serta daftar item produk POS siap pakai.
   > **Catatan:** PIN standar untuk seluruh kartu data contoh adalah `123456`.

---

## 3. Panduan Admin / Bendahara Pondok

Dashboard Bendahara memiliki **4 kartu ringkasan KPI** di bagian atas:
- **Total Dana Mengendap**: Total seluruh saldo aktif milik para santri saat ini.
- **Arus Masuk (Top-Up)**: Akumulasi seluruh pengisian saldo (tunai maupun Virtual Account).
- **Arus Keluar (Belanja)**: Total nominal belanja santri di seluruh kantin/koperasi.
- **Belum Dicairkan Merchant**: Total omzet digital di kantin/koperasi yang belum diserahkan oleh bendahara.

### 3.1 Tab Audit & Arus Kas
1. **Filter Tanggal & Rekap Audit Keuangan**: Pilih **Dari Tanggal** dan **Sampai Tanggal** (atau gunakan tombol cepat **Hari Ini**, **7 Hari Terakhir**, **Bulan Ini**, **Semua Periode**) untuk melihat rekap Top-Up Masuk (Tunai & VA), Belanja Kantin, Refund, Biaya Layanan Bulanan, Pencairan Merchant, dan Selisih Arus Kas pada periode tersebut.
2. **Rekap Real-Time per Kantin**: Kartu unit usaha otomatis menghitung jumlah transaksi & omzet sesuai rentang tanggal aktif. Klik salah satu kartu merchant untuk memfilter tabel buku besar khusus unit usaha tersebut, lalu klik ulang untuk menampilkan semua merchant.
3. **Audit Double-Entry Ledger**: Setiap baris transaksi menampilkan Invoice, Waktu, Nama & NIS Santri, Item Belanja, Nominal, serta posisi **Saldo Akhir** dan **Saldo Sebelumnya** sesuai filter periode.
4. **Rekap Top-Up Saldo Masuk**: Bagian bawah tab Audit menampilkan rincian transaksi top-up sesuai periode tanggal yang sama, lengkap dengan pemisahan metode **Tunai Loket Pondok** vs **Transfer Virtual Account** dan tombol **Ekspor CSV Top-Up**.
5. **Membatalkan / Refund Transaksi**: Jika kasir salah memasukkan nominal belanja, klik tombol **Refund** pada baris transaksi terkait. Saldo santri langsung dikembalikan dan status berubah menjadi `Refunded`.
6. **Ekspor Rekap & Laporan CSV**: Klik **Ekspor Rekap CSV** untuk mengunduh ringkasan arus kas periode & per kantin, atau **Ekspor CSV** pada buku besar untuk mengunduh rincian transaksi terfilter ke format spreadsheet (`.csv`).
7. **Log Notifikasi WhatsApp**: Panel sebelah kanan menampilkan seluruh bukti pesan otomatis yang dikirim ke WhatsApp wali santri (belanja, top-up, biaya layanan, penggantian kartu, hingga peringatan salah PIN).

### 3.2 Tab Santri & Kartu QR
1. **Registrasi Santri Baru**:
   - Klik tombol **Registrasi Santri** di kanan atas toolbar.
   - Isi **NIS**, **Gender/Asrama**, **Nama Lengkap**, **Kelas & Asrama**, **Nama Wali**, **No. WhatsApp Wali**, **Email Akun Portal Wali**, **Saldo Awal**, **Limit Harian**, serta **PIN Keamanan (4–6 digit angka)**.
   - Klik **Simpan & Cetak QR**. Sistem otomatis menghasilkan nomor Virtual Account unik dan token QR terenkripsi (`SNT-...`).
2. **Melihat & Mencetak Kartu Fisik QR ke PDF**:
   - Cari santri memakai kolom pencarian (nama, NIS, atau asrama) atau filter `Semua / Santri Putra / Santri Putri`.
   - **Cetak Satuan**: Klik tombol **Kartu QR** pada baris santri untuk membuka pratinjau kartu fisik (foto, nama, NIS, kelas/asrama, nomor kartu, dan QR Code terenkripsi), lalu klik **Unduh Kartu PDF** (format standar kartu PVC CR80 85,6 × 54 mm sisi depan & belakang siap potong) atau **Print Browser**.
   - **Cetak Massal**: Klik tombol **Cetak PDF** di toolbar tabel santri untuk mengunduh seluruh kartu santri dalam satu berkas PDF A4 siap cetak.
3. **Blokir & Ganti Kartu Hilang Secara Instan**:
   - Buka **Kartu QR** pada santri yang kartunya hilang atau rusak.
   - Pilih fitur ganti/blokir kartu dan masukkan alasan penggantian.
   - Kartu lama langsung dinonaktifkan permanen sehingga tidak dapat dipindai di kasir, sementara kartu baru aktif dengan token QR baru dan **seluruh sisa saldo otomatis berpindah aman**.
4. **Atur Limit Belanja Harian**:
   - **Per Individu**: Klik tombol **Limit** pada baris santri, masukkan nominal maksimal belanja per hari (misal `20000`), lalu klik **Simpan Limit**.
   - **Massal per Jenjang/Asrama**: Klik tombol **Atur Limit Massal**, pilih target (`Seluruh Santri`, `Jenjang MTs / SMP`, `Jenjang MA / SMA`, `Asrama Putra`, atau `Asrama Putri`), masukkan nominal baru, lalu klik **Terapkan Limit Massal**.
5. **Reset PIN & Buka Blokir PIN**:
   - Jika santri lupa PIN, klik tombol **PIN** pada baris santri, masukkan 4–6 digit PIN baru, lalu klik **Simpan PIN Baru**.
   - Jika kartu terkunci akibat salah PIN 3 kali berturut-turut, tombol **Buka PIN** berwarna merah akan muncul di baris santri tersebut agar admin bisa langsung membuka kunci sebelum 5 menit berakhir.

### 3.3 Tab Top-Up Saldo (Loket Pondok & Rekap Top-Up)
1. Buka tab **Top-Up Saldo**.
2. Pilih nama santri pada kolom **Pilih Santri**.
3. Pilih metode pembayaran: **Tunai Loket Pondok** (setoran langsung wali saat menjenguk) atau **Transfer Virtual Account**.
4. Masukkan nominal pengisian (atau klik tombol cepat `Rp 20.000`, `Rp 50.000`, `Rp 100.000`, `Rp 250.000`).
5. Klik **Proses Top-Up & Kirim Bukti WA**. Saldo santri bertambah seketika dan bukti transaksi tercatat di log WA.
6. Pada panel **Rekap & Riwayat Top-Up Saldo**, atur **Dari Tanggal / Sampai Tanggal** (atau tombol cepat **Hari Ini**, **7 Hari**, **Bulan Ini**, **Semua**) dan filter metode untuk memantau total setoran tunai maupun Virtual Account serta mengekspornya ke CSV.

### 3.4 Tab Merchant & Pencairan (Settlement)
1. **Daftar Merchant Baru**: Klik **Daftar Merchant Baru**, isi nama kantin/unit usaha, kategori (`Kantin`, `Koperasi`, `Toko Kitab`, `Laundry`), nama penanggung jawab, dan email kasir.
2. **Tambah Produk Katalog POS**: Klik **Tambah Produk POS**, pilih unit merchant, isi nama produk, harga, stok awal, dan kategori barang.
3. **Proses Settlement (Pencairan Dana Kantin)**:
   - Di akhir hari atau akhir pekan, klik **Cairkan Dana (Settlement)** pada kartu merchant yang memiliki saldo belum dicairkan.
   - Pastikan total nominal omzet cocok dengan perhitungan fisik/kasir, pilih metode penyerahan (`Serahkan Uang Tunai` atau `Transfer Rekening Pengelola`), tambahkan catatan bila perlu, lalu klik **Tandai Sudah Dicairkan**.
   - Saldo belum dicairkan merchant akan kembali menjadi **Rp 0** dan riwayat pencairan tersimpan di tabel bawah.

### 3.5 Tab Akun & Peran (RBAC)
1. Buka tab **Akun & Peran**.
2. Setiap pengguna yang pernah login akan tampil di daftar akun.
3. Gunakan dropdown di kolom **Ubah Peran** untuk menetapkan hak akses akun sebagai **Admin / Bendahara**, **Kasir Kantin / Kios**, atau **Wali Santri**.

### 3.6 Tab Profil Pesantren (Pengaturan Lembaga)
1. Buka tab **Profil Pesantren** di dashboard Bendahara.
2. Ubah secara manual **Nama Pesantren**, **Alamat Lengkap**, **Nomor HP / WhatsApp**, **Email Resmi**, **Kontak Person**, **Legalitas**, **Jam Layanan**, dan **Media Sosial**.
3. Klik **Simpan Profil Pesantren** untuk langsung memperbarui tampilan di footer, kartu PVC santri, serta halaman Ketentuan Layanan (TOS).

### 3.7 Tab Biaya Layanan Bulanan
1. Buka tab **Biaya Layanan** di dashboard Bendahara (atau atur tarif pada bagian bawah **Profil Pesantren**).
2. Aktifkan status **Biaya Layanan** dan opsi **Potong Otomatis Setiap Bulan**, pilih **Tanggal Mulai Potong Otomatis (1–28)**, isi **Nominal Biaya per Bulan (Rp)**, serta **Keterangan Potongan**, lalu klik **Simpan Pengaturan Biaya**.
3. Begitu memasuki tanggal potong setiap bulan dan Admin membuka aplikasi, sistem otomatis memotong saldo santri aktif yang mencukupi (termasuk santri yang baru menerima top-up susulan) maksimal **1 kali per bulan** tanpa potongan ganda.
4. Admin juga tetap dapat memilih periode (`YYYY-MM`) dan klik **Tagih Semua** atau **Tagih** per santri secara langsung kapan saja. Seluruh bukti potongan langsung muncul di Audit Bendahara, Portal Wali, Kios Mandiri, dan Log WhatsApp.

---

## 4. Panduan Kasir Kantin / Merchant (POS)

Buka menu navigasi **Kasir POS** di bagian atas layar.

### 4.1 Memilih Unit Usaha & Memantau Omzet
- Di bagian atas layar kasir, pastikan **Unit Usaha Aktif** sesuai dengan lokasi Anda bertugas (misalnya *Kantin Putra* atau *Koperasi Pondok*).
- Di sisi kanan ditampilkan **Omzet Hari Ini** dan **Saldo Belum Dicairkan** untuk dicocokkan saat tutup kasir.

### 4.2 Menginput Belanja Santri
Kasir dapat memilih salah satu dari dua mode input:
1. **Mode Katalog Produk**:
   - Klik item barang/makanan yang dipilih santri untuk memasukkannya ke keranjang (stok tampil di setiap kartu produk).
   - Atur jumlah item memakai tombol `+` dan `-` pada keranjang belanja.
2. **Mode Input Nominal Cepat**:
   - Klik tab **Input Nominal Cepat**.
   - Ketik total belanja atau tekan tombol cepat (`Rp 2.000` hingga `Rp 20.000`), lalu isi keterangan singkat (misalnya *Paket Nasi & Es Teh*).

### 4.3 Memindai Kartu & Verifikasi PIN Santri
1. Setelah **Total Tagihan** terisi, minta santri menunjukkan kartu fisiknya.
2. Pindai QR Code pada kartu memakai salah satu dari 3 cara:
   - Klik **Buka Kamera QR** dan arahkan QR kartu ke kotak pemindai kamera tablet/laptop.
   - Gunakan **2D Barcode Scanner USB** pada kolom input token lalu tekan Enter.
   - Atau gunakan panel **Simulasi Tap Kartu Fisik Santri** saat sesi uji coba.
3. Layar modal **Konfirmasi Identitas & PIN** akan muncul:
   - **Verifikasi Visual**: Kasir wajib mencocokkan **Foto, Nama, NIS, dan Kelas** pada layar dengan santri yang berdiri di depan kasir.
   - **Cek Saldo & Limit**: Layar langsung menampilkan apakah **Saldo Santri** dan **Sisa Limit Hari Ini** mencukupi (berwarna merah jika tidak cukup).
4. Minta santri mengetik sendiri **4–6 digit PIN** pada keypad layar sentuh, lalu klik tombol **Bayar**.
5. Jika valid, muncul banner **Pembayaran Berhasil** lengkap dengan nomor invoice dan sisa saldo santri, stok barang berkurang otomatis, dan notifikasi WA terkirim ke wali.

### 4.4 Penggunaan Mode Offline (Saat Internet Terputus)
- Jika koneksi internet pondok terputus, banner kuning **Mode Offline Aktif — Transaksi Dicatat di Antrean Lokal** muncul otomatis.
- Kasir tetap dapat memindai kartu dan memverifikasi PIN santri secara lokal. Transaksi tersimpan aman di antrean perangkat kasir dengan label `(Antrean Offline)`.
- Begitu koneksi internet pulih, klik tombol **Sinkronkan Sekarang** pada banner kuning untuk mengirimkan seluruh antrean transaksi ke buku besar server.

---

## 5. Panduan Santri & Kios Mandiri

Santri tidak memerlukan ponsel maupun uang tunai. Seluruh aktivitas keuangan santri dilakukan melalui **Kartu Fisik PVC** dan **Anjungan Kios Mandiri** (layar sentuh yang ditempatkan di kantor asrama atau area kantin).

### 5.1 Cara Mengecek Saldo & Mutasi di Kios Mandiri
1. Buka layar **Kios Mandiri**.
2. Pindai QR Code pada kartu fisik santri menggunakan kamera kios atau scanner meja.
3. Masukkan **4–6 digit PIN kartu** Anda pada keypad layar sentuh, lalu tekan **Buka Info Saldo**.
4. Layar informasi pribadi akan menampilkan:
   - **Sisa Saldo Kartu** saat ini.
   - **Sisa Limit Belanja Hari Ini** beserta batas harian yang ditetapkan orang tua/pondok.
   - **Nomor Virtual Account Wali** untuk keperluan pengisian saldo dari rumah.
   - **5 Mutasi Transaksi Terakhir** (uang masuk top-up dan uang keluar belanja di kantin).
5. Demi keamanan privasi, layar Kios Mandiri akan **keluar otomatis dalam 45 detik** (atau tekan tombol **Selesai** setelah selesai melihat saldo).

---

## 6. Panduan Wali Santri / Orang Tua

Buka **SantriPay** dari rumah melalui browser HP/komputer, lalu login menggunakan **akun Google** yang emailnya sudah ditautkan oleh Bendahara Pondok pada profil putra/putri Anda.

### 6.1 Memantau Putra/Putri
- Jika Anda memiliki lebih dari satu anak yang mondok, pilih nama anak pada tombol pemilih di kanan atas panel profil.
- Anda dapat langsung melihat **Saldo Kartu Ananda**, grafik progres **Pemakaian Hari Ini**, daftar **Notifikasi WhatsApp Terakhir**, **Riwayat Jajan & Belanja Anak** (lengkap dengan nama kantin dan barang yang dibeli), serta **Riwayat Pengisian Saldo**.

### 6.2 Mengatur Batas Jajan Harian Anak
1. Pada panel **Atur Batas Jajan Harian Anak**, pilih nominal cepat (`Rp 15.000`, `Rp 20.000`, `Rp 25.000`, `Rp 35.000`) atau ketik nominal batas harian yang diinginkan.
2. Klik **Simpan**. Perubahan berlaku seketika saat anak bertransaksi di kantin berikutnya.

### 6.3 Top-Up Jarak Jauh via Virtual Account
1. Lihat **Nomor VA Santri** pada panel **Top-Up Virtual Account**.
2. Masukkan nominal pengisian (minimal **Rp 10.000**) atau klik tombol pilihan nominal cepat.
3. Klik **Bayar Sekarang via Virtual Account**. Saldo anak bertambah otomatis dan tercatat di riwayat pengisian saldo.

---

## 7. Keamanan Kartu, PIN, & Pemecahan Masalah

### Aturan Keamanan Utama
- **Token QR Terenkripsi**: QR Code di kartu hanya berisi string acak (`SNT-...`), bukan NIS polos atau nominal saldo, sehingga tidak dapat dipalsukan.
- **Proteksi Salah PIN 3x**: Jika PIN salah dimasukkan 3 kali berturut-turut di kasir, kartu otomatis **terkunci selama 5 menit** dan sistem mengirim peringatan ke Admin serta WhatsApp Wali Santri.
- **Satu Kartu Aktif**: Apabila kartu diganti karena hilang, kartu lama otomatis tidak berlaku selamanya.

### Pemecahan Masalah Umum
| Kendala | Penyebab Umum | Solusi |
| :--- | :--- | :--- |
| **Muncul peringatan "PIN Terkunci"** | Salah memasukkan PIN sebanyak 3 kali berturut-turut. | Tunggu 5 menit hingga kunci otomatis terbuka, atau minta Admin Bendahara menekan tombol **Buka PIN** / **Reset PIN**. |
| **Transaksi ditolak walau saldo masih banyak** | Total belanja melebihi **Sisa Limit Harian** yang aktif hari ini. | Sesuaikan belanja dengan sisa limit harian, atau hubungi Wali/Bendahara untuk menaikkan batas jajan harian. |
| **Kartu tidak terbaca / ditolak saat scan** | Kartu tersebut adalah kartu lama yang sudah diblokir/diganti. | Gunakan kartu fisik terbaru yang diterbitkan Bendahara Pondok. |
| **Kamera scanner tidak terbuka** | Izin kamera pada browser belum diberikan atau perangkat tidak memiliki kamera. | Izinkan akses kamera di browser, gunakan **2D Barcode Scanner USB**, atau tempel token QR secara manual. |
| **Portal Wali kosong ("Belum Ada Santri Terhubung")** | Email Google yang digunakan login belum didaftarkan di profil santri. | Hubungi Bendahara Pondok agar menautkan email Google Anda ke kolom `waliEmail` pada profil putra/putri Anda. |

---

## 8. Kontak Layanan Keuangan Pondok

Apabila membutuhkan bantuan terkait pemblokiran kartu darurat, koreksi transaksi, atau penautan akun Wali Santri, silakan hubungi Bagian Keuangan YAYASAN PONDOK PESANTREN AL-HIDAYAH:

- **Penanggung Jawab**: Bagian Keuangan & Bendahara Pondok
- **Telepon / WhatsApp**: `08137736907`
- **Email Resmi**: `alhidayah.tjt@gmail.com`
- **Jam Layanan Loket**: Senin–Sabtu, pukul `07.30–16.00 WIB`
- **Alamat**: Jl. Madrasah SK 21 Dusun Tri Mulya RT13/RW00, Kec. Rantau Rasau

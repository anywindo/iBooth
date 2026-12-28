# Kebijakan Cookie

**Terakhir Diperbarui:** 28 Desember 2026

Kebijakan Cookie ini menjelaskan cara **iBooth** memakai cookie dan teknologi serupa, termasuk local storage dan session storage, di situs, aplikasi web, dan aplikasi desktop.

Dokumen terkait: [Kebijakan Privasi](/id/privacy), [Syarat dan Ketentuan](/id/terms), [Kebijakan Keamanan](/id/security), dan [Lisensi](/id/license).

## 1. Apa itu cookie dan local storage

Cookie adalah file teks kecil yang disimpan browser. Local storage dan session storage menyimpan data di perangkat Anda dan tidak dikirim pada setiap permintaan. iBooth terutama memakai local storage agar aplikasi tetap berjalan dan mengingat pilihan Anda.

## 2. Yang kami pakai

### Wajib

Ini diperlukan untuk fitur inti:

*   Token sesi masuk untuk akun Anda (`ibooth-auth-cookie`, disimpan di local storage pada web)
*   Keamanan dan perlindungan bot, termasuk Cloudflare Turnstile saat masuk dan daftar
*   Catatan yang diperlukan untuk menyelesaikan callback autentikasi

Di aplikasi desktop, token masuk disimpan di brankas lokal terenkripsi jika penyimpanan aman sistem operasi tersedia. Token itu tidak disimpan sebagai cookie situs biasa.

### Preferensi

Ini mengingat pilihan Anda:

*   Bahasa (`ibooth-language`)
*   Tema (`photobooth-desktop-theme`)
*   Jawaban persetujuan cookie (`ibooth-cookie-consent`)
*   Progres panduan (`ibooth-tutorial-v1`)
*   Nama tampilan terakhir Anda, dipakai sebagai label kreator cadangan (`lastKnownName`)

### Data lokal aplikasi

*   Template yang sedang Anda pakai atau edit (`photobooth-desktop-template`)
*   Detail dasar sesi booth Anda saat ini, seperti ID sesi dan nama template (`photobooth-desktop-session`)

Foto sesi itu sendiri disimpan di memori dan tidak disimpan di local storage.

### Data aplikasi desktop

Aplikasi desktop juga menyimpan:

*   Setelan printer, kamera, dan ekspor (`photobooth-printer-settings`, `photobooth-camera-settings`, `photobooth-export-settings`)
*   PIN setelan yang di-hash beserta panjangnya (`ibooth-settings-pin-hash`, `ibooth-settings-pin-length`)
*   Versi pembaruan yang Anda abaikan (`ibooth-dismissed-update-version`)
*   Template lokal, gambar frame yang diimpor, dan penghitung cetak di folder data aplikasi

### Analitik

Situs memakai Vercel Analytics untuk memahami pemakaian secara agregat dan ramah privasi. Analitik dimuat di situs setelah Anda menerima cookie di dialog persetujuan. Jika Anda menolak, analitik tetap nonaktif di browser itu.

Peristiwa pemakaian template yang dijelaskan di [Kebijakan Privasi](/id/privacy) dicatat secara terpisah saat Anda memakai template cloud.

Aplikasi desktop tidak pernah meminta persetujuan cookie. Mengunduh dan memasang iBooth Desktop sudah menjadi persetujuan itu.

## 3. Layanan pihak ketiga

Sebagian penyimpanan diatur oleh layanan yang membantu menjalankan iBooth:

*   **Supabase** untuk autentikasi dan template cloud
*   **Cloudflare** untuk perlindungan bot dan penyimpanan sementara berbagi foto
*   **Cloudinary** saat gambar template dimuat
*   **Vercel** untuk hosting dan analitik
*   **Google** jika Anda masuk dengan Google
*   **GitHub** untuk avatar kontributor, unduhan desktop, dan pemeriksaan pembaruan

Penyedia ini mengelola data sesuai kebijakan masing-masing.

## 4. Perbedaan web dan desktop

*   **Situs dan aplikasi web:** Dialog cookie ditampilkan sampai Anda menerima atau menolak. Data sesi disimpan di local storage browser. Analitik dimuat hanya setelah Anda menerima.
*   **Aplikasi desktop:** Dialog cookie tidak ditampilkan. Mengunduh aplikasi sudah menjadi persetujuan. Data sesi disimpan di data aplikasi lokal dan brankas autentikasi terenkripsi. Analitik tidak diperlukan untuk pemakaian booth offline.

## 5. Mengelola pilihan Anda

Di situs Anda dapat menerima atau menolak cookie di dialog. Untuk mengubah jawaban nanti, hapus data situs iBooth di browser dan dialog akan muncul kembali.

Menghapus penyimpanan akan membuat Anda keluar dan menghapus preferensi yang diingat serta draf template di browser itu. Menolak cookie menjaga analitik situs tetap nonaktif dan menyimpan pilihan itu di browser ini. Penyimpanan wajib, preferensi, dan data lokal aplikasi tetap berjalan.

Di aplikasi desktop Anda dapat keluar, menghapus template lokal, mengatur ulang penghitung cetak, atau menghapus folder data aplikasi. Menghapus brankas terenkripsi membuat Anda keluar dari akun cloud di komputer itu.

## 6. Perubahan

Kami dapat memperbarui Kebijakan Cookie ini dari waktu ke waktu. Versi baru akan diposting di halaman ini dengan tanggal "Terakhir Diperbarui" yang diperbarui.

## 7. Kontak

Pertanyaan tentang cookie: [support@arwndoprtma.space](mailto:support@arwndoprtma.space)

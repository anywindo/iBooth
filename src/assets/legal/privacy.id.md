# Kebijakan Privasi

**Terakhir Diperbarui:** 28 Desember 2026

Kebijakan Privasi ini menjelaskan cara **iBooth** ("kami") mengelola informasi saat Anda memakai situs iBooth, aplikasi web iBooth, dan aplikasi desktop iBooth untuk macOS, Windows, dan Linux.

Dokumen terkait: [Syarat dan Ketentuan](/id/terms), [Kebijakan Cookie](/id/cookies), [Kebijakan Keamanan](/id/security), dan [Lisensi](/id/license).

## 1. Siapa kami

iBooth adalah aplikasi photobooth gratis dan sumber terbuka. Layanan ini dioperasikan oleh pengelola iBooth di [arwndoprtma.space](https://arwndoprtma.space). Pertanyaan dan permintaan privasi dapat dikirim ke [support@arwndoprtma.space](mailto:support@arwndoprtma.space).

## 2. Cakupan

Kebijakan ini mencakup:

*   Situs publik di `ibooth.arwndoprtma.space`, termasuk pusat template, direktori kreator, dan blog
*   Photobooth di browser, katalog template, editor, dan halaman akun
*   Aplikasi desktop yang terpasang
*   Halaman unduhan sementara untuk berbagi foto

iBooth Kiosk adalah produk layanan mandiri yang terpisah dan tidak dicakup oleh kebijakan ini. Jika suatu tempat memakai perangkat lunak kiosk, operator booth bertanggung jawab atas pemberitahuan kepada tamu di perangkat tersebut.

## 3. Informasi yang kami kumpulkan

### Informasi akun

Jika Anda membuat akun atau masuk dengan email atau Google, kami memproses:

*   Alamat email
*   Nama tampilan
*   Pengenal autentikasi dan token sesi
*   Data profil yang Anda simpan

Masuk dengan Google ditangani oleh Google dan Supabase. Kami menerima data akun yang diperlukan untuk membuat atau memulihkan sesi iBooth Anda, seperti alamat email dan nama. Jika nama tampilan belum diatur, iBooth memakai nama dari akun Google Anda atau bagian alamat email sebelum tanda `@`. Anda dapat mengubah nama tampilan, alamat email, dan kata sandi dari profil Anda.

Kami dapat mengirim email untuk mengonfirmasi akun, mengatur ulang kata sandi, atau mengonfirmasi perubahan alamat email.

### Akses kamera

Booth meminta izin untuk memakai kamera Anda. iBooth hanya memakai video dan tidak merekam audio. Selama kamera menyala, booth menyimpan beberapa detik bingkai terakhir di memori agar dapat membuat klip live singkat. Akses kamera berhenti saat Anda meninggalkan booth.

### Foto dan media sesi

Saat Anda memakai booth, iBooth dapat memproses:

*   Hasil tangkapan kamera
*   Foto yang Anda unggah ke slot booth
*   Strip foto jadi, foto satuan, GIF, dan video live singkat
*   Frame template, logo, dan gambar editor yang Anda unggah

Di web maupun desktop, pengambilan gambar, filter, penyusunan, dan deteksi otomatis slot frame dilakukan di perangkat Anda. Foto sesi disimpan di memori dan tidak diunggah kecuali Anda membuat tautan berbagi di aplikasi desktop. Pencetakan dan ekspor hanya menyimpan atau mengirim foto ke tempat yang Anda pilih di perangkat Anda sendiri.

### Template dan aktivitas komunitas

Jika Anda menyimpan template ke cloud, kami menyimpan nama, deskripsi, tag, tema, gaya warna, gambar frame, susunan slot, dan metadata terkait. Template cloud bersifat publik. Nama tampilan Anda ditampilkan bersamanya di katalog, halaman template, direktori kreator, dan bagian kontributor di halaman Info. Halaman publik ini dapat diindeks oleh mesin pencari.

Pengguna yang masuk dapat menyukai atau memberi rating pada template. Suka dan rating terhubung dengan akun Anda, dan jumlah totalnya ditampilkan secara publik.

### Penggunaan dan telemetri

Saat template cloud dibuka di booth, iBooth mencatat pemakaian itu beserta waktunya. iBooth juga dapat mencatat peristiwa render, ekspor, dan cetak dengan metadata dasar seperti waktu render, jumlah slot foto, format ekspor, resolusi, mode warna, dan jumlah salinan. Jika Anda masuk, peristiwa ini terhubung dengan ID akun Anda.

Ini membantu kreator melihat pemakaian template mereka. Telemetri tidak mencakup foto yang diambil selama sesi.

### Informasi teknis

Penyedia hosting dan keamanan dapat memproses alamat IP, jenis browser atau aplikasi, informasi perangkat, dan data galat yang diperlukan untuk menjalankan layanan, mencegah penyalahgunaan, dan menjaga keamanan akun. Permintaan unggahan tautan berbagi dibatasi berdasarkan alamat IP.

## 4. Cara kami menggunakan informasi

Kami memakai informasi untuk:

*   Menjalankan aplikasi web dan desktop
*   Menangkap, meninjau, mencetak, mengekspor, dan membagikan foto sesuai permintaan Anda
*   Menjaga status masuk Anda
*   Menyimpan template dan data akun yang Anda pilih untuk disimpan di cloud
*   Menjalankan katalog template, direktori kreator, suka, rating, dan statistik kreator
*   Melindungi formulir dan unggahan dari penyalahgunaan
*   Memahami lalu lintas situs jika analitik diizinkan
*   Menanggapi permintaan dukungan, hukum, dan keamanan

## 5. Penyimpanan lokal di web dan desktop

**Aplikasi web** menyimpan preferensi, template yang sedang Anda kerjakan, dan detail dasar sesi Anda saat ini di browser.

**Aplikasi desktop** menyimpan template lokal, gambar frame yang diimpor, setelan, dan penghitung cetak di folder data lokal aplikasi pada komputer Anda. Penghitung cetak hanya mencatat jumlah lembar yang dicetak dan dapat diatur ulang di Setelan. Pencetakan dan pengodean video dapat membuat file sementara di komputer Anda. Pengambilan kamera, pencetakan, dan ekspor lokal dapat berjalan offline. Katalog cloud, akun, dan berbagi QR memerlukan koneksi internet.

Token masuk desktop disimpan di brankas lokal terenkripsi jika penyimpanan aman sistem operasi tersedia. Keluar dari aplikasi desktop menghapus sesi lokal di komputer tersebut.

PIN setelan, jika Anda mengaturnya, disimpan di perangkat itu dalam bentuk hash.

## 6. Tautan berbagi foto

Di aplikasi desktop, Anda dapat memilih untuk membagikan sesi melalui kode QR. iBooth kemudian mengunggah strip foto, foto satuan, video live, dan GIF dari sesi itu ke Cloudflare R2, bersama nama template dan waktu pembuatan tautan, lalu membuat halaman unduhan.

Tautan berbagi dimaksudkan kedaluwarsa setelah **24 jam**. Siapa pun yang memiliki tautan dapat melihat atau mengunduh sesi itu selama masih tersedia. Bagikan hanya kepada orang yang memang Anda tuju. Salinan yang diunduh seseorang tetap berada di perangkatnya setelah tautan kedaluwarsa.

## 7. Penyedia layanan

Kami memakai penyedia tepercaya untuk menjalankan iBooth:

*   **Supabase** untuk akun, catatan basis data, dan fungsi serverless
*   **Cloudflare** untuk perlindungan bot dan penyimpanan sementara berbagi foto
*   **Cloudinary** untuk gambar frame template yang di-host
*   **Vercel** untuk hosting situs dan analitik agregat
*   **Google** jika Anda memilih masuk dengan Google
*   **GitHub** untuk unduhan desktop, pemeriksaan pembaruan, dan daftar kontributor publik di halaman Info

Penyedia ini memproses data sesuai ketentuan dan kebijakan privasi masing-masing, dan hanya sebatas yang diperlukan untuk layanan mereka kepada kami.

## 8. Kapan kami membagikan informasi

Kami tidak menjual informasi pribadi atau foto sesi Anda. Kami membagikan informasi hanya:

*   Kepada penyedia yang tercantum di atas
*   Secara publik, saat Anda menyimpan template ke cloud dengan nama tampilan Anda
*   Saat Anda membagikan tautan foto
*   Jika diwajibkan oleh hukum, atau untuk melindungi pengguna, layanan, atau hak kami

## 9. Masa penyimpanan

*   Foto sesi di memori dihapus saat Anda meninggalkan sesi atau menutup aplikasi
*   Data akun disimpan sampai Anda meminta penghapusan atau akun dihapus
*   Template cloud disimpan sampai Anda atau kami menghapusnya
*   Suka, rating, dan catatan pemakaian template disimpan selama template atau akun terkait masih ada
*   File desktop lokal tetap di komputer Anda sampai Anda menghapusnya atau menghapus data aplikasi
*   File sesi yang dibagikan dimaksudkan kedaluwarsa setelah 24 jam
*   Log server dan catatan pencegahan penyalahgunaan disimpan hanya selama diperlukan untuk keamanan dan operasional

## 10. Keamanan

Kami menerapkan langkah teknis yang wajar, termasuk HTTPS, penyimpanan sesi desktop terenkripsi, keluar hanya di perangkat lokal, dan batas unggahan untuk sesi yang dibagikan. Tidak ada metode transmisi atau penyimpanan yang sepenuhnya aman. Lihat [Kebijakan Keamanan](/id/security) untuk cara melaporkan kerentanan.

## 11. Cookie dan teknologi serupa

Situs memakai cookie, local storage, dan teknologi serupa untuk masuk, preferensi, persetujuan, dan analitik. Aplikasi desktop tidak meminta persetujuan cookie, karena mengunduh aplikasi sudah menjadi persetujuan itu. Rinciannya ada di [Kebijakan Cookie](/id/cookies).

## 12. Anak-anak

iBooth adalah alat photobooth umum. Jika seorang anak memakai booth, orang tua, wali, atau operator acara bertanggung jawab atas persetujuan dan keputusan apakah foto dicetak atau dibagikan.

## 13. Operator acara

Jika Anda menjalankan iBooth untuk orang lain, Anda bertanggung jawab memberi tahu tamu bagaimana foto disimpan, dicetak, dan dibagikan, serta membersihkan perangkat bersama di antara sesi.

## 14. Hak Anda

Tergantung tempat tinggal Anda, termasuk berdasarkan Undang-Undang Pelindungan Data Pribadi Indonesia (UU No. 27 Tahun 2022), Anda dapat memiliki hak untuk mengakses, memperbaiki, menghapus, atau membatasi data pribadi tertentu, serta menarik persetujuan jika pemrosesan didasarkan pada persetujuan.

Anda dapat memperbarui data profil dan menghapus template milik Anda di aplikasi. Untuk permintaan lain, termasuk penghapusan akun, kirim email ke [support@arwndoprtma.space](mailto:support@arwndoprtma.space). Kami mungkin perlu memastikan permintaan berasal dari pemilik akun. File lokal di komputer Anda juga dapat dihapus dari aplikasi atau dari folder data aplikasi.

## 15. Pemrosesan internasional

Penyedia kami dapat memproses data di Indonesia dan negara lain tempat mereka beroperasi. Kami memakai layanan ini untuk menyediakan iBooth dan meminta mereka melindungi data yang diproses untuk kami.

## 16. Perubahan

Kami dapat memperbarui Kebijakan Privasi ini dari waktu ke waktu. Versi baru akan diposting di halaman ini dengan tanggal "Terakhir Diperbarui" yang diperbarui.

## 17. Kontak

Pertanyaan privasi: [support@arwndoprtma.space](mailto:support@arwndoprtma.space)

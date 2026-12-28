# Kebijakan Keamanan

**Terakhir Diperbarui:** 28 Desember 2026

Kebijakan Keamanan ini menjelaskan cara **iBooth** melindungi situs, aplikasi web, dan aplikasi desktop, serta cara melaporkan kerentanan.

Dokumen terkait: [Kebijakan Privasi](/id/privacy), [Syarat dan Ketentuan](/id/terms), [Kebijakan Cookie](/id/cookies), dan [Lisensi](/id/license).

## 1. Versi yang didukung

Pembaruan keamanan diberikan untuk rilis iBooth terbaru.

*   Situs dan aplikasi web yang di-host: didukung
*   Rilis desktop `0.1.x` terbaru: didukung
*   Rilis lama: tidak didukung

## 2. Cara kami melindungi layanan

iBooth menerapkan langkah yang wajar untuk photobooth gratis dan sumber terbuka, termasuk:

*   HTTPS untuk situs dan API ter-host
*   Kebijakan keamanan konten yang membatasi layanan yang dapat dihubungi aplikasi
*   Aturan akses basis data agar hanya pemilik yang dapat mengubah atau menghapus template cloud
*   Autentikasi akun melalui Supabase, dengan opsi masuk Google
*   Perlindungan bot saat masuk dan daftar
*   Penyimpanan lokal terenkripsi untuk token masuk desktop jika penyimpanan aman sistem operasi tersedia
*   Keluar hanya di perangkat lokal, sehingga keluar di satu komputer tidak mengakhiri sesi di perangkat lain
*   Jendela aplikasi desktop yang di-sandbox dengan akses terbatas ke komputer Anda
*   Callback lokal sekali pakai dan berbatas waktu untuk masuk Google di desktop
*   Batas unggahan berbagi foto, termasuk jenis file, ukuran, dan laju permintaan
*   Tautan unggahan berumur pendek untuk berbagi foto
*   ID sesi berbagi yang diterbitkan server agar unggahan tidak menimpa sesi orang lain
*   Hash PIN setelan di aplikasi desktop, disimpan di perangkat itu, untuk mencegah tamu membuka setelan selama acara

Tidak ada layanan daring yang sepenuhnya aman. Gunakan kata sandi yang unik, perbarui sistem operasi, dan keluar dari iBooth di komputer bersama.

## 3. Tanggung jawab Anda

*   Jaga kerahasiaan kredensial akun
*   Unduh aplikasi desktop hanya dari halaman unduhan resmi atau GitHub Releases
*   Pasang rilis desktop terbaru saat pembaruan tersedia
*   Lindungi file foto lokal di komputer bersama atau acara
*   Bagikan tautan unduhan hanya kepada penerima yang dituju
*   Tinjau izin kamera dan printer yang diminta aplikasi web atau desktop
*   Laporkan dugaan penyalahgunaan akun ke [support@arwndoprtma.space](mailto:support@arwndoprtma.space)

## 4. Melaporkan kerentanan

Jangan membuka isu GitHub publik untuk masalah keamanan.

Laporkan secara privat:

1. Email ke [support@arwndoprtma.space](mailto:support@arwndoprtma.space)
2. Atau gunakan pelaporan kerentanan privat GitHub di [github.com/anywindo/iBooth](https://github.com/anywindo/iBooth/security)

Sertakan deskripsi yang jelas, langkah reproduksi, versi web atau desktop yang terdampak, dan potensi dampak. Jangan sertakan foto atau data akun orang lain dalam laporan.

Kami akan mengonfirmasi laporan secepat mungkin dan mengerjakan perbaikan untuk versi yang didukung.

## 5. Safe harbor

Jika Anda meneliti iBooth dengan itikad baik, menghindari pelanggaran privasi, gangguan layanan, dan perusakan data, serta memberi kami waktu yang wajar untuk memperbaiki masalah sebelum pengungkapan publik, kami tidak akan menempuh tindakan terhadap penelitian tersebut.

## 6. Di luar cakupan

Jangan laporkan kepada kami masalah yang hanya memengaruhi layanan pihak ketiga seperti Supabase, Cloudflare, Cloudinary, Vercel, Google, atau GitHub. Laporkan masalah itu kepada penyedianya. Pemindaian otomatis yang mengganggu layanan dan rekayasa sosial terhadap pengguna atau pengelola tidak diizinkan.

## 7. Kontak

Laporan keamanan: [support@arwndoprtma.space](mailto:support@arwndoprtma.space)

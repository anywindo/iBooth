export const BLOG_POSTS = [
  {
    slug: 'ukuran-template-photobooth',
    lang: 'id',
    title: 'Ukuran Template Photobooth – iBooth',
    heading: 'Ukuran Template Photobooth 2x6 & 4R Lengkap (Pixel, CM, 300 DPI)',
    description: 'Panduan lengkap ukuran template photobooth 2x6 dan 4R dalam pixel, cm, dan inci pada 300 DPI agar hasil cetak tajam dan presisi.',
    keywords: 'ukuran template photobooth, ukuran photostrip 2x6 pixel, ukuran frame photobooth 4R, 300 dpi photobooth',
    publishedAt: '2026-12-20',
    updatedAt: '2026-12-24',
    readingMinutes: 5,
    tldr: 'Ukuran standar template photobooth pada 300 DPI adalah 600 x 1800 px untuk strip 2x6 inci (atau 602 x 1795 px untuk 51 x 152 mm) dan 1200 x 1800 px untuk 4R portrait (4x6 inci). Gunakan format PNG transparan dengan area foto bersih agar siap dicetak.',
    sections: [
      {
        heading: 'Daftar Ukuran Resmi Template Photobooth di iBooth (300 DPI)',
        paragraphs: [
          'Resolusi 300 DPI (dots per inch) adalah standar cetak foto agar teks, garis tipis, dan bingkai tidak pecah saat dicetak di printer thermal maupun inkjet.',
          'Berikut lima preset kanvas yang langsung didukung oleh Editor Template iBooth:'
        ],
        table: {
          headers: ['Preset', 'Ukuran Fisik', 'Ukuran Pixel (300 DPI)'],
          rows: [
            ['Photo Strip 51 x 152 mm', '51 x 152 mm', '602 x 1795 px'],
            ['Photo Strip 2 x 6 in', '2 x 6 inci', '600 x 1800 px'],
            ['Print 4R Portrait', '4 x 6 inci (101,6 x 152,4 mm)', '1200 x 1800 px'],
            ['Print 4R Landscape', '6 x 4 inci (152,4 x 101,6 mm)', '1800 x 1200 px'],
            ['Square 4 x 4 in', '4 x 4 inci (101,6 x 101,6 mm)', '1200 x 1200 px']
          ]
        }
      },
      {
        heading: 'Tips Desain Frame agar Tidak Terpotong Saat Cetak',
        paragraphs: [
          'Printer foto dan thermal biasanya memiliki margin pemotongan (bleed) sekitar 2 mm di setiap sisi. Hindari menaruh teks penting atau logo terlalu mepet ke tepi kanvas.',
          'Di iBooth, Anda dapat mengaktifkan opsi bleed di pengaturan ekspor dan memanfaatkan penggaris kanvas (canvas rulers) untuk memastikan posisi slot foto simetris.'
        ],
        bullets: [
          'Ekspor desain bingkai dalam format PNG 24-bit dengan latar belakang transparan pada area slot foto.',
          'Sisakan jarak aman minimal 24–30 px dari tepi luar kanvas untuk elemen teks.',
          'Gunakan fitur deteksi slot otomatis atau atur slot secara manual di Editor iBooth.'
        ]
      }
    ],
    faqs: [
      { q: 'Apakah ukuran 600 x 1800 px sama dengan 2x6 inci?', a: 'Ya. 2 inci x 300 DPI = 600 px, dan 6 inci x 300 DPI = 1800 px.' },
      { q: 'Format file apa yang paling bagus untuk template photobooth?', a: 'PNG transparan karena menjaga tepi grafis tetap tajam tanpa kompresi buram.' }
    ],
    relatedLinks: [
      { label: 'Buka Template Strip 2x6', path: '/id/template/strip-2x6' },
      { label: 'Buka Template Grid 4R', path: '/id/template/grid-4r' },
      { label: 'Coba Editor Template', path: '/features/template-editor' }
    ]
  },
  {
    slug: 'cara-membuat-photobooth-sendiri',
    lang: 'id',
    title: 'Cara Membuat Photobooth Sendiri – iBooth',
    heading: 'Cara Membuat Photobooth Sendiri di Laptop & Printer (Gratis Tanpa Watermark)',
    description: 'Langkah demi langkah membuat photobooth DIY sendiri pakai laptop Windows, Mac, atau Linux, webcam, dan printer otomatis dengan iBooth.',
    keywords: 'cara membuat photobooth sendiri, photobooth diy laptop, software photobooth gratis tanpa watermark',
    publishedAt: '2026-12-21',
    updatedAt: '2026-12-24',
    readingMinutes: 6,
    tldr: 'Anda bisa membuat photobooth sendiri hanya dengan laptop (Windows, macOS, atau Linux), webcam eksternal/bawaan, pencahayaan ring light, dan iBooth. Gunakan versi web untuk berbagi QR/GIF secara online atau install iBooth Desktop untuk cetak printer otomatis.',
    sections: [
      {
        heading: '1. Siapkan Perangkat Keras Minimal',
        paragraphs: [
          'Anda tidak harus langsung membeli perangkat mahal untuk memulai photobooth acara ulang tahun, wisuda, atau pernikahan kecil.'
        ],
        bullets: [
          'Laptop atau Mini PC (Windows 10/11, macOS 12+, atau Linux x64/ARM64).',
          'Webcam HD/4K (atau kamera mirrorless/DSLR dengan USB capture card).',
          'Pencahayaan lembut (ring light atau softbox LED) agar warna kulit merata.',
          'Opsional: printer foto/thermal untuk cetak langsung dari iBooth Desktop.'
        ]
      },
      {
        heading: '2. Pilih atau Buat Template Acara Anda',
        paragraphs: [
          'Buka katalog template iBooth untuk memilih frame siap pakai (2x6 strip atau 4R), atau masuk ke Editor Template untuk mengunggah bingkai PNG berlogo acara Anda sendiri.'
        ]
      },
      {
        heading: '3. Uji Kamera dan Printer Sebelum Acara',
        paragraphs: [
          'Masuk ke menu Pengaturan di iBooth Desktop untuk menjalankan Test Camera dan Test Print. Pastikan ukuran kertas (2x6 pada 4x6 atau 4R) sudah sesuai sebelum tamu berdatangan.'
        ]
      }
    ],
    faqs: [
      { q: 'Apakah harus terhubung internet saat acara berlangsung?', a: 'Jika menggunakan iBooth Desktop, sesi foto dan pencetakan bisa berjalan offline. Internet hanya dibutuhkan jika ingin membuat link QR code.' }
    ],
    relatedLinks: [
      { label: 'Download iBooth Desktop', path: '/id/download' },
      { label: 'Buka Photobooth Online', path: '/booth' }
    ]
  },
  {
    slug: 'software-photobooth-terbaik',
    lang: 'id',
    title: 'Software Photobooth PC Terbaik – iBooth',
    heading: 'Software Photobooth PC Windows, Mac & Linux Terbaik (Gratis & Open-Source)',
    description: 'Perbandingan software photobooth PC untuk Windows, macOS, dan Linux: fitur cetak otomatis, editor template, GIF/MP4, dan harga.',
    keywords: 'software photobooth pc terbaik, aplikasi photobooth windows mac linux, software photobooth gratis',
    publishedAt: '2026-12-22',
    updatedAt: '2026-12-24',
    readingMinutes: 6,
    tldr: 'Memilih software photobooth PC terbaik bergantung pada kebutuhan acara dan sistem operasi. iBooth menonjol karena 100% gratis, open-source (AGPL-3.0), berjalan di Windows, macOS, serta Linux (AppImage & .deb), dan mendukung cetak otomatis tanpa watermark.',
    sections: [
      {
        heading: 'Kriteria Wajib Software Photobooth untuk Acara & Bisnis',
        paragraphs: [
          'Sebelum memilih aplikasi photobooth, pastikan perangkat lunak mendukung alur kerja acara tanpa hambatan:'
        ],
        bullets: [
          'Cetak otomatis tanpa dialog browser (native Windows/macOS & CUPS di Linux).',
          'Dukungan mode offline agar acara tetap berjalan meski Wi-Fi gedung lambat.',
          'Ekspor multi-format: strip cetak, GIF animasi, video MP4, dan QR code.',
          'Editor template 300 DPI untuk menyesuaikan desain setiap klien.'
        ]
      },
      {
        heading: 'Perbandingan Singkat Pendekatan Software Photobooth',
        paragraphs: [
          'Berikut ringkasan perbedaan antara photobooth berbasis web saja, software komersial berbayar, dan pendekatan hybrid open-source seperti iBooth:'
        ],
        table: {
          headers: ['Aspek', 'Web Photobooth Biasa', 'Software Komersial', 'iBooth (Web + Desktop)'],
          rows: [
            ['Biaya', 'Gratis / iklan', 'Berlangganan berbayar', '100% Gratis (AGPL-3.0)'],
            ['Sistem Operasi', 'Browser saja', 'Umumnya Windows/Mac', 'Web, Windows, macOS & Linux'],
            ['Cetak Otomatis', 'Dialog print browser', 'Native OS', 'Native OS & Linux CUPS'],
            ['Watermark', 'Sering ada di paket gratis', 'Hilang jika berbayar', 'Tanpa watermark']
          ]
        }
      }
    ],
    faqs: [
      { q: 'Apakah iBooth tersedia dalam format installer Linux?', a: 'Ya, tersedia AppImage dan paket .deb untuk arsitektur x64 dan ARM64.' }
    ],
    relatedLinks: [
      { label: 'Download Windows, Mac & Linux', path: '/id/download' },
      { label: 'Solusi Bisnis Photobooth', path: '/id/solusi/bisnis-photobooth' }
    ]
  },
  {
    slug: 'cara-memulai-bisnis-photobooth',
    lang: 'id',
    title: 'Cara Memulai Bisnis Photobooth – iBooth',
    heading: 'Panduan Memulai Bisnis Photobooth: Peralatan, Printer & Software',
    description: 'Panduan praktis memulai usaha photobooth untuk wedding, wisuda, dan acara kantor dengan menekan biaya software menggunakan iBooth.',
    keywords: 'cara memulai bisnis photobooth, usaha photobooth modal kecil, software usaha photobooth gratis',
    publishedAt: '2026-12-23',
    updatedAt: '2026-12-24',
    readingMinutes: 7,
    tldr: 'Untuk memulai bisnis photobooth dengan modal efisien, fokuskan anggaran pada kamera, pencahayaan, dan printer foto/thermal yang andal, sementara untuk perangkat lunak gunakan iBooth Desktop yang gratis, bebas watermark, dan mendukung Windows, macOS, serta Linux.',
    sections: [
      {
        heading: '1. Komponen Utama Paket Usaha Photobooth',
        paragraphs: [
          'Sebagian besar modal awal usaha photobooth dialokasikan ke perangkat keras yang menentukan kualitas hasil cetak tamu:'
        ],
        bullets: [
          'Komputer: Laptop Windows/Mac atau Mini PC Linux yang ringkas dipasang di booth.',
          'Kamera & Lensa: Webcam berkualitas tinggi atau kamera mirrorless/DSLR via capture card.',
          'Printer: Printer dye-sublimation untuk cetak cepat 10–15 detik atau printer photo inkjet untuk anggaran awal.',
          'Software: iBooth Desktop dengan fitur cetak otomatis, PIN kunci pengaturan, dan editor frame 300 DPI.'
        ]
      },
      {
        heading: '2. Menjaga Alur Kerja Cepat di Lokasi Acara',
        paragraphs: [
          'Kecepatan antrean menentukan kepuasan klien. Siapkan template klien H-1, simpan secara lokal, dan gunakan fitur cetak multi-salinan otomatis agar setiap tamu di dalam frame langsung mendapat hasil cetak.'
        ]
      }
    ],
    faqs: [
      { q: 'Apakah iBooth boleh digunakan untuk keperluan komersial/event?', a: 'Boleh. iBooth dirilis di bawah lisensi open-source AGPL-3.0 dan gratis dipakai untuk acara pribadi maupun komersial.' }
    ],
    relatedLinks: [
      { label: 'Solusi Bisnis Photobooth', path: '/id/solusi/bisnis-photobooth' },
      { label: 'Download iBooth Desktop', path: '/id/download' }
    ]
  },
  {
    slug: 'open-source-photo-booth-software',
    lang: 'en',
    title: 'Open-Source Photo Booth Software – iBooth',
    heading: 'Free Open-Source Photo Booth Software for Windows, macOS & Linux',
    description: 'How iBooth brings browser webcam capture, a 300 DPI template editor, and native Windows, macOS, and Linux (CUPS) printing together.',
    keywords: 'open source photo booth software, free photo booth software, linux photo booth app, electron photo booth',
    publishedAt: '2026-12-23',
    updatedAt: '2026-12-24',
    readingMinutes: 5,
    tldr: 'iBooth is a free, open-source (AGPL-3.0) photo booth platform combining an instant web booth with native Electron desktop builds for Windows, macOS, and Linux (AppImage & .deb). It supports silent OS/CUPS printing, GIF/MP4 exports, QR sharing, and a built-in 300 DPI template editor.',
    sections: [
      {
        heading: 'Why Open Source Matters for Photo Booths',
        paragraphs: [
          'Most desktop photo booth tools lock basic printing or watermark removal behind recurring subscriptions. iBooth keeps the full workflow open and inspectable on GitHub.'
        ],
        bullets: [
          'Native installers for macOS (.dmg Apple Silicon & Intel), Windows (.exe x64 & ARM64), and Linux (AppImage & .deb x64 & ARM64).',
          'Direct OS printing on Windows/macOS and CUPS integration on Linux.',
          'Built-in 300 DPI drag-and-drop Template Editor with 2x6 and 4R presets.'
        ]
      },
      {
        heading: 'Quick Setup on Desktop',
        paragraphs: [
          'Download the release package for your operating system, connect your camera and printer, and run Test Camera and Test Print inside Settings before starting your event.'
        ]
      }
    ],
    faqs: [
      { q: 'Where is the source code hosted?', a: 'iBooth is hosted openly on GitHub at github.com/anywindo/iBooth under the AGPL-3.0 license.' }
    ],
    relatedLinks: [
      { label: 'Download Desktop App', path: '/download' },
      { label: 'Desktop Printing Features', path: '/features/desktop-printing' }
    ]
  },
  {
    slug: 'photo-booth-strip-dimensions',
    lang: 'en',
    title: 'Photo Booth Strip Dimensions – iBooth',
    heading: 'Photo Booth Strip Dimensions: 2x6 & 4x6 Pixel Sizes at 300 DPI',
    description: 'Exact pixel, inch, and millimeter dimensions for 2x6 photo strips and 4x6 (4R) photo booth templates at 300 DPI.',
    keywords: 'photo booth strip dimensions, 2x6 photo strip pixels, 4x6 photo booth template size, 300 dpi',
    publishedAt: '2026-12-24',
    updatedAt: '2026-12-24',
    readingMinutes: 4,
    tldr: 'At 300 DPI, a standard 2x6 inch photo booth strip is 600 x 1800 px (or 602 x 1795 px for 51 x 152 mm), and a 4x6 inch (4R) print is 1200 x 1800 px portrait or 1800 x 1200 px landscape.',
    sections: [
      {
        heading: 'Standard 300 DPI Canvas Sizes',
        paragraphs: [
          'Designing at 300 DPI ensures sharp typography and crisp borders on dye-sub thermal and photo inkjet printers.'
        ],
        table: {
          headers: ['Format', 'Physical Size', 'Pixel Size (300 DPI)'],
          rows: [
            ['2x6 Strip (mm)', '51 x 152 mm', '602 x 1795 px'],
            ['2x6 Strip (in)', '2 x 6 in', '600 x 1800 px'],
            ['4R Portrait', '4 x 6 in', '1200 x 1800 px'],
            ['4R Landscape', '6 x 4 in', '1800 x 1200 px'],
            ['Square', '4 x 4 in', '1200 x 1200 px']
          ]
        }
      }
    ],
    faqs: [
      { q: 'Can iBooth print two 2x6 strips on one 4x6 sheet?', a: 'Yes, iBooth Desktop supports 2x6 strip pairing on 4x6 paper in printer settings.' }
    ],
    relatedLinks: [
      { label: '2x6 Strip Templates', path: '/templates/2x6-strip' },
      { label: '4R Grid Templates', path: '/templates/4r-grid' }
    ]
  }
];

export function findBlogPost(slug, lang) {
  if (!slug) return null;
  return BLOG_POSTS.find((post) => post.slug === slug && (!lang || post.lang === lang)) || null;
}

export const SEO_LANDING_PAGES = {
  '/features/online-photobooth': {
    lang: 'en',
    title: 'Online Photobooth – iBooth',
    heading: 'Free Online Webcam Photo Booth',
    subtitle: 'Take photo strips, animated GIFs, and MP4 videos right in your browser with zero watermarks.',
    tldr: 'iBooth Online Photo Booth runs directly in any modern browser using your laptop or phone webcam. Choose a 2x6 or 4R template, apply built-in LUT filters, capture timed shots, and export watermark-free PNG strips, GIFs, MP4s, or QR share links.',
    description: 'Free online webcam photo booth with custom templates, LUT color filters, GIF & MP4 export, and instant QR sharing. No watermark.',
    keywords: 'online photo booth, free online photo booth, webcam photo booth, photo strip maker, no watermark',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Products', path: '/products' },
      { label: 'Online Photo Booth', path: '/features/online-photobooth' }
    ],
    highlights: [
      { title: 'Instant Browser Capture', desc: 'Works with built-in laptop webcams, USB cameras, and mobile cameras without installing plugins.' },
      { title: 'LUT Filters & Effects', desc: 'Apply film-style LUTs, duotone, or monochrome looks before and after capture.' },
      { title: 'Strip, GIF, MP4 & QR', desc: 'Download print-ready PNG strips, animated GIFs, MP4 recaps, or share via QR code.' },
      { title: '100% Watermark-Free', desc: 'Every export is clean and ready to share or print at full resolution.' }
    ],
    faqs: [
      { q: 'Do I need to create an account to use the online photo booth?', a: 'No. You can pick any public template and start taking photos immediately without signing up.' },
      { q: 'Are my webcam photos uploaded automatically?', a: 'Capture and strip rendering happen locally in your browser. Photos are only uploaded if you choose to generate a QR share link.' }
    ],
    ctas: [
      { label: 'Launch Online Booth', path: '/booth', primary: true },
      { label: 'Browse Templates', path: '/templates', primary: false }
    ]
  },
  '/features/template-editor': {
    lang: 'en',
    title: 'Template Editor – iBooth',
    heading: 'Visual Drag-and-Drop Template Editor',
    subtitle: 'Design 300 DPI 2x6 strips, 4R grids, and custom photo booth frames in minutes.',
    tldr: 'The iBooth Template Editor lets you build custom 300 DPI photo booth frames with layered PNG overlays, background colors, and auto-detected or manual photo slots. Publish templates to the cloud catalog or use them offline.',
    description: 'Create custom 2x6 and 4R photo booth templates at 300 DPI with iBooth’s visual drag-and-drop frame editor.',
    keywords: 'photo booth template editor, custom photo strip maker, 2x6 template builder, 4R frame editor',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Products', path: '/products' },
      { label: 'Template Editor', path: '/features/template-editor' }
    ],
    highlights: [
      { title: 'Exact 300 DPI Presets', desc: 'Start with 51x152 mm (602x1795 px), 2x6 in (600x1800 px), 4x6 in (1200x1800 / 1800x1200 px), or 4x4 square.' },
      { title: 'Smart Slot Detection', desc: 'Upload a transparent PNG frame and automatically detect transparent photo cutouts.' },
      { title: 'Layer & Bleed Controls', desc: 'Arrange foreground overlays, backgrounds, and print bleed margins with live rulers.' },
      { title: 'Cloud & Local Sync', desc: 'Save templates to your account for web sharing or keep them locally in iBooth Desktop.' }
    ],
    specsTable: {
      headers: ['Preset', 'Physical Size', '300 DPI Pixels'],
      rows: [
        ['Photo Strip 51 x 152 mm', '51 x 152 mm', '602 x 1795 px'],
        ['Photo Strip 2 x 6 in', '2 x 6 in', '600 x 1800 px'],
        ['Print 4 x 6 in Portrait (4R)', '4 x 6 in', '1200 x 1800 px'],
        ['Print 6 x 4 in Landscape (4R)', '6 x 4 in', '1800 x 1200 px'],
        ['Square 4 x 4 in', '4 x 4 in', '1200 x 1200 px']
      ]
    },
    faqs: [
      { q: 'What file format should I upload for custom frames?', a: 'Use transparent PNG files at 300 DPI matching your chosen preset dimensions.' },
      { q: 'Can I edit templates offline?', a: 'Yes, iBooth Desktop includes the full template editor without requiring internet access.' }
    ],
    ctas: [
      { label: 'Open Template Catalog', path: '/templates', primary: true },
      { label: 'Download Desktop App', path: '/download', primary: false }
    ]
  },
  '/features/desktop-printing': {
    lang: 'en',
    title: 'Desktop Printing – iBooth',
    heading: 'Native Desktop Printing for Windows, macOS & Linux',
    subtitle: 'Zero-latency OS & CUPS printer integration for real events and offline venues.',
    tldr: 'iBooth Desktop (Electron) connects directly to photo, thermal, and inkjet printers on Windows, macOS, and Linux (CUPS). Configure automatic multi-copy printing, 2x6 strip pairing on 4x6 paper, CMYK gamut preview, and run offline.',
    description: 'Native photobooth printing software for Windows, macOS, and Linux (CUPS) with silent multi-copy printing and offline event mode.',
    keywords: 'photo booth printing software, windows mac linux photo booth, cups photo booth printing, offline photo booth app',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Products', path: '/products' },
      { label: 'Desktop Printing', path: '/features/desktop-printing' }
    ],
    highlights: [
      { title: 'Windows, macOS & Linux', desc: 'Native installers for macOS (.dmg), Windows (.exe), and Linux (AppImage & .deb for x64/ARM64).' },
      { title: 'Direct OS & CUPS Spooling', desc: 'Print silently without browser print dialogs via native OS drivers and Linux CUPS.' },
      { title: '2x6 on 4x6 Paper & Copies', desc: 'Automatically tile 2x6 strips on 4R media and configure multi-copy guest prints.' },
      { title: 'Built-in Hardware Tests', desc: 'Verify camera feed and run Test Print directly inside Settings before guests arrive.' }
    ],
    faqs: [
      { q: 'Which printers work with iBooth Desktop?', a: 'Any photo, dye-sub thermal, or inkjet printer installed on Windows, macOS, or Linux (CUPS) works out of the box.' },
      { q: 'Is iBooth Desktop free for commercial events?', a: 'Yes, iBooth is free and open-source under AGPL-3.0 with no per-event fees.' }
    ],
    ctas: [
      { label: 'Download iBooth Desktop', path: '/download', primary: true },
      { label: 'Read Open-Source Guide', path: '/blog/open-source-photo-booth-software', primary: false }
    ]
  },
  '/solutions/wedding': {
    lang: 'en',
    title: 'Wedding Photo Booth – iBooth',
    heading: 'Free DIY & Vendor Wedding Photo Booth',
    subtitle: 'Set up an elegant wedding photo booth with a laptop, webcam or DSLR feed, and optional printer.',
    tldr: 'Run a complete wedding photo booth for free using iBooth. Pick or design custom wedding frames, let guests take 2x6 strips or 4R prints, export animated GIFs, and share instant QR download links.',
    description: 'Build a free wedding photo booth with custom wedding strip templates, instant QR sharing, and native desktop printing.',
    keywords: 'wedding photo booth software, diy wedding photo booth, wedding photo strip template, free wedding photo booth',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Wedding Solution', path: '/solutions/wedding' }
    ],
    highlights: [
      { title: 'Custom Wedding Monograms', desc: 'Add couple names, wedding dates, and floral overlays in the 300 DPI Template Editor.' },
      { title: 'Guest QR Downloads', desc: 'Guests scan a QR code right after their session to save strips, GIFs, and MP4s.' },
      { title: 'Print Keepsake Strips', desc: 'Use iBooth Desktop on Windows, macOS, or Linux to print physical copies automatically.' },
      { title: 'Offline Venue Ready', desc: 'Preload templates locally so spotty venue Wi-Fi never interrupts the reception.' }
    ],
    faqs: [
      { q: 'What hardware do I need for a DIY wedding photo booth?', a: 'A Windows, macOS, or Linux laptop, a webcam (or USB capture card for a DSLR), good lighting, and an optional photo printer.' }
    ],
    ctas: [
      { label: 'Browse Wedding Templates', path: '/templates/wedding', primary: true },
      { label: 'Download Desktop App', path: '/download', primary: false }
    ]
  },
  '/solutions/photobooth-business': {
    lang: 'en',
    title: 'Photobooth Business – iBooth',
    heading: 'Open-Source Software for Photobooth Businesses',
    subtitle: 'Eliminate monthly software subscriptions with native printing on Windows, macOS & Linux.',
    tldr: 'iBooth gives event operators and photobooth businesses a free, open-source alternative to paid subscriptions. Run offline on Windows, macOS, or Linux, print silently to thermal/photo printers, export GIF/MP4, and deliver QR shares.',
    description: 'Free open-source photobooth business software for Windows, macOS, and Linux with native printing, offline mode, and custom templates.',
    keywords: 'photobooth business software, free photobooth software, dslrbooth free alternative, open source photobooth',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Photobooth Business', path: '/solutions/photobooth-business' }
    ],
    highlights: [
      { title: 'Zero Subscription Fees', desc: 'Keep 100% of your event margin—no per-event credits or watermarks.' },
      { title: 'Cross-Platform Reliability', desc: 'Deploy on Windows, macOS, or lightweight Linux mini-PCs with CUPS printing.' },
      { title: 'PIN-Protected Settings', desc: 'Lock hardware and print settings behind a PIN during live public events.' },
      { title: 'Client Branded Frames', desc: 'Build bespoke 300 DPI 2x6 and 4R client overlays in minutes.' }
    ],
    faqs: [
      { q: 'Can I lock settings so event guests cannot exit or change printers?', a: 'Yes, iBooth includes PIN lock protection for settings.' }
    ],
    ctas: [
      { label: 'Download Desktop App', path: '/download', primary: true },
      { label: 'View Strip Dimensions', path: '/blog/photo-booth-strip-dimensions', primary: false }
    ],
    alternates: [
      { hrefLang: 'en', href: '/solutions/photobooth-business' },
      { hrefLang: 'id', href: '/id/solusi/bisnis-photobooth' },
      { hrefLang: 'x-default', href: '/solutions/photobooth-business' }
    ]
  },
  '/id/solusi/bisnis-photobooth': {
    lang: 'id',
    title: 'Bisnis Photobooth – iBooth',
    heading: 'Software Gratis untuk Bisnis & Usaha Photobooth',
    subtitle: 'Tanpa biaya langganan bulanan. Mendukung cetak printer otomatis di Windows, macOS & Linux.',
    tldr: 'iBooth menyediakan software photobooth open-source gratis untuk pemilik usaha photobooth dan event organizer. Jalankan secara offline di Windows, macOS, atau Linux (CUPS), cetak otomatis ke printer thermal/foto, serta ekspor GIF, MP4, dan QR code.',
    description: 'Software bisnis photobooth gratis tanpa watermark untuk Windows, macOS & Linux. Mendukung mode offline, cetak otomatis, dan template kustom.',
    keywords: 'software bisnis photobooth, aplikasi usaha photobooth gratis, software photobooth offline, cetak otomatis photobooth',
    breadcrumbs: [
      { label: 'Beranda', path: '/id' },
      { label: 'Bisnis Photobooth', path: '/id/solusi/bisnis-photobooth' }
    ],
    highlights: [
      { title: 'Tanpa Biaya Langganan', desc: '100% gratis dan open-source (AGPL-3.0) tanpa watermark maupun potongan per acara.' },
      { title: 'Windows, macOS & Linux', desc: 'Jalankan di laptop Windows, Mac, atau mini-PC Linux dengan dukungan cetak CUPS.' },
      { title: 'Mode Offline & PIN Kunci', desc: 'Simpan template secara lokal dan kunci menu pengaturan dengan PIN saat acara berlangsung.' },
      { title: 'Cetak Otomatis & QR Code', desc: 'Cetak multi-salinan otomatis dan bagikan foto, GIF, serta MP4 lewat QR code instan.' }
    ],
    faqs: [
      { q: 'Apakah iBooth cocok untuk usaha photobooth wedding dan event?', a: 'Ya, tersedia editor template 300 DPI (2x6 & 4R), cetak otomatis multi-salinan, serta QR code untuk tamu.' },
      { q: 'Apakah bisa dipakai di lokasi tanpa internet?', a: 'Bisa. iBooth Desktop dapat berjalan offline menggunakan template yang sudah disimpan di perangkat.' }
    ],
    ctas: [
      { label: 'Download iBooth Desktop', path: '/id/download', primary: true },
      { label: 'Panduan Bisnis Photobooth', path: '/id/blog/cara-memulai-bisnis-photobooth', primary: false }
    ],
    alternates: [
      { hrefLang: 'id', href: '/id/solusi/bisnis-photobooth' },
      { hrefLang: 'en', href: '/solutions/photobooth-business' },
      { hrefLang: 'x-default', href: '/solutions/photobooth-business' }
    ]
  }
};

# Product context — iBooth

## Product

- **What it is (observed & confirmed):** iBooth is a free, open-source (`AGPL-3.0-only`), zero-watermark photobooth platform distributed as both a web application (`https://ibooth.arwndoprtma.space`) and an Electron desktop application for macOS, Windows, and Linux.
- **Active UI/UX scope (user-confirmed):** Future UI/UX work under this product record is scoped strictly to the four public marketing and download pages:
  1. **Beranda (Landing):** `/` and `/id` (`src/screens/LandingScreen.jsx`)
  2. **Produk (Products):** `/products` and `/id/products` (`src/screens/ProductsScreen.jsx`)
  3. **Unduhan (Downloads):** `/download` and `/id/download` (`src/screens/DownloadScreen.jsx`)
  4. **Informasi (Information):** `/info` and `/id/info` (`src/screens/InfoScreen.jsx`)
- **Out of scope for edits (user-confirmed):** Core application surfaces (`/catalog`, `/editor`, `/booth`, `/preview`, `/profile`, `/auth`, `/s/:sessionId`) and legal pages (`/privacy`, `/terms`) must not be touched unless explicitly expanded later.

## Audience and tasks

- **User-confirmed priority:** Three audiences served equally, split by surface:
  1. **Casual web & mobile visitors:** Discover iBooth, understand the free/no-watermark offer, browse community templates, or launch a quick photostrip session in the browser.
  2. **Template creators:** Understand the visual template editor and community catalog capabilities, and navigate to create or share frames.
  3. **Event & venue operators:** Evaluate desktop hardware capabilities (offline use, native OS printing, PIN lock), download the right macOS/Windows/Linux installer, and check upcoming kiosk readiness.
- **Primary tasks on the four in-scope pages (observed):**
  - **Beranda (`/`):** Understand what iBooth does, view live community stats, trending templates, creators, and recent GitHub releases, and route to `/catalog` or `/download`.
  - **Produk (`/products`):** Compare available editions (Web, Desktop) vs. upcoming editions (iBooth Kiosk, Dashboard), understand the 4-step session workflow, and review core capabilities.
  - **Unduhan (`/download`):** Download the appropriate Electron installer for macOS, Windows, or Linux (via GitHub Releases) and preview upcoming Kiosk details.
  - **Informasi (`/info`):** Inspect the GitHub repository, AGPL-3.0 license, Privacy/Terms links, FAQ, and contributors showcase.

## Platform and stack

- **Frontend (observed in `package.json`, `src/App.jsx`, `index.html`):** React 19, Vite 8, `react-router-dom` v7, Zustand, Tailwind CSS 3 + custom stylesheets (`styles.css`, `src/portrait.css`, `src/screens/DownloadScreen.css`), `framer-motion` / `motion`, `@phosphor-icons/react`, `lucide-react`, Konva (`react-konva` for the template editor).
- **Desktop (observed):** Electron 43 (`electron-vite`, `electron-builder`, `electron-updater`) with native services for printing (`electron/services/printer.js`), media encoding (`ffmpeg-static`, `mp4-muxer`, `gifenc`), file storage, and sync.
- **Localization & theming (observed):** `i18next` / `react-i18next` with Indonesian (`id`, also served on `/id*` routes) and English (`en`) translations (`src/locales/id/translation.json`, `src/locales/en/translation.json`); Light and Dark themes.
- **Backend & services (observed):** Supabase (auth, cloud templates, stats), Cloudflare Turnstile, Cloudflare R2 / Cloudinary CDN, GitHub API (releases), Vercel Analytics.

## Capabilities and constraints

- **Real, shipped capabilities (observed):** Live browser and desktop photobooth capture, Vice LUT / film looks & duotone filters, Live Strip MP4 & looping GIF capture, desktop-only visual template editor with auto slot detection, community & local template catalog, 24-hour QR guest download links (when online), offline-capable Electron desktop app, native OS printing (macOS, Windows, Linux/CUPS) with CMYK conversion, and Apple HIG-style settings with PIN lock.
- **Unshipped / upcoming features (observed — must not be presented as live):** **iBooth Kiosk** (unattended touch-first self-service booth) and **Dashboard** are explicitly marked as upcoming/in development on `ProductsScreen` and `LandingScreen`. Do not invent live pricing, signup/waitlist backends, or commercial claims.
- **Preserved UX & platform constraints (user-confirmed):**
  - Maintain full bilingual parity between Indonesian (`id`) and English (`en`), and both Light and Dark mode support across all in-scope pages.
  - Preserve existing page routing, `/id` Indonesian routes, and `AppShell` / `SiteFooter` navigation structure.
  - Preserve existing platform constraints as factual copy/behavior where referenced: Visual Template Editor is desktop-only (`src/components/ViewportGuard.jsx`), and Electron desktop booth requires a landscape viewport (minimum 1024×576 on web widescreen; portrait mobile supported on public web/exempt pages).
  - Apple HIG-style settings layout and native desktop conventions in Electron are protected (and out of scope for edits).

## Brand commitments

- **Name & canonical URLs (observed & confirmed):** **iBooth** (`https://ibooth.arwndoprtma.space`, `https://github.com/anywindo/iBooth`).
- **Protected assets (user-confirmed):** Existing logo and wordmark assets (`public/logo.png`, `src/assets/ibootlogo-cb.png`, `src/assets/ibootlogo-cw.png`, `src/assets/favicon.png`) must be preserved.
- **Positioning (user-confirmed):** Core positioning must remain accurate and preserved: **free, open-source (`AGPL-3.0`), zero watermark**.
- **Visual direction:** Not defined here; do not invent a new palette, typography, or visual direction during initialization.

## Sources and open questions

- **Sources inspected:** `README.md`, `package.json`, `index.html`, `src/App.jsx`, `src/screens/ProductsScreen.jsx`, `src/screens/InfoScreen.jsx`, `src/components/ViewportGuard.jsx`, `src/locales/en/translation.json`.
- **Open questions (left open for future tasks):**
  - Whether upcoming work on Beranda, Produk, Unduhan, or Informasi is a targeted refinement, visual redesign, or content/IA restructuring (to be decided per task).
  - Whether Indonesian (`id`) or English (`en`) is the primary authoring language for new copy before translating to the other locale.
  - Target priority order among the four in-scope pages if tackled sequentially.

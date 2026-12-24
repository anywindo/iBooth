# iBooth Strategic SEO Plan (Competing with Jepreto.com & Global Photobooth Platforms)

**Project:** iBooth (`ibooth.arwndoprtma.space` → recommended custom root domain e.g. `ibooth.app` / `ibooth.id`)  
**Business Model:** Open-Source Hybrid SaaS — Free Online Webcam Photo Booth (Web) + Native Desktop Photobooth Software (macOS, Windows & Linux via Electron) + Community Template Catalog  
**Primary Competitor:** `jepreto.com` (and `jepreto.net`)  
**Target Markets:** Bilingual — **Indonesia (`id`)** (to directly outrank Jepreto, Funcam, Moshi Cam) & **Global English (`en`)** (high-volume evergreen traffic)  
**Date:** December 2026

---

## 1. Discovery & Current Site Assessment

### Current Technical & SEO Baseline (`ibooth_revamp`)
An audit of the current codebase reveals strong product capabilities held back by a pure client-side SPA architecture:

| Dimension | Current State | SEO Impact / Gap |
|-----------|---------------|------------------|
| **Domain** | `ibooth.arwndoprtma.space` (personal subdomain) | Low brand trust, diluted authority, harder to earn editorial backlinks vs. `jepreto.com` or `funcam.id`. |
| **Rendering** | Client-side React 19 + Vite SPA (`index.html` has only 2 lines in `<noscript>`) | Search engines & AI crawlers see an empty shell until JS hydrates; slow LCP/INP risk; poor social/OG previews on subpages. |
| **Homepage (`/`)** | `LandingScreen.jsx` is commented out; `/` renders `CatalogScreen` directly | Zero keyword-rich H1/H2 copy, no value proposition, no FAQ, no semantic structure for "photobooth online" or "software photobooth". |
| **Per-Route Metadata** | None (all routes share static `index.html` title/description/canonical) | Duplicate title/description across `/booth`, `/download`, `/privacy`, `/terms`; canonical points every URL back to `/`. |
| **Sitemap (`public/sitemap.xml`)** | Only 6 URLs (including `/auth`, which should be `noindex`) | Missing public template pages, category pages, creator profiles, comparison pages, and blog/guide content. |
| **Internationalization** | `i18next` with `src/locales/en` and `src/locales/id` already installed | Language switching is client-side only; no indexable `/id/` vs `/en/` URLs or `hreflang` tags. |
| **Structured Data** | Single `WebApplication` JSON-LD on `index.html` | Missing `SoftwareApplication` (Desktop macOS/Windows/Linux), `Organization`, `WebSite` (SearchAction), `FAQPage`, `HowTo`, `BreadcrumbList`, and `ImageObject`/`CreativeWork` for templates. |

### iBooth's Unfair Competitive Advantages (Positioning Pillars)
To beat `jepreto.com` without trying to outspend them on B2B ads, iBooth should anchor its SEO positioning on four differentiators Jepreto cannot easily copy:
1. **100% Free & Open Source (GitHub):** High E-E-A-T, transparent privacy, developer/community backlinks, and zero watermark friction.
2. **True Hybrid (Web + Native Desktop App):** Works instantly in any browser *and* installs natively on macOS (Apple Silicon & Intel), Windows (x64 & ARM64), and Linux (`AppImage` & `.deb` for x64 & ARM64) with **zero-latency OS/CUPS hardware printing**—bridging consumer web photoboxes (Funcam/Moshi Cam) and paid event software (dslrBooth/Jepreto).
3. **All-in-One Output Formats:** Printable photo strips, animated **GIFs**, **MP4 videos**, and instant **QR code sharing** out of the box.
4. **Built-in Visual Template Editor + Cloud Catalog:** Users and event organizers can design custom frames drag-and-drop and sync/share them publicly.

---

## 2. Target Audience & Search Intent Segments

| Segment | Primary Language | Core Search Intent | Landing Target |
|---------|------------------|--------------------|----------------|
| **Gen Z / Casual Users** | ID + EN | Instant free online photobox / Korean 4-cut strip from laptop/phone webcam | `/`, `/booth`, `/templates/korean-4-cut`, `/id/photobooth-online` |
| **DIY Event Hosts (Wedding, Birthday, Campus)** | ID + EN | Free photobooth software for laptop + printer, custom wedding/birthday strip templates | `/download`, `/solutions/wedding`, `/templates/wedding`, `/id/software-photobooth-gratis` |
| **Photobooth Business Owners & EOs** | ID (primary) + EN | Alternatives to Jepreto / dslrBooth / Sparkbooth, offline mode, native printing, custom branding | `/compare/ibooth-vs-jepreto`, `/compare/dslrbooth-alternative`, `/blog/cara-memulai-bisnis-photobooth` |
| **Frame Creators & Designers** | ID + EN | Creating & sharing custom photobooth frames, template dimensions/specs, creator portfolio | `/editor`, `/creators`, `/guides/photobooth-template-size` |

---

## 3. Core Keyword Strategy (Bilingual Pillar Clusters)

### Indonesian Market (Direct Jepreto & Local Competition)
- **Head Terms:** `photobooth online`, `photobooth online gratis`, `photobox online`, `software photobooth`, `aplikasi photobooth pc`
- **Commercial / Competitor:** `alternatif jepreto`, `software photobooth gratis windows mac linux`, `software photobooth linux`, `software photobooth untuk bisnis`, `aplikasi photobooth cetak otomatis`, `alternatif dslrbooth gratis`
- **Template / Programmatic:** `template photobooth`, `frame photobooth aesthetic`, `template photobox korea`, `template photobooth wedding`, `template photobooth ulang tahun`, `bingkai photobooth 4 foto`
- **Informational / Blog:** `cara membuat photobooth sendiri di laptop`, `ukuran template photobooth 2x6 dan 4R`, `modal usaha photobooth`, `cara bikin photobox online di hp`

### Global English Market (Scale & Authority)
- **Head Terms:** `online photo booth`, `free online photo booth`, `webcam photo booth`, `photo booth app`, `photo strip maker`
- **Commercial / Desktop:** `free photo booth software`, `open source photo booth software`, `photo booth software for mac`, `photo booth software for windows`, `photo booth software for linux`, `dslrbooth free alternative`
- **Template / Programmatic:** `photo booth strip templates`, `korean 4 cut photo booth online`, `life4cuts online`, `wedding photo booth template`, `vintage film strip photo booth`
- **Informational / Blog:** `how to set up a DIY photo booth with laptop`, `photo booth strip dimensions pixels`, `best free photo booth software 2026`

---

## 4. Technical SEO & Performance Foundation

### Hosting, Domain & Rendering Strategy
1. **Domain Migration (High Priority):** Acquire a clean, brandable root domain (`ibooth.app`, `ibooth.id`, or `useibooth.com`) and 301-redirect `ibooth.arwndoprtma.space/*`.
2. **Hybrid Rendering on Vercel:**
   - Keep interactive app routes (`/booth`, `/editor`, `/preview`, `/profile`) as fast client-side React views.
   - Pre-render or SSR all indexable SEO routes (`/`, `/id/`, `/templates/*`, `/download`, `/compare/*`, `/blog/*`, `/solutions/*`) using **Vite SSG (`vite-react-ssg` / `vike`)** or a dedicated lightweight **Astro/Next.js marketing + SEO front** mounted on the same domain via Vercel rewrites.
   - **Why this matters:** Googlebot renders JS eventually, but with a crawl-budget delay; Bing, ChatGPT, Perplexity, and social scrapers (WhatsApp, X, Instagram, TikTok) often **do not execute heavy React SPAs**, causing broken link previews and missed AI citations.
3. **Dynamic Head & Canonicals:** Implement per-route `<title>`, `<meta name="description">`, `<link rel="canonical">`, `hreflang` (`en`, `id`, `x-default`), and dynamic OG images (`1200x630`, not just the 512×512 app icon).

### Core Web Vitals Targets
| Metric | Target | Key Actions for iBooth |
|--------|--------|------------------------|
| **LCP** (Largest Contentful Paint) | < 2.0s | Preload hero/LCP image, serve WebP/AVIF thumbnails for template cards, avoid blocking catalog render on Supabase `INITIAL_SESSION` timeout. |
| **INP** (Interaction to Next Paint) | < 150ms | Code-split `EditorScreen`, `BoothScreen`, `mp4-muxer`, `gifenc`, and `recharts` via `React.lazy` so landing/template pages stay lean. |
| **CLS** (Cumulative Layout Shift) | < 0.05 | Reserve fixed aspect-ratio containers (`aspect-[2/6]`, `aspect-[4/6]`) for all template grid cards and previews. |

### Generative Engine Optimization (GEO / AI Search Readiness)
To get cited by Google AI Overviews, ChatGPT, and Perplexity for queries like *"best free online photo booth"* or *"software photobooth gratis Indonesia"*:
- Add concise, extractable **40–60 word definition/summary blocks** at the top of key landing and guide pages.
- Use clean **Markdown/HTML comparison tables** (iBooth vs Jepreto vs dslrBooth vs Funcam) with verifiable facts (price, OS, watermark, offline printing, GIF/MP4 export).
- Implement complete `SoftwareApplication` + `FAQPage` + `HowTo` JSON-LD schemas.
- Publish original technical specs (exact pixel dimensions for 2×6 strips and 4×6/4R prints at 300 DPI, printer setup guides) that AI models love to cite.

---

## 5. KPI Targets & Measurement Framework

| Metric | Baseline (Dec 2026) | 3 Months | 6 Months | 12 Months |
|--------|---------------------|----------|----------|-----------|
| **Monthly Organic Traffic** | ~0–200 visits (untracked SPA) | 3,000 – 5,000 | 15,000 – 25,000 | 60,000 – 100,000+ |
| **Indexed Pages** | 6 URLs | 80 – 120 | 300 – 500 | 1,000+ (with templates) |
| **Top-10 Keyword Rankings** | < 5 | 40+ (long-tail & templates) | 150+ (core ID + EN) | 400+ (head terms) |
| **Referring Domains / DR** | DR < 5 | 25+ RDs (DR 15–20) | 75+ RDs (DR 25–35) | 180+ RDs (DR 40+) |
| **Desktop App Downloads (Organic)** | Baseline | 500 / mo | 2,000 / mo | 6,000+ / mo |
| **Core Web Vitals Pass Rate** | Unknown | > 90% Good | > 95% Good | > 95% Good |

### Analytics & Conversion Tracking Setup
- **Google Search Console** + **Bing Webmaster Tools** (submit segmented sitemaps).
- **Privacy-friendly Web Analytics** (Plausible / PostHog / GA4) tracking funnel events:
  - `landing_cta_click` → `template_selected` → `booth_capture_complete` → `strip_downloaded` / `qr_shared`
  - `download_installer_click` (macOS ARM64, macOS Intel, Windows x64/ARM64 EXE, Linux x64/ARM64 AppImage & .deb)
  - `template_editor_opened` → `template_published`

---

## 6. Risk Mitigation

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| **Thin/Duplicate Programmatic Template Pages** | High | Enforce indexation quality gate: only index template pages with unique title, description (>80 words or structured metadata + tags + layout specs + creator attribution + related templates); `noindex` empty/test user uploads. |
| **SPA Crawlability & Auth Loading Blocker** | High | Notice `App.jsx` currently renders `"Loading iBooth..."` while `isLoading` is true (up to 5s failsafe!). **Fix immediately**: public routes must render content immediately without blocking on Supabase auth hydration. |
| **Subdomain Authority Ceiling** | High | Migrate to a dedicated root domain early (Phase 1) before building backlinks so link equity isn't split or wasted. |
| **Trademark / Legal Issues on Comparison Pages** | Low | Keep `/compare/ibooth-vs-jepreto` strictly factual, dated, and respectful; verify Jepreto's features quarterly; never imply affiliation. |
| **Duplicate Content Between EN & ID** | Medium | Implement proper `hreflang="en"`, `hreflang="id"`, and `hreflang="x-default"` across all localized URLs, with genuine Indonesian copy (not machine-translated). |

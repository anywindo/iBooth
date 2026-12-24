# iBooth SEO Implementation Roadmap (4 Phases)

Tailored specifically to the current `ibooth_revamp` tech stack (**React 19 + Vite 8 + React Router 7 + Supabase + Vercel + Electron + i18next**).

---

## Phase 1: Foundation (Weeks 1–4) — Fix Crawlability & Core SEO

**Goal:** Eliminate critical SPA SEO blockers, launch a crawlable bilingual homepage, and set up clean analytics & domain foundations.

### Week 1: Critical Technical Fixes (Immediate Codebase Wins)
- [x] **Unblock Public Route Rendering (`src/App.jsx`):**
  - Remove the full-screen `if (isLoading) return <div>Loading iBooth...</div>` blocker for public routes (`/`, `/booth`, `/download`, `/templates/*`). Only gate `/profile` and `/editor` behind auth loading so search crawlers and first-time visitors see real HTML/content immediately.
- [x] **Remove `/auth` from `public/sitemap.xml`:**
  - Add `<meta name="robots" content="noindex, nofollow" />` on `/auth`, `/reset-password`, `/profile`, `/preview`, `/s/:sessionId`.
- [x] **Per-Route Dynamic Head Management:**
  - Create a lightweight `usePageSeo` / `getRouteSeoConfig` hook (`src/hooks/usePageSeo.js`, `src/utils/seo.js`) and apply unique metadata to every public route (`/`, `/id`, `/booth`, `/download`, `/id/download`, `/products`, `/id/products`, `/info`, `/id/info`, `/privacy`, `/terms`, `/cookies`, `/license`).
- [x] **Upgrade OG Share Image:**
  - Design a crisp `1200×630` Open Graph banner (`public/og-image.png`) showcasing iBooth's live booth + photo strips, replacing the current `512×512` app icon in `index.html`.

### Week 2: Domain & Pre-Rendering Architecture
- [ ] **Domain Decision & Migration:**
  - Register a dedicated root domain (e.g., `ibooth.app` or `ibooth.id`). Configure Vercel custom domain + permanent `301` redirects from `ibooth.arwndoprtma.space/*`.
- [x] **Pre-Rendering / Static HTML for Crawlers:**
  - Implement build-time pre-rendering for public marketing/SEO routes (`scripts/prerender.mjs` hooked into `npm run build` generating static `dist/*/index.html` with full semantic HTML, H1, copy, tables, FAQs, canonical/hreflang, and JSON-LD).
  - Verify with `curl -s https://your-domain.com/ | grep "<h1"` that full semantic HTML, H1, copy, and JSON-LD appear in the raw HTTP response without JS execution.

### Week 3: Re-Enable SEO Homepage + Bilingual Routing
- [x] **Hybrid Homepage (`/` and `/id/`):**
  - Re-enable and evolve `LandingScreen.jsx` so `/` displays an above-the-fold hero ("Free Online Photo Booth & Desktop Photobooth Software"), instant **"Start Photo Booth"** & **"Download Desktop App"** CTAs, an embedded live preview of the top curated templates from `CatalogScreen`, feature comparison highlights, and an FAQ accordion—giving both users immediate utility and Google rich semantic content.
- [ ] **URL-Based Bilingual Routing (`en` + `id`):**
  - Sync `i18next` with URL prefix (`/id/...` sets `id`, root `/...` sets `en`) and emit bidirectional `<link rel="alternate" hreflang="en|id|x-default" />` tags.

### Week 4: Schema, Analytics & Search Console
- [x] **Implement Full JSON-LD Schema:**
  - Add `Organization`, `WebSite`, `WebApplication`, `SoftwareApplication` (on `/download` and `/id/download` with macOS, Windows & Linux installers), and `FAQPage`. (`SearchAction` remains optional until `/templates` search is added.)
- [ ] **Analytics & Indexing:**
  - Verify domain in **Google Search Console** & **Bing Webmaster Tools**.
  - Add lightweight analytics (Plausible, PostHog, or GA4) to track funnel events (`booth_start`, `strip_download`, `desktop_download`, `template_use`).
  - Code-split heavy routes (`EditorScreen`, `BoothScreen`, `PreviewScreen`, `recharts`, `mp4-muxer`) with `React.lazy` to hit LCP < 2.0s and INP < 150ms.

---

## Phase 2: Expansion (Weeks 5–12) — Programmatic Templates & Content Engine

**Goal:** Build the programmatic template SEO engine and publish high-intent comparison & Indonesian/English guides to start capturing Jepreto's traffic.

- [x] **Programmatic Template Pages (`/templates/:slug` & `/id/template/:slug`):**
  - Add `slug`, `category`, `tags`, `seo_description`, and `is_indexed` columns to the Supabase `templates` table (`supabase/migrations/20261224160000_seo_phase2.sql`).
  - Create dedicated crawlable Template Detail pages (`src/screens/TemplatesHubScreen.jsx`) showing high-res preview, slot count, paper format (`2×6` / `4R`), creator attribution, related templates, and a 1-click **"Use This Template in Booth"** CTA.
  - Build 8 Category Hub pages (`/templates/2x6-strip`, `/templates/4r-grid`, `/templates/wedding`, `/templates/birthday`, `/templates/graduation`, `/templates/vintage-film`, `/templates/corporate`, `/templates/minimalist`, plus `/id/template/*`) with unique intro copy and FAQs.
- [x] **Dynamic Sitemap Generation:**
  - Create Supabase Edge Function (`supabase/functions/sitemap/index.ts`) + Vercel rewrites (`vercel.json`) serving `/sitemap.xml` (index) + `sitemap-core.xml` + `sitemap-templates.xml` + `sitemap-blog.xml` + `sitemap-creators.xml`, enforcing the quality gate (only approved, non-empty templates).
- [x] **Publish High-Intent Feature & Solution Pages:**
  - Launch `/features/online-photobooth`, `/features/template-editor`, `/features/desktop-printing`, `/solutions/wedding`, `/solutions/photobooth-business`, and `/id/solusi/bisnis-photobooth` (`src/screens/SeoLandingScreen.jsx`, `src/data/seoPages.js`).
- [x] **Launch Bilingual Blog (`/blog` & `/id/blog`):**
  - Publish the first 6 guides (`src/screens/BlogScreen.jsx`, `src/data/blogPosts.js`: `ukuran-template-photobooth`, `cara-membuat-photobooth-sendiri`, `software-photobooth-terbaik`, `cara-memulai-bisnis-photobooth`, `open-source-photo-booth-software`, `photo-booth-strip-dimensions`).
- [x] **Creator Directory MVP (`/creators`):**
  - Turn existing Supabase user profiles into public Creator Portfolio pages (`/creators/:creatorKey`) displaying published templates and usage counts (`src/screens/CreatorsScreen.jsx`).

---

## Phase 3: Scale (Weeks 13–24) — Backlinks, UGC Flywheel & GEO

**Goal:** Multiply referring domains, trigger viral creator/user sharing loops, and dominate AI search citations.

- [ ] **Open-Source & Product Launch Distribution (High-DR Backlinks):**
  - Launch iBooth on **Product Hunt**, **Hacker News (Show HN)**, **AlternativeTo** (list explicitly as a free open-source alternative to *Jepreto*, *dslrBooth*, *Sparkbooth*, *Darkroom Booth*), **GitHub Topics** (`photobooth`, `electron`, `photo-booth-software`), and **Awesome-Selfhosted / Open-Source directories**.
  - Submit to Indonesian tech & photography media/communities (Tech in Asia ID, Komunitas Fotografi, Reddit `r/photobooth`, Facebook Indonesian Photobooth Owner groups).
- [ ] **Viral "Powered by iBooth" Backlink & Share Loop:**
  - Add an optional, tasteful subtle footer link on public `/s/:sessionId` QR share pages ("Captured with **iBooth** — Try Free Online Photo Booth") to convert event guests into organic visitors.
  - Run a monthly **Creator Frame Challenge** (Indonesian & Global designers submit themed frames → featured on homepage + creator leaderboard, directly countering Jepreto's creator moat).
- [ ] **GEO (Generative Engine Optimization) Pass:**
  - Audit top 20 target queries in ChatGPT, Perplexity, and Google AI Overviews.
  - Add structured benchmark tables, exact hardware compatibility lists (tested webcams, DNP/Epson/Canon SELPHY printers), and clear `HowTo` schema to win AI citations.
- [ ] **Performance & Image Pipeline Optimization:**
  - Serve template previews via Cloudflare R2 / Cloudinary with automatic WebP/AVIF resizing (`srcset`) and `loading="lazy"` below the fold.

---

## Phase 4: Authority (Months 7–12) — Market Leadership & Continuous Optimization

**Goal:** Cement top-3 rankings for `photobooth online`, `software photobooth gratis`, and `free online photo booth`, and defend against competitors.

- [ ] **Original Industry Data & Thought Leadership:**
  - Publish an annual **"Indonesia & Global DIY Photobooth Report 2027"** (most popular strip formats, top frame styles, camera/printer trends anonymized from aggregate usage) as a PR & link-bait asset.
- [ ] **Interactive Free Micro-Tools (Link Magnets):**
  - `/tools/photobooth-strip-size-calculator` (DPI/pixel/print bleed calculator for 2×6 and 4R).
  - `/tools/photobooth-roi-calculator` (Indonesian `kalkulator modal & balik modal bisnis photobooth` — directly targeting Jepreto's B2B audience!).
- [ ] **Quarterly Content Refresh & Pruning:**
  - Update comparison pages (`iBooth vs Jepreto`, `Best Free Photo Booth Software`) quarterly with accurate version numbers and screenshots.
  - Prune or `noindex` underperforming/thin template pages; expand pages ranking positions #4–#15 in Search Console with stronger internal links and deeper FAQs.
- [ ] **Expand Localization (Optional):**
  - Once `en` and `id` prove ROI, leverage `i18next` to expand into high-demand Korean 4-cut / photobooth markets: Tagalog (`tl`/Philippines), Thai (`th`), or Spanish (`es`).

---

## Summary of Immediate Next Actions (Start Today)

1. **Unblock public routes in `src/App.jsx`** (stop showing `"Loading iBooth..."` on `/` and `/download`).
2. **Clean up `public/sitemap.xml`** (remove `/auth`) and add per-route `<title>` / `<meta>` / `<link rel="canonical">` tags.
3. **Decide on a root domain** (`ibooth.app` / `ibooth.id`) before starting backlink outreach.
4. **Re-enable a hybrid SEO homepage** combining `LandingScreen` copy/FAQ with `CatalogScreen`'s live template grid.
5. **Ship the first 6 template category pages** (`/templates/korean-4-cut`, `/templates/wedding`, `/id/template/photobox-korea`, etc.).

# iBooth Site Architecture & URL Structure

**Recommended Root Domain:** `https://ibooth.app` (or `https://ibooth.id` / `https://useibooth.com`)  
**Current Staging/Live Subdomain:** `https://ibooth.arwndoprtma.space` (301 redirect all paths after domain migration)  
**Localization Pattern:** Root `/` = English (`en`, global default), `/id/` = Bahasa Indonesia (`id`), connected via bidirectional `hreflang` tags (`en`, `id`, `x-default`).

---

## 1. Complete URL Hierarchy

```text
/                                   # EN Homepage (SEO Landing + Live Template Preview + Instant CTA)
├── /id/                            # ID Homepage ("Photobooth Online Gratis & Software Photobooth PC")
│
├── /booth                          # Core Web App: Live Webcam Photo Booth (indexable tool page)
├── /booth/:templateId              # App session with preloaded template (canonical -> /templates/:slug)
├── /editor                         # Visual Template Editor (app tool; marketing overview at /features/template-editor)
├── /download                       # Desktop App Download Hub (macOS Apple Silicon/Intel, Windows x64/ARM64 EXE, Linux x64/ARM64 AppImage & .deb)
│   └── /id/download                # ID Download Hub ("Download Software Photobooth Gratis Windows, Mac & Linux")
│
├── /templates                      # Template Catalog Hub (EN: "Free Photo Booth Strip Templates")
│   ├── /templates/korean-4-cut     # Category: Korean 4-Cut / Life4Cuts Strips
│   ├── /templates/wedding          # Category: Wedding Photo Booth Templates
│   ├── /templates/birthday         # Category: Birthday & Party Templates
│   ├── /templates/vintage-film     # Category: Vintage / Retro Film Strips
│   ├── /templates/y2k-cute         # Category: Y2K, Pastel & Aesthetic Frames
│   ├── /templates/graduation       # Category: Graduation / Campus Event Templates
│   ├── /templates/corporate-event  # Category: Corporate & Brand Activation Templates
│   ├── /templates/2x6-strip        # Format Category: Classic 2×6 Photo Strips
│   ├── /templates/4r-grid          # Format Category: 4×6 / 4R Postcard & Grid Layouts
│   └── /templates/:slug            # Individual Indexable Template Page (with "Use in Booth" CTA)
│
├── /id/template                    # ID Template Catalog Hub ("Template & Frame Photobooth Gratis")
│   ├── /id/template/photobox-korea
│   ├── /id/template/wedding
│   ├── /id/template/ulang-tahun
│   ├── /id/template/wisuda
│   ├── /id/template/aesthetic-vintage
│   └── /id/template/:slug
│
├── /features                       # Product Features Overview
│   ├── /features/online-photobooth # Webcam capture, filters, countdowns, zero watermark
│   ├── /features/template-editor   # Drag-and-drop custom photo strip builder
│   ├── /features/desktop-printing  # Native macOS, Windows & Linux (CUPS) instant OS printing
│   └── /features/gif-video-qr      # Animated GIF, MP4 video & instant QR sharing
│
├── /solutions                      # Use-Case Landing Pages
│   ├── /solutions/wedding          # DIY & Vendor Wedding Photo Booth
│   ├── /solutions/events           # Corporate, Campus & Community Events
│   ├── /solutions/photobooth-business # Starting a Photobooth Business (Free Software)
│   └── /id/solusi/bisnis-photobooth   # ID: "Software untuk Bisnis & Usaha Photobooth"
│
├── /creators                       # Community Creator Directory
│   └── /creators/:username         # Public Creator Portfolio & Published Templates
│
├── /blog                           # Educational Hub (EN)
│   └── /blog/:slug
├── /id/blog                        # Educational Hub (ID — directly competing with Jepreto's blog)
│   └── /id/blog/:slug
│
├── /docs                           # Open-Source & Hardware Setup Documentation
│   ├── /docs/template-dimensions   # Exact 2×6 & 4R pixel/DPI guide
│   ├── /docs/printer-setup         # Windows, macOS & Linux (CUPS) auto-print guide
│   ├── /docs/linux-install-guide   # AppImage chmod +x & .deb installation guide
│   └── /docs/macos-install-guide   # Solving Gatekeeper / unsigned app warning
│
├── /about                          # Brand Story, Open-Source Mission, Maintainer E-E-A-T
├── /privacy                        # Privacy Policy (noindex or low priority)
└── /terms                          # Terms of Service
```

### Non-Indexed / Private App Routes (`robots.txt` Disallow + `noindex`)
Keep these strictly out of search engine indexes to preserve crawl budget and protect user privacy:
- `/profile`
- `/auth` *(remove from `public/sitemap.xml` immediately!)*
- `/reset-password`
- `/preview` and `/preview/:sessionId`
- `/s/:sessionId` *(private user photo session QR shares)*
- `/editor` *(optional: allow `/features/template-editor` to rank instead of the login-gated `/editor` route)*

---

## 2. Internal Linking Architecture (Hub & Spoke)

```mermaid
flowchart TD
    Home["Homepage (/ & /id/)"] --> Booth["Live Booth (/booth)"]
    Home --> Templates["Templates Hub (/templates & /id/template)"]
    Home --> Download["Desktop Download (/download)"]
    Home --> Blog["Blog & Guides (/blog & /id/blog)"]

    Templates --> Cat1["Category Pages (Wedding, Korean 4-Cut, 2x6)"]
    Cat1 --> Tpl["Individual Template Pages (/templates/:slug)"]
    Tpl --> Booth
    Tpl --> Creator["Creator Profiles (/creators/:username)"]

    Blog --> Templates
    Blog --> Download
    Blog --> Booth
```

### Internal Linking Rules
1. **Every Template Detail Page (`/templates/:slug`)** links to:
   - Its parent Category (`/templates/wedding`) and Format (`/templates/2x6-strip`) via breadcrumbs.
   - Its Creator profile (`/creators/:username`).
   - 4–6 related templates in the same category.
   - Direct CTA button to `/booth/:templateId` (`rel="nofollow"` or canonicalized back to `/templates/:slug`).
2. **Every Blog Post & Guide** includes:
   - At least 2 contextual links to relevant Template Categories or Feature pages.
   - 1 prominent mid-article or end-of-article CTA card linking to `/booth` (for casual readers) or `/download` (for DIY/business readers).
3. **Global Footer** includes clean links to Top 5 Template Categories, Desktop Download, Top Comparisons (`iBooth vs Jepreto`), Docs, GitHub Repo, and Language Switcher (`English` / `Bahasa Indonesia`).

---

## 3. Sitemap Architecture & Quality Gates

Replace the single 6-URL `public/sitemap.xml` with a **Sitemap Index** (`/sitemap.xml`) that dynamically updates from Supabase + static routes:

| Sitemap File | Contents | Update Frequency | Quality Gate |
|--------------|----------|------------------|--------------|
| `sitemap-core.xml` | `/`, `/id/`, `/booth`, `/download`, `/features/*`, `/solutions/*`, `/compare/*`, `/about`, `/docs/*` | Weekly | 200 OK, unique title/desc, valid canonical |
| `sitemap-templates.xml` | Category hubs + approved public templates (`/templates/:slug`, `/id/template/:slug`) | Daily (auto-generated via Edge Function / build) | **Index only if:** `is_public = true`, has valid thumbnail, non-empty name, category, and >0 slot metadata (no test/blank templates!) |
| `sitemap-blog.xml` | EN & ID blog articles (`/blog/:slug`, `/id/blog/:slug`) | On publish | >800 words, author bio, featured image |
| `sitemap-creators.xml` | Public creator profiles (`/creators/:username`) | Weekly | **Index only if:** creator has ≥ 2 approved public templates |

---

## 4. Schema Markup Plan per Page Type

| Page Type | Required JSON-LD Schemas | Key Properties |
|-----------|--------------------------|----------------|
| **Homepage (`/`, `/id/`)** | `Organization`, `WebSite` (with `SearchAction`), `WebApplication`, `FAQPage` | `sameAs` (GitHub, social), `offers` (`price: "0"`), `inLanguage` |
| **Desktop Download (`/download`)** | `SoftwareApplication`, `FAQPage` | `operatingSystem: "macOS, Windows, Linux"`, `softwareVersion`, `downloadUrl`, `applicationCategory: "MultimediaApplication"`, `isAccessibleForFree: true`, `license` |
| **Template Category (`/templates/:cat`)** | `CollectionPage`, `ItemList`, `BreadcrumbList` | List of top templates with `url`, `name`, `image` |
| **Individual Template (`/templates/:slug`)** | `CreativeWork` / `ImageObject`, `BreadcrumbList` | `name`, `creator`, `thumbnailUrl`, `width`, `height`, `keywords`, `isAccessibleForFree: true` |
| **Comparison Pages (`/compare/*`)** | `Article`, `FAQPage`, `BreadcrumbList` | `dateModified`, clear Q&A for AI extraction |
| **Blog & Setup Guides (`/blog/*`, `/docs/*`)** | `BlogPosting` or `HowTo` / `TechArticle`, `BreadcrumbList` | `author` (`Person`), `datePublished`, `dateModified`, `step` (for HowTo) |

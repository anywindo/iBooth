## [0.1.1] - 2026-12-28 - Printing Improvements, Catalog Refresh & iBooth Dash

### Changelogs
- Added a resettable print counter in Settings, a printing progress state, and printing that follows the selected color mode and test print settings.
- Added a refresh button to the template catalog and deep links to Settings sections.
- Restored the help button on Booth and Preview and compacted the mobile Booth top bar.
- Fixed the printer list after reopening the window and lazy-loaded app screens.
- Removed the duplicate Legal button from the header and added a Legal button to the web catalog sidebar.
- Added dedicated Web, Desktop, Kiosk, and iBooth Dash sections with a comparison table on the Products page, and refreshed the FAQ and download listings.
- Pointed the kiosk updates link to the `iBooth-Kiosk` repository.
- Updated the bilingual legal pages to match current app behavior.
- Updated release metadata and download links to `0.1.1`.

## [0.1.0] - 2026-12-27 - Release Metadata

### Changelogs
- Updated release metadata and download links to `0.1.0`.

## [0.0.9] - 2026-12-26 - Release Metadata

### Changelogs
- Updated release metadata and download links to `0.0.9`.

## [0.0.8] - 2026-12-25 - Booth Uploads & Drag-Swap, UI Overhaul, Phase 2 SEO & Update Checker

### Changelogs
- Added photo upload directly on the Booth screen.
- Added drag-and-drop photo swapping between Booth slots (by @Ramaaaadevs).
- Fixed stale closure and added guards for Booth keyboard shortcuts (by @Ramaaaadevs).
- Replaced `electron-updater` with a notify-only GitHub Releases update check and added an **Updates** page in Settings with a changelog version dropdown.
- Overhauled marketing and app UI with Liquid Glass sweep transitions to Catalog, redesigned Info/Credits Sandbox/Download/Landing views, and a dedicated `/license` page.
- Shipped Phase 2 SEO: static prerendering (`scripts/prerender.mjs`), dynamic sitemap edge function & `sitemap.xml`, Templates Hub (`/templates`), Blog (`/blog`), Creators directory (`/creators`), SEO landing pages, and OG image.
- Added localized HTTP error pages (`/error/:code`, `/id/error/:code`, and 404 catch-all) and `ibooth_dash` core Supabase migration.
- Added English and Indonesian (`i18n`) translations for the Template Creation Wizard.
- Renamed the `CookieConsent` component to prevent adblocker blocking in development (by @Ramaaaadevs).
- Updated npm dependencies and bumped release metadata and download links to `0.0.8`.

## [0.0.7] - 2026-12-24 - Cookie Policy, Desktop Consent & Navbar Alignment

### Changelogs
- Creator avatars on the Info page now show initials instead of full names.
- Desktop app accepts the cookie consent by default and hides the consent dialog.
- Added a legal consent note to the Download page that links to the Terms, Privacy, and Cookie Policy pages.
- Added a Cookie Policy page at `/cookies` and `/id/cookies`, with links from the footer, landing status bar, Info page, download notice, and sitemap.
- Aligned the topbar brand separator with the filter sidebar on Windows and Linux.
- Updated release metadata and download links to `0.0.7`.

## [0.0.6] - 2026-12-23 - HIG Settings, Linux Build Support & UI Polish

### Changelogs
- Ported the Apple HIG Settings design system (`NavigationSplitView` sidebar, inset-grouped lists, and toggle switches) to Electron Settings (`Hardware & Export` and `Security`).
- Added Linux Electron packaging support (`AppImage` and `deb` for `x64`) in `electron-builder.yml`, `package.json` (`electron:dist:linux`), and GitHub Actions release workflow.
- Scoped frameless `titleBarStyle`/`titleBarOverlay` to Windows so Linux uses a native window frame with `autoHideMenuBar`.
- Aligned the Kiosk promo container on the Download screen with the main content grid.
- Matched the topbar **Beranda** button size with the account/login button.
- Fixed the Help (`?`) button to appear on `/catalog` and only in Catalog.
- Updated release metadata and download links to `0.0.6`.

## [0.0.5] - 2026-12-23 - Website Pages, Mobile Portrait UI, Booth Filters & Catalog Fixes

### Changelogs
- Added new Products, Info, and Kiosk hero pages with shared navigation and refreshed website layout.
- Relayouted the Download screen with Kiosk promo and Phosphor icons.
- Added mobile portrait UI support across the app.
- Added Vice LUT and customizable Duo Tone booth filters with in-app color picker, sticky presets panel, and disabled video PiP.
- Added photo placeholder preview to catalog thumbnails and fixed catalog UI, dark mode button highlights, and realtime likes/ratings.
- Improved editor slot rotation handle with inspector controls and refined auto-slot detection accuracy with 4px bleed.
- Disabled text selection in the Electron desktop app.
- Fixed Supabase session persistence in `localStorage` for Google OAuth, `display_name` sync to profiles, slot mirror flag handling, and preserving existing live clips on retake.
- Switched project license to `AGPL-3.0-only`.
- Updated release metadata and download links to `0.0.5`.

## [0.0.4] - 2026-12-19 - Tabbed Settings, Hardware Tests, Frameless Windows UI & Fixes

### Changelogs
- Added tabbed Settings layout (`Hardware & Export` and `Security`) with full Indonesian (`id`) and English (`en`) localization.
- Added **Test Print** and **Test Camera** controls directly inside Settings.
- Added Indonesian (`id`) translations for Terms of Service and Privacy Policy (`terms.id.md`, `privacy.id.md`), and set Indonesian as the default fallback language.
- Standardized CSS accent variables across buttons and filter pills.
- Enlarged the QR download modal (`340×340`, `480px` QR resolution) for easier scanning.
- Updated Windows desktop window to use a frameless `titleBarOverlay` with hidden menu bar (`File Edit View Window`) and shortened window title to `iBooth – Photobooth`.
- Added `**/@img/**` to `asarUnpack` in `electron-builder.yml` for reliable cross-platform `sharp` packaging.
- Fixed auto-detected slot bleed clipping in the editor, Konva Transformer sizing when previewing sample photos, and PIN auto-submit freeze loop.
- Localized print status toast messages and improved non-silent print dialog focus.

## [0.0.3] - 2026-12-19 - Editor Overhaul, Default Camera & Electron OAuth

### Changelogs
- Overhauled the template editor with rulers/guides, layout tools, layer tools, context menu, and updated topbar layout.
- Added Default Camera selection in Settings with persistence and auto-selection in Booth.
- Added first-visit photobooth tutorial, booth shot preview, and custom dropdown UI.
- Fixed overlapping Printer Driver Options dropdowns in Settings.
- Opened Google OAuth in the external browser with loopback callback on Electron.
- Improved share page layout and configured R2 public URL handling (`cdn.arwndoprtma.space`).
- Updated media encoder handling and release metadata/download links to `0.0.3`.

## [0.0.2] - 2026-12-18 - Indonesian Localization, Security Fixes & Polish

### Changelogs
- Added Indonesian (`id`) and English (`en`) localization across the app, including Catalog, Booth, Preview, Download, Share Session, Editor, Profile/Settings, Template Drawer, PIN Lock overlay, and Viewport Guard.
- Updated dependencies via `npm audit fix` to resolve 72 security vulnerabilities.
- Updated release metadata and download links to `0.0.2`.

## [0.0.1-stable] - 2026-07-XX - Template Creation Wizard & Stability Improvements

### Known Bugs
- See REFBUG1.

### Changelogs
- Introduced a new Template Creation Wizard offering a simplified, AI-powered flow for auto-detecting photo slots in uploaded frames and seamlessly passing configuration to the Advanced Editor.

## [0.0.1-beta] - 2026-07-25 - Cloud Integration, UI Polish & Fixes

### Known Bugs (REFBUG1)
- When printing 4x6 copies on the desktop versions, it only prints 1 page instead of N pages.
- When printing a 2×6 photo strip with bleed enabled (where the print option automatically places two strips on a single page), the bleed is currently applied to each individual strip. Instead, the bleed should be applied around the outer edges of the entire page layout, wrapping both strips as a single print composition.

### Changelogs
- Added a 5-star rating system, allowing community members to rate public templates and see average scores.
- Introduced a Community Likes feature, letting users favorite templates with real-time UI updates.
- Added advanced sorting options to the Template Catalog, including "Most Popular", "Top Rated", and "Newest".
- Improved the UX/UI.
- Enhanced our photo strip editor and made significant improvements to its stability and functionality.
- Security is key! New user sign-ups now require email confirmation to verify identity before logging in.
- We've added strict password requirements (uppercase, lowercase, number, and special character) to keep accounts secure.
- Added custom HTML email templates for all auth emails (Welcome, Reset Password, Magic Links, and Verification Codes) powered by Resend.
- We've added one-click OAuth login! You can now securely sign up and log in using your Google account right from the authentication modal.
- Integrated Cloudflare Turnstile to provide privacy-first, frictionless bot protection during authentication instead of Google reCAPTCHA.
- Fixed an issue that prevented you from saving a customized version of catalog templates to your account.
- Overhauled save permissions to make saving custom templates completely smooth and error-free.
- When you delete a template, we now automatically clean up and remove its saved frame image from the cloud to keep storage tidy.
- Fixed the notification sound to play reliably whenever a toast message pops up on your screen.
- Cleaned up the browser's console logs to ensure your email addresses and account details stay strictly private.
- Fixed an issue where reloading the page or returning from Google login would show a 404 error page.
- Finally patched the issue where our developers thought they were allowed to sleep. Sleep is now officially deprecated in this beta.
- Fixed the double-mirroring bug on the webcam capture so that captured photos correctly match the mirror preview.
- Created a beautiful, reusable Dialog component with glassmorphism backdrop blur and smooth entrance animations.
- Replaced all synchronous, blocking browser `confirm` and `alert` prompts with the new custom Dialog component and toast system.
- Restored the dark/light mode toggle in the Booth Screen header.
- Added more layout theme options (including Graduation, Movie, Anniversary, Retro, etc.) in the Editor and synced them with the Gemini AI metadata generation.
- Implemented a seamless infinite scroll loop on the landing page carousel for a smoother continuous viewing experience.
- Refined the Contributors Sandbox with a fully responsive flat aesthetic and seamless light/dark mode theming.
- Added CMYK (Print) color mode support for both downloads and printing across Web and Electron apps.
- Web version now features a simulated CMYK gamut conversion for accurate print preview colors using canvas pixel manipulation.
- Web printing layout has been completely overhauled to match Electron's borderless template (zero margins, image stretches to fill the selected paper size).
- Added a new "Printer Settings" section to the User Profile (Electron only) with silent printing capabilities and a dedicated printer selection dropdown.
- Fixed a critical Electron crash related to Cloudflare Turnstile verification.
- Completely overhauled Electron's backend security by enforcing strict sandbox policies and dropping previous insecure renderer workarounds.
- Introduced a built-in local HTTP server proxy in Electron to seamlessly handle custom local frames with complete offline capabilities.
- Fixed the Electron forward navigation button so it remains disabled and greyed out until navigating backward creates a valid forward history entry.


## [0.0.1-alpha] - 2026-07-15 - Initial Project Release

### Changelogs
- We launched a brand new home page! It features a cool dark theme and two columns of photos that scroll endlessly up and down. As you scroll down the page, different sections smoothly slide into view.
- We built a full photo strip creator. You can open a design studio right in your browser, pick colors, adjust sizes, and see exactly what your photo strip will look like before you save it.
- You can now browse a huge, full-screen catalog of photo strip templates to find inspiration or a starting point for your own designs.
- We added a secure account system. You can sign up, log in, and even use your GitHub account to get in quickly. If you forget your password, the system will automatically email you a link to reset it.
- Every user gets their own personal profile page. It looks great in the dark theme and lets you easily keep track of all the templates you have created.
- Behind the scenes, we completely changed how the app stores information. Instead of running our own custom server, we now securely save all your designs and account information using a fast, reliable cloud database. This makes the app much faster and less likely to break.
- We created a hidden dashboard for ourselves so we can monitor the app. It lets us see how many people are visiting and makes sure everything is running smoothly without any errors.
- Removed herobrine from appearing on the screen.

# Cookie Policy

**Last Updated:** December 28, 2026

This Cookie Policy explains how **iBooth** uses cookies and similar technologies, including local storage and session storage, on the website, web app, and desktop app.

Related documents: [Privacy Policy](/privacy), [Terms of Service](/terms), [Security Policy](/security), and [License](/license).

## 1. What cookies and local storage are

Cookies are small text files stored by your browser. Local storage and session storage keep data on your device and are not sent with every request. iBooth mainly uses local storage to keep the app working and to remember your choices.

## 2. What we use

### Strictly necessary

These are required for core features:

*   Sign-in session tokens for your account (`ibooth-auth-cookie`, kept in local storage on the web)
*   Security and bot protection, including Cloudflare Turnstile on sign-in and registration
*   Records needed to complete authentication callbacks

On the desktop app, sign-in tokens are kept in an encrypted local vault when the operating system secure storage is available. They are not stored as ordinary website cookies.

### Preferences

These remember choices you make:

*   Language (`ibooth-language`)
*   Theme (`photobooth-desktop-theme`)
*   Cookie consent answer (`ibooth-cookie-consent`)
*   Tutorial progress (`ibooth-tutorial-v1`)
*   Your last known display name, used as a fallback creator label (`lastKnownName`)

### Local app data

*   The template you are currently using or editing (`photobooth-desktop-template`)
*   Basic details of your current booth session, such as the session ID and template name (`photobooth-desktop-session`)

Session photos themselves are held in memory and are not saved in local storage.

### Desktop app data

The desktop app also stores:

*   Printer, camera, and export settings (`photobooth-printer-settings`, `photobooth-camera-settings`, `photobooth-export-settings`)
*   A hashed settings PIN and its length (`ibooth-settings-pin-hash`, `ibooth-settings-pin-length`)
*   The update version you dismissed (`ibooth-dismissed-update-version`)
*   Local templates, imported frame images, and the print counter in the app data folder

### Analytics

The website uses Vercel Analytics to understand aggregated, privacy-friendly usage. Analytics loads on the website after you accept cookies in the consent dialog. If you decline, analytics stays off for that browser.

Template usage events described in the [Privacy Policy](/privacy) are recorded separately when you use a cloud template.

The desktop app never asks for cookie acceptance. Downloading and installing iBooth Desktop is that acceptance.

## 3. Third-party services

Some storage is set by services that help run iBooth:

*   **Supabase** for authentication and cloud templates
*   **Cloudflare** for bot protection and temporary photo-share storage
*   **Cloudinary** when template images are loaded
*   **Vercel** for hosting and analytics
*   **Google** if you sign in with Google
*   **GitHub** for contributor avatars, desktop downloads, and update checks

These providers handle data under their own policies.

## 4. Web and desktop differences

*   **Website and web app:** The cookie dialog is shown until you accept or decline. Session data stays in browser local storage. Analytics loads only after you accept.
*   **Desktop app:** No cookie dialog is shown. Downloading the app is the acceptance. Session data stays in local app data and the encrypted auth vault. Analytics is not required for offline booth use.

## 5. Managing your choices

On the website you can accept or decline cookies in the dialog. To change your answer later, clear the site data for iBooth in your browser and the dialog will appear again.

Clearing storage signs you out and removes remembered preferences and any template draft in that browser. Declining cookies keeps website analytics off and stores that choice in this browser. Strictly necessary storage, preferences, and local app data continue to work.

On the desktop app you can sign out, delete local templates, reset the print counter, or remove the app data folder. Clearing the encrypted vault signs you out of the cloud account on that computer.

## 6. Changes

We may update this Cookie Policy from time to time. The new version will be posted on this page with a revised "Last Updated" date.

## 7. Contact

Questions about cookies: [support@arwndoprtma.space](mailto:support@arwndoprtma.space)

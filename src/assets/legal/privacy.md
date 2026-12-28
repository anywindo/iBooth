# Privacy Policy

**Last Updated:** December 28, 2026

This Privacy Policy explains how **iBooth** ("we," "our," or "us") handles information when you use the iBooth website, the iBooth web app, and the iBooth desktop app for macOS, Windows, and Linux.

Related documents: [Terms of Service](/terms), [Cookie Policy](/cookies), [Security Policy](/security), and [License](/license).

## 1. Who we are

iBooth is a free, open-source photobooth application. The service is operated by the iBooth maintainer at [arwndoprtma.space](https://arwndoprtma.space). Questions and privacy requests can be sent to [support@arwndoprtma.space](mailto:support@arwndoprtma.space).

## 2. Scope

This policy covers:

*   The public website at `ibooth.arwndoprtma.space`, including the template hub, creator directory, and blog
*   The browser photobooth, template catalog, editor, and account pages
*   The installed desktop app
*   Temporary photo-share download pages

iBooth Kiosk is a separate self-service product and is not covered by this policy. If a venue uses kiosk software, the booth operator is responsible for guest notices on that device.

## 3. Information we collect

### Account information

If you create an account or sign in with email or Google, we process:

*   Email address
*   Display name
*   Authentication identifiers and session tokens
*   Profile details you choose to save

Google sign-in is handled by Google and Supabase. We receive the account details needed to create or restore your iBooth session, such as your email address and name. If no display name is set, iBooth uses the name from your Google account or the part of your email address before the `@`. You can change your display name, email address, and password from your profile.

We may send emails to confirm your account, reset your password, or confirm a change of email address.

### Camera access

The booth asks for permission to use your camera. iBooth uses video only and does not record audio. While the camera is on, the booth keeps a few seconds of recent frames in memory so it can create short live clips. Camera access stops when you leave the booth.

### Photos and session media

When you use the booth, iBooth may process:

*   Camera captures
*   Photos you upload into booth slots
*   Finished photo strips, individual photos, GIFs, and short live videos
*   Template frames, logos, and editor images you upload

On both web and desktop, capture, looks, composition, and automatic frame slot detection happen on your device. Session photos are held in memory and are not uploaded unless you create a share link in the desktop app. Printing and exporting save or send the photos only where you choose on your own device.

### Templates and community activity

If you save a template to the cloud, we store the template name, description, tags, theme, color style, frame image, slot layout, and related metadata. Cloud templates are public. Your display name is shown with them in the catalog, on template pages, in the creator directory, and in the contributors section of the Info page. These public pages may be indexed by search engines.

Signed-in users can like or rate templates. Likes and ratings are linked to your account, and the totals are shown publicly.

### Usage and telemetry

When a cloud template is opened in the booth, iBooth records that use and its time. iBooth may also record render, export, and print events with basic metadata such as render time, number of photo slots, export format, resolution, color mode, and number of copies. If you are signed in, these events are linked to your account ID.

This helps creators see how their templates are used. Telemetry does not include the photos taken during a session.

### Technical information

Hosting and security providers may process IP address, browser or app type, device information, and error data needed to deliver the service, prevent abuse, and keep accounts secure. Share-link upload requests are rate limited by IP address.

## 4. How we use information

We use information to:

*   Run the web and desktop apps
*   Capture, preview, print, export, and share photos you request
*   Keep you signed in
*   Store templates and account data you choose to keep in the cloud
*   Operate the template catalog, creator directory, likes, ratings, and creator stats
*   Protect forms and uploads from abuse
*   Understand website traffic when analytics is allowed
*   Respond to support, legal, and security requests

## 5. Local storage on web and desktop

The **web app** stores preferences, the template you are working on, and basic details of your current session in your browser.

The **desktop app** stores local templates, imported frame images, settings, and a print counter in the app's local data folder on your computer. The print counter only records how many sheets were printed and can be reset in Settings. Printing and video encoding may create temporary files on your computer. Camera capture, printing, and local export can work offline. Cloud catalog, accounts, and QR sharing need an internet connection.

Desktop sign-in tokens are stored in an encrypted local vault when the operating system secure storage is available. Logging out of the desktop app clears the local session on that computer.

A settings PIN, if you set one, is stored on that device as a hash.

## 6. Photo sharing links

In the desktop app, you can choose to share a session by QR code. iBooth then uploads the session's photo strip, individual photos, live videos, and GIF to Cloudflare R2, together with the template name and the time the link was created, and creates a download page.

Share links are meant to expire after **24 hours**. Anyone with the link can view or download that session while it is available. Share only with people you intend to receive the photos. Copies that someone downloads stay on their device after the link expires.

## 7. Service providers

We use trusted providers to run iBooth:

*   **Supabase** for accounts, database records, and serverless functions
*   **Cloudflare** for bot protection and temporary photo-share storage
*   **Cloudinary** for hosted template frame images
*   **Vercel** for website hosting and aggregated analytics
*   **Google** if you choose Google sign-in
*   **GitHub** for desktop downloads, update checks, and the public contributor list on the Info page

These providers process data under their own terms and privacy policies, and only as needed to provide their service to us.

## 8. When we share information

We do not sell your personal information or session photos. We share information only:

*   With the providers listed above
*   Publicly, when you save a template to the cloud with your display name
*   When you share a photo link
*   When required by law, or to protect users, the service, or our rights

## 9. Retention

*   Session photos in memory are cleared when you leave the session or close the app
*   Account data stays until you ask us to delete it or the account is removed
*   Cloud templates stay until you or we remove them
*   Likes, ratings, and template usage records stay while the related template or account exists
*   Local desktop files stay on your computer until you delete them or uninstall and clear the app data
*   Shared session files are intended to expire after 24 hours
*   Server logs and abuse-prevention records are kept only as long as needed for security and operations

## 10. Security

We use reasonable technical measures, including HTTPS, encrypted desktop session storage, local-only logout, and upload limits for shared sessions. No method of transmission or storage is completely secure. See the [Security Policy](/security) for how to report a vulnerability.

## 11. Cookies and similar technologies

The website uses cookies, local storage, and similar technologies for sign-in, preferences, consent, and analytics. The desktop app does not ask for cookie acceptance, because downloading the app is that acceptance. Details are in the [Cookie Policy](/cookies).

## 12. Children

iBooth is a general photobooth tool. If a child uses the booth, a parent, guardian, or event operator is responsible for consent and for deciding whether photos are printed or shared.

## 13. Event operators

If you run iBooth for other people, you are responsible for telling guests how photos are stored, printed, and shared, and for clearing a shared device between sessions.

## 14. Your rights

Depending on where you live, including under Indonesia's Personal Data Protection Law (UU No. 27 of 2022), you may have the right to access, correct, delete, or restrict certain personal data, and to withdraw consent where processing is based on consent.

You can update your profile details and delete your own templates in the app. To make another request, including deleting your account, email [support@arwndoprtma.space](mailto:support@arwndoprtma.space). We may need to verify that the request comes from the account holder. Local files on your own computer can also be deleted from the app or from the app data folder.

## 15. International processing

Our providers may process data in Indonesia and other countries where they operate. We use these services to provide iBooth and require them to protect the data they process for us.

## 16. Changes

We may update this Privacy Policy from time to time. The new version will be posted on this page with a revised "Last Updated" date.

## 17. Contact

Privacy questions: [support@arwndoprtma.space](mailto:support@arwndoprtma.space)

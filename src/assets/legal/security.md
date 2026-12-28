# Security Policy

**Last Updated:** December 28, 2026

This Security Policy explains how **iBooth** protects the website, web app, and desktop app, and how to report a vulnerability.

Related documents: [Privacy Policy](/privacy), [Terms of Service](/terms), [Cookie Policy](/cookies), and [License](/license).

## 1. Supported versions

Security updates are provided for the latest iBooth release.

*   The hosted website and web app: supported
*   Latest `0.1.x` desktop release: supported
*   Older releases: not supported

## 2. How we protect the service

iBooth uses reasonable measures for a free, open-source photobooth, including:

*   HTTPS for the website and hosted APIs
*   A content security policy that limits which services the app can connect to
*   Database access rules so only the owner can change or delete a cloud template
*   Account authentication through Supabase, with optional Google sign-in
*   Bot protection on sign-in and registration
*   Encrypted local storage of desktop sign-in tokens when the operating system secure storage is available
*   Local-only logout, so signing out on one computer does not end sessions on your other devices
*   A sandboxed desktop app window with restricted access to your computer
*   A single-use, time-limited local callback for desktop Google sign-in
*   Limits on photo-share uploads, including file type, size, and request rate
*   Short-lived upload links for photo sharing
*   Server-issued share session IDs so an upload cannot overwrite someone else's session
*   A settings PIN hash on the desktop app, stored on that device, to keep guests out of settings during events

No online service is completely secure. Please use a unique password, keep your operating system updated, and sign out of iBooth on shared computers.

## 3. Your responsibilities

*   Keep account credentials private
*   Download the desktop app only from the official download page or GitHub Releases
*   Install the latest desktop release when an update is available
*   Protect local photo files on shared or event computers
*   Share download links only with intended recipients
*   Review camera and printer permissions requested by the web or desktop app
*   Report suspected account misuse to [support@arwndoprtma.space](mailto:support@arwndoprtma.space)

## 4. Reporting a vulnerability

Please do **not** open a public GitHub issue for a security problem.

Report it privately:

1. Email [support@arwndoprtma.space](mailto:support@arwndoprtma.space)
2. Or use GitHub private vulnerability reporting on [github.com/anywindo/iBooth](https://github.com/anywindo/iBooth/security)

Include a clear description, steps to reproduce, the affected web or desktop version, and the potential impact. Do not include other people's photos or account data in the report.

We will acknowledge the report as quickly as we can and work on a fix for supported versions.

## 5. Safe harbor

If you research iBooth in good faith, avoid privacy violations, service disruption, and data destruction, and give us a reasonable time to fix the issue before public disclosure, we will not pursue action against you for that research.

## 6. Out of scope

Please do not report issues that only affect third-party services such as Supabase, Cloudflare, Cloudinary, Vercel, Google, or GitHub to us. Report those to the provider. Automated scans that disrupt the service and social engineering of users or maintainers are not allowed.

## 7. Contact

Security reports: [support@arwndoprtma.space](mailto:support@arwndoprtma.space)

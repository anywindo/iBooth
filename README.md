<div align="center">
  <img src="https://raw.githubusercontent.com/anywindo/iBooth/refs/heads/main/public/logo.png" width="256" alt="iBooth Logo" />
  <!-- <h1>iBooth</h1> -->
  <p><b>A modern, open-source desktop photobooth software built for creators and events.</b></p>
  
  [![Made with React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](#)
  [![Made with Electron](https://img.shields.io/badge/Electron-191970?style=for-the-badge&logo=Electron&logoColor=white)](#)
  [![Vite](https://img.shields.io/badge/vite-%23646CFF.svg?style=for-the-badge&logo=vite&logoColor=white)](#)
</div>

---

## ✨ Features

iBooth combines a live camera capture booth, a visual template editor, and native hardware integration into a single, cohesive desktop application.

* 📸 **Live Capture Booth**: Responsive, full-screen camera booth with countdowns, shutter effects, Vice LUT & customizable Duo Tone filters, and optional Live Strip MP4 / Loop GIF captures.
* 🎨 **Visual Template Editor**: Drag-and-drop photo slots with rulers/guides, rotation controls, AI-assisted auto slot detection, and custom photostrip design inside the app.
* 🖨️ **Instant Hardware Printing**: Native OS printer integration (macOS, Windows, Linux/CUPS) with silent multi-copy printing, CMYK gamut conversion, and built-in Test Print & Test Camera tools.
* ☁️ **Cloud Sync, QR Sharing & Catalog**: Secure auth via Supabase & Cloudflare Turnstile (including Google OAuth), community template catalog with likes & ratings, and QR code photo sharing.
* ⚙️ **Apple HIG-Style Settings & PIN Lock**: Organized split-view settings for Hardware & Export and Security with saved default camera, printer options, and PIN protection.
* 🌗 **Bilingual & Dynamic Themes**: Indonesian (`id`) and English (`en`) localization with Dark and Light mode support, plus mobile portrait UI support on the web.

## 🚀 Download & Install

You don't need to build from source to use iBooth! Pre-built installers are available for macOS, Windows, and Linux.

1. Go to the [**Releases**](https://github.com/anywindo/iBooth/releases/) page.
2. Download the installer for your operating system:
   - **macOS (Apple Silicon)**: `iBooth-x.x.x-mac-arm64.dmg`
   - **macOS (Intel)**: `iBooth-x.x.x-mac-x64.dmg`
   - **Windows (64-bit)**: `iBooth-x.x.x-win-x64.exe`
   - **Windows (ARM64)**: `iBooth-x.x.x-win-arm64.exe`
   - **Linux (x64 AppImage)**: `iBooth-x.x.x-linux-x86_64.AppImage`
   - **Linux (x64 .deb)**: `iBooth-x.x.x-linux-amd64.deb`
   - **Linux (ARM64 AppImage)**: `iBooth-x.x.x-linux-arm64.AppImage`
   - **Linux (ARM64 .deb)**: `iBooth-x.x.x-linux-arm64.deb`
3. Run the installer and launch iBooth.

### macOS: "App is damaged" or "Unidentified Developer"

Because iBooth is currently distributed without Apple notarization, macOS may prevent it from opening.

#### Method 1 (Recommended)

1. Open **System Settings → Privacy & Security**.
2. Scroll down to the **Security** section.
3. Click **Open Anyway** next to the blocked iBooth message.
4. Confirm by clicking **Open**.

Alternatively, after downloading:

1. Right-click **iBooth.app**.
2. Select **Open**.
3. Click **Open** in the confirmation dialog.

#### Method 2 (Terminal)

If the app is still blocked, remove the quarantine attribute:

```bash
sudo xattr -rd com.apple.quarantine "/Applications/iBooth.app"
```

If macOS reports that the app is damaged or the signature is invalid, apply an ad-hoc signature:

```bash
sudo codesign \
  --force \
  --deep \
  --sign - \
  "/Applications/iBooth.app"
```

Then launch the app again.

> **Note**
> These commands only modify the local copy on your Mac. They do **not** require an Apple Developer account or certificate.

### Linux: Installing & Troubleshooting

#### Installing the `.deb` package (Ubuntu / Debian / Raspberry Pi OS)
```bash
sudo apt install ./iBooth-x.x.x-linux-*.deb
# Launch from the app menu, or via terminal:
iBooth
```

To uninstall an older version:
```bash
sudo apt remove ibooth
```

#### Running the `.AppImage`
```bash
chmod +x iBooth-x.x.x-linux-*.AppImage
./iBooth-x.x.x-linux-*.AppImage
```

> **Note**
> On newer Ubuntu releases (24.04+) with stricter AppArmor / FUSE defaults:
> - If an AppImage mentions missing FUSE, install `sudo apt install libfuse2t64` (or run with `--appimage-extract-and-run`).
> - If Chromium reports a sandbox error, launch with `--no-sandbox`.

---
## 🛠️ Local Development

Want to contribute or build your own version of iBooth? The project is built with **React 19**, **Vite**, and **Electron**.

### Prerequisites
* Node.js (v22+ recommended)
* Git

### Setup
```bash
# 1. Clone the repository
git clone https://github.com/anywindo/iBooth.git
cd iBooth

# 2. Install dependencies
npm install

# 3. Start the development servers
# Terminal 1: Run the web interface (Vite)
npm run dev

# Terminal 2: Run the Electron desktop app wrapping Vite
npm run electron:dev
```

### Packaging for Release
We use `electron-builder` to compile macOS, Windows, and Linux binaries.
```bash
# Build for macOS (DMG, ZIP)
npm run electron:dist:mac

# Build for Windows (NSIS EXE)
npm run electron:dist:win

# Build for Linux (AppImage, deb)
npm run electron:dist:linux
```

## 📂 Architecture

iBooth's architecture isolates the frontend UI from the desktop operating system context for security and performance.

* `src/` - The React frontend application.
  * `src/screens/` - Major views (Landing, Products, Info, Download, Catalog, Editor, Booth, Preview, Profile, Share).
  * `src/components/` - Reusable UI components, including Apple HIG settings primitives (`src/components/ui/HigSettings.jsx`).
  * `src/core/` - Canvas rendering engine (`canvas-renderer.js`), state store, and constants.
  * `src/locales/` - Indonesian (`id`) and English (`en`) translations.
* `electron/` - Desktop backend processes.
  * `electron/main/` - Electron main process and window management.
  * `electron/preload/` - Context isolation IPC bridge.
  * `electron/services/` - Native system integrations (printer, media encoder, sync).
* `build/icons/` - Standard Linux hicolor icon sizes (`16x16`–`512x512`).
* `electron-builder.yml` - Packaging and auto-update configuration.

## 📄 License & Credits

* iBooth is licensed under the [GNU Affero General Public License v3.0 (AGPL-3.0)](LICENSE).
* Copyright (c) 2026 Arwindo Sendy Pratama.
* See the [Contributors](https://github.com/anywindo/iBooth/graphs/contributors) page for the wonderful people helping build this project.

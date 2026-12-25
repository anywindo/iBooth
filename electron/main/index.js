import { app, BrowserWindow, shell, ipcMain, Menu, nativeTheme, net } from 'electron';
import { join, extname, resolve as resolvePath, sep as pathSep } from 'path';
import http from 'http';
import fs from 'fs';
import os from 'os';
import crypto from 'crypto';
import { electronApp, optimizer, is } from '@electron-toolkit/utils';
import { initStorage, listTemplates, saveTemplate, deleteTemplate, importFrame, getPendingDashSync, syncManagedTemplates } from '../services/fileStorage.js';
import { printImage, convertToCmyk, getPrinterOptions } from '../services/printer.js';
import { getSyncState, saveSyncState } from '../services/sync.js';
import {
  getKioskState,
  saveKioskState,
  incrementPrintCount,
  getAuthItem,
  setAuthItem,
  removeAuthItem,
  clearAuthVaultIfNotRemembered,
  dashApiRequest,
} from '../services/kiosk.js';
import { isFfmpegAvailable, encodeLiveStripMp4, encodeLoopGif, uploadToPresignedUrl } from '../services/mediaEncoder.js';

import icon from '../../build/icon.png?asset';
import logoDark from '../../src/assets/ibootlogo-cw.png?asset';
import logoLight from '../../src/assets/ibootlogo-cb.png?asset';

let localServerPort = 0;
let activeMainWindow = null;
let isKioskMode = false;

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const win = activeMainWindow || BrowserWindow.getAllWindows()[0];
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });
}

const OAUTH_NONCE_TTL_MS = 10 * 60 * 1000;
let pendingOAuthNonce = null;
let pendingOAuthNonceExpiresAt = 0;

function createOAuthCallbackNonce() {
  pendingOAuthNonce = crypto.randomBytes(32).toString('hex');
  pendingOAuthNonceExpiresAt = Date.now() + OAUTH_NONCE_TTL_MS;
  return pendingOAuthNonce;
}

function isValidOAuthNonce(candidate) {
  if (
    !pendingOAuthNonce ||
    Date.now() > pendingOAuthNonceExpiresAt ||
    typeof candidate !== 'string' ||
    candidate.length !== pendingOAuthNonce.length
  ) {
    return false;
  }
  try {
    return crypto.timingSafeEqual(
      Buffer.from(candidate, 'utf8'),
      Buffer.from(pendingOAuthNonce, 'utf8')
    );
  } catch {
    return false;
  }
}

function getAllowedLocalMediaDirs() {
  const userData = app.getPath('userData');
  return [
    resolvePath(userData, 'templates'),
    resolvePath(userData, 'sessions'),
  ];
}

function isPathInsideDir(targetRealPath, dirPath) {
  let dirRealPath;
  try {
    dirRealPath = fs.realpathSync(dirPath);
  } catch {
    dirRealPath = resolvePath(dirPath);
  }
  return targetRealPath === dirRealPath || targetRealPath.startsWith(dirRealPath + pathSep);
}

function getAllowedRendererOrigin() {
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    try {
      return new URL(process.env['ELECTRON_RENDERER_URL']).origin;
    } catch {
      return null;
    }
  }
  return `http://127.0.0.1:${localServerPort}`;
}

function applyKioskMode(win, enabled) {
  if (!win || win.isDestroyed()) return false;
  isKioskMode = Boolean(enabled);

  if (isKioskMode) {
    if (win.isMinimized()) win.restore();
    win.setMinimizable(false);
    win.setClosable(false);
    win.setAlwaysOnTop(true, 'screen-saver');
    if (process.platform === 'darwin') {
      win.setWindowButtonVisibility(false);
      win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    }
    win.setFullScreen(true);
    win.setKiosk(true);
    win.focus();
  } else {
    win.setKiosk(false);
    win.setFullScreen(false);
    win.setAlwaysOnTop(false);
    if (process.platform === 'darwin') {
      win.setVisibleOnAllWorkspaces(false);
      win.setWindowButtonVisibility(true);
    }
    win.setMinimizable(true);
    win.setClosable(true);
  }

  return isKioskMode;
}

const GITHUB_RELEASES_API = 'https://api.github.com/repos/anywindo/iBooth/releases/latest';
const GITHUB_RELEASES_URL = 'https://github.com/anywindo/iBooth/releases';
const UPDATE_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

const updateState = {
  status: 'idle',
  version: null,
  url: GITHUB_RELEASES_URL,
  error: null
};
let updateCheckTimer = null;

function parseVersion(value) {
  const match = String(value || '').trim().match(/^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
  if (!match) return null;
  return [Number(match[1] || 0), Number(match[2] || 0), Number(match[3] || 0)];
}

function isNewerVersion(latest, current) {
  const a = parseVersion(latest);
  const b = parseVersion(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return false;
}

function getUpdateSnapshot() {
  return {
    ...updateState,
    currentVersion: app.getVersion()
  };
}

function sendUpdateAvailable() {
  if (activeMainWindow && !activeMainWindow.isDestroyed()) {
    activeMainWindow.webContents.send('update-available', getUpdateSnapshot());
  }
}

async function checkForAppUpdate() {
  updateState.status = 'checking';
  updateState.error = null;
  try {
    const response = await net.fetch(GITHUB_RELEASES_API, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'iBooth'
      }
    });
    if (!response.ok) {
      throw new Error(`GitHub API returned ${response.status}`);
    }
    const release = await response.json();
    if (!release || release.draft || release.prerelease) {
      updateState.status = 'up-to-date';
      return getUpdateSnapshot();
    }
    const latestVersion = String(release.tag_name || '').replace(/^v/i, '');
    const releaseUrl = typeof release.html_url === 'string' && release.html_url.startsWith('https://')
      ? release.html_url
      : GITHUB_RELEASES_URL;
    if (latestVersion && isNewerVersion(latestVersion, app.getVersion())) {
      updateState.status = 'available';
      updateState.version = latestVersion;
      updateState.url = releaseUrl;
      sendUpdateAvailable();
    } else {
      updateState.status = 'up-to-date';
    }
  } catch (err) {
    updateState.status = 'error';
    updateState.error = err?.message || 'Update check failed';
  }
  return getUpdateSnapshot();
}

function renderAuthCallbackHtml(nonce) {
  const safeNonce = JSON.stringify(String(nonce || ''));
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>iBooth Sign In</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0a0a0a; color: #f5f5f5; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }
    .card { text-align: center; padding: 32px 36px; border-radius: 16px; background: #161616; border: 1px solid #2a2a2a; max-width: 380px; }
    h1 { font-size: 18px; margin: 0 0 8px; }
    p { font-size: 14px; color: #a3a3a3; margin: 0; }
  </style>
</head>
<body>
  <div class="card">
    <h1 id="title">Completing sign-in...</h1>
    <p id="desc">Returning to iBooth.</p>
  </div>
  <script>
    (async () => {
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const queryParams = new URLSearchParams(window.location.search.replace(/^\\?/, ''));
      const payload = {
        nonce: ${safeNonce},
        access_token: hashParams.get('access_token') || queryParams.get('access_token'),
        refresh_token: hashParams.get('refresh_token') || queryParams.get('refresh_token'),
        code: queryParams.get('code') || hashParams.get('code'),
        error: hashParams.get('error') || queryParams.get('error'),
        error_description: hashParams.get('error_description') || queryParams.get('error_description')
      };
      try {
        const resp = await fetch('/auth/callback/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!resp.ok) {
          throw new Error('Callback rejected');
        }
        if (payload.error) {
          document.getElementById('title').textContent = 'Sign-in failed';
          document.getElementById('desc').textContent = payload.error_description || payload.error;
        } else {
          document.getElementById('title').textContent = 'Signed in!';
          document.getElementById('desc').textContent = 'You can close this tab and return to iBooth.';
          setTimeout(() => window.close(), 1200);
        }
      } catch (err) {
        document.getElementById('title').textContent = 'Could not reach iBooth';
        document.getElementById('desc').textContent = 'Please return to the iBooth app and try again.';
      }
    })();
  </script>
</body>
</html>`;
}

function startLocalServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      try {
        const expectedHost = `127.0.0.1:${localServerPort}`;
        if (!localServerPort || req.headers.host !== expectedHost) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }

        const parsedUrl = new URL(req.url, `http://${expectedHost}`);

        // Handle OAuth callback from external browser
        if (parsedUrl.pathname === '/auth/callback' && req.method === 'GET') {
          const nonce = parsedUrl.searchParams.get('nonce') || '';
          if (!isValidOAuthNonce(nonce)) {
            res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Invalid or expired sign-in session. Please retry from iBooth.');
            return;
          }
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(renderAuthCallbackHtml(nonce));
          return;
        }

        if (parsedUrl.pathname === '/auth/callback/token' && req.method === 'POST') {
          const origin = req.headers.origin;
          if (origin && origin !== `http://${expectedHost}`) {
            res.writeHead(403, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Forbidden origin' }));
            return;
          }
          let rawBody = '';
          let tooLarge = false;
          req.on('data', (chunk) => {
            rawBody += chunk;
            if (rawBody.length > 65536) {
              tooLarge = true;
              req.destroy();
            }
          });
          req.on('end', () => {
            if (tooLarge) {
              res.writeHead(413);
              res.end('Payload too large');
              return;
            }
            try {
              const payload = JSON.parse(rawBody || '{}');
              if (!isValidOAuthNonce(payload?.nonce)) {
                res.writeHead(403, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: 'Invalid or expired OAuth nonce' }));
                return;
              }
              // Consume nonce immediately (single-use)
              pendingOAuthNonce = null;
              pendingOAuthNonceExpiresAt = 0;

              const { nonce: _discarded, ...authPayload } = payload;
              if (activeMainWindow && !activeMainWindow.isDestroyed()) {
                activeMainWindow.webContents.send('auth:callback', authPayload);
                if (activeMainWindow.isMinimized()) activeMainWindow.restore();
                activeMainWindow.show();
                activeMainWindow.focus();
              }
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ ok: true }));
            } catch {
              res.writeHead(400, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ error: 'Invalid JSON' }));
            }
          });
          return;
        }
        
        // Handle local media securely without file:// (restricted to app media dirs)
        if (parsedUrl.pathname === '/local-media' && req.method === 'GET') {
          const filePath = parsedUrl.searchParams.get('path');
          if (!filePath || !fs.existsSync(filePath)) {
            res.writeHead(404);
            res.end('Not found');
            return;
          }

          let realPath;
          try {
            realPath = fs.realpathSync(filePath);
          } catch {
            res.writeHead(404);
            res.end('Not found');
            return;
          }

          const allowedDirs = getAllowedLocalMediaDirs();
          if (!allowedDirs.some((dir) => isPathInsideDir(realPath, dir))) {
            res.writeHead(403);
            res.end('Forbidden');
            return;
          }

          const ext = extname(realPath).toLowerCase();
          const mimeTypes = {
            '.png': 'image/png',
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.gif': 'image/gif',
            '.svg': 'image/svg+xml',
            '.webp': 'image/webp'
          };
          if (!mimeTypes[ext]) {
            res.writeHead(403);
            res.end('Forbidden file type');
            return;
          }

          const headers = {
            'Content-Type': mimeTypes[ext],
          };
          const reqOrigin = req.headers.origin;
          const allowedOrigin = getAllowedRendererOrigin();
          if (reqOrigin && allowedOrigin && reqOrigin === allowedOrigin) {
            headers['Access-Control-Allow-Origin'] = allowedOrigin;
            headers['Vary'] = 'Origin';
          }

          res.writeHead(200, headers);
          fs.createReadStream(realPath).pipe(res);
          return;
        }

        // Handle production static files (replaces file:// origin for Turnstile)
        if (!is.dev) {
          let reqPath = parsedUrl.pathname;
          if (reqPath === '/') reqPath = '/index.html';

          const rendererRoot = resolvePath(__dirname, '../renderer');
          let staticPath = resolvePath(rendererRoot, `.${reqPath}`);
          if (
            (!staticPath.startsWith(rendererRoot + pathSep) && staticPath !== rendererRoot) ||
            !fs.existsSync(staticPath) ||
            fs.statSync(staticPath).isDirectory()
          ) {
            staticPath = join(rendererRoot, 'index.html'); // SPA fallback
          }
          
          const ext = extname(staticPath).toLowerCase();
          const mimeTypes = {
            '.html': 'text/html',
            '.js': 'text/javascript',
            '.css': 'text/css',
            '.png': 'image/png',
            '.jpg': 'image/jpeg',
            '.svg': 'image/svg+xml',
            '.json': 'application/json',
            '.mp3': 'audio/mpeg',
            '.mp4': 'video/mp4'
          };
          res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'text/plain' });
          fs.createReadStream(staticPath).pipe(res);
          return;
        }

        res.writeHead(404);
        res.end();
      } catch (e) {
        res.writeHead(500);
        res.end(e.message);
      }
    });

    server.listen(0, '127.0.0.1', () => {
      localServerPort = server.address().port;
      resolve();
    });
  });
}

function createWindow() {
  const iconPath = icon;

  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    show: false,
    title: 'iBooth – Photobooth',
    ...(process.platform === 'darwin'
      ? {
          titleBarStyle: 'hiddenInset',
          trafficLightPosition: { x: 12, y: 12 }
        }
      : process.platform === 'win32'
        ? {
            titleBarStyle: 'hidden',
            autoHideMenuBar: true,
            titleBarOverlay: {
              color: '#00000000',
              symbolColor: '#0f172a',
              height: 52
            }
          }
        : {
            autoHideMenuBar: true
          }),
    backgroundColor: '#0a0a0a',
    icon: iconPath,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true, // Secure defaults enabled
      additionalArguments: [`--local-server-port=${localServerPort}`]
    }
  });

  mainWindow.on('ready-to-show', () => {
    mainWindow.show();
  });

  if (process.platform === 'win32') {
    mainWindow.setMenuBarVisibility(false);
    Menu.setApplicationMenu(null);
  }

  mainWindow.on('minimize', (event) => {
    if (isKioskMode) {
      event.preventDefault();
      mainWindow.restore();
      mainWindow.focus();
    }
  });

  mainWindow.on('leave-full-screen', () => {
    if (isKioskMode) {
      mainWindow.setFullScreen(true);
      mainWindow.setKiosk(true);
    }
  });

  mainWindow.on('close', (event) => {
    if (isKioskMode) {
      event.preventDefault();
    }
  });
  mainWindow.webContents.on('console-message', (event, level, message, line, sourceId) => {
    console.log(`[Renderer Console] ${message} (at ${sourceId}:${line})`);
  });

  // Open external links in the default browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https:') || url.startsWith('http:')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  // Load the renderer
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL']);
  } else {
    mainWindow.loadURL(`http://127.0.0.1:${localServerPort}`);
  }
  
  return mainWindow;
}

app.setName('iBooth');

app.whenReady().then(async () => {
  if (!gotSingleInstanceLock) return;
  await startLocalServer();
  // Set app user model id for Windows
  electronApp.setAppUserModelId('com.ibooth.app');

  if (process.platform === 'darwin') {
    app.dock.setIcon(icon);
  }

  // Default open or close DevTools by F12 in dev, ignore in production
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window);
  });

  function updateAboutPanel() {
    const isDark = nativeTheme.shouldUseDarkColors;
    app.setAboutPanelOptions({
      applicationName: 'iBooth',
      applicationVersion: app.getVersion(),
      version: 'Beta',
      copyright: '© 2026 iBooth Inc.\nPart of arwndoprtma.space',
      authors: ['iBooth Team'],
      website: 'https://arwndoprtma.space',
      iconPath: isDark ? logoDark : logoLight,
      credits: 'Created by the iBooth Open Source Community'
    });
  }

  nativeTheme.on('updated', updateAboutPanel);
  updateAboutPanel();

  initStorage();

  const mainWindow = createWindow();
  activeMainWindow = mainWindow;
  mainWindow.on('closed', () => {
    if (activeMainWindow === mainWindow) activeMainWindow = null;
  });

  // Update notification: check GitHub Releases for a newer version
  ipcMain.handle('updater:getState', () => getUpdateSnapshot());
  ipcMain.handle('updater:check', () => checkForAppUpdate());
  ipcMain.handle('updater:openRelease', () => {
    const url = typeof updateState.url === 'string' && updateState.url.startsWith('https://')
      ? updateState.url
      : GITHUB_RELEASES_URL;
    return shell.openExternal(url);
  });

  if (!is.dev) {
    mainWindow.webContents.once('did-finish-load', () => {
      checkForAppUpdate();
    });
    updateCheckTimer = setInterval(() => {
      checkForAppUpdate();
    }, UPDATE_CHECK_INTERVAL_MS);
  }

  // IPC Handlers
  ipcMain.handle('templates:list', () => listTemplates());
  ipcMain.handle('templates:save', (_, template) => saveTemplate(template));
  ipcMain.handle('templates:delete', (_, id) => deleteTemplate(id));
  ipcMain.handle('templates:importFrame', () => importFrame(mainWindow));
  ipcMain.handle('templates:getPendingSync', () => getPendingDashSync());
  ipcMain.handle('templates:syncManaged', (_, payload) => syncManagedTemplates(payload));
  
  ipcMain.handle('print', async (_, options) => {
    const needsDialog = !options?.silent;
    const shouldTemporarilyLower =
      needsDialog && isKioskMode && activeMainWindow && !activeMainWindow.isDestroyed();

    if (shouldTemporarilyLower) {
      activeMainWindow.setAlwaysOnTop(false);
    }

    try {
      return await printImage(options);
    } finally {
      if (shouldTemporarilyLower && isKioskMode && activeMainWindow && !activeMainWindow.isDestroyed()) {
        activeMainWindow.setAlwaysOnTop(true, 'screen-saver');
        activeMainWindow.focus();
      }
    }
  });
  ipcMain.handle('print:getPrinters', async () => {
    const win =
      activeMainWindow && !activeMainWindow.isDestroyed()
        ? activeMainWindow
        : BrowserWindow.getAllWindows()[0];
    const printers = win ? await win.webContents.getPrintersAsync() : [];
    const list = printers.map(p => ({ name: p.name, isDefault: p.isDefault }));
    list.push({ name: 'Save as PDF', isDefault: false });
    list.push({ name: 'Dummy Printer (Test)', isDefault: false });
    return list;
  });
  ipcMain.handle('print:getOptions', (_, deviceName) => getPrinterOptions(deviceName));
  ipcMain.handle('image:convertToCmyk', (_, dataUrl) => convertToCmyk(dataUrl));

  ipcMain.handle('sync:getState', () => getSyncState());
  ipcMain.handle('sync:saveState', (_, state) => saveSyncState(state));

  ipcMain.handle('kiosk:getState', () => getKioskState());
  ipcMain.handle('kiosk:saveState', (_, partial) => saveKioskState(partial));
  ipcMain.handle('kiosk:incrementPrintCount', (_, copies) => incrementPrintCount(copies));
  ipcMain.handle('kiosk:getAuthItem', (_, key) => getAuthItem(key));
  ipcMain.handle('kiosk:setAuthItem', (_, { key, value }) => setAuthItem(key, value));
  ipcMain.handle('kiosk:removeAuthItem', (_, key) => removeAuthItem(key));
  ipcMain.handle('kiosk:apiRequest', (_, payload) => dashApiRequest(payload));
  ipcMain.handle('kiosk:reload', () => {
    if (activeMainWindow && !activeMainWindow.isDestroyed()) {
      activeMainWindow.webContents.reloadIgnoringCache();
      return { ok: true };
    }
    return { ok: false };
  });
  ipcMain.handle('kiosk:restart', () => {
    setTimeout(() => {
      isKioskMode = false;
      if (is.dev) {
        const oldWin = activeMainWindow;
        const nextWin = createWindow();
        activeMainWindow = nextWin;
        nextWin.on('closed', () => {
          if (activeMainWindow === nextWin) {
            activeMainWindow = null;
          }
        });
        if (oldWin && !oldWin.isDestroyed()) {
          oldWin.destroy();
        }
      } else {
        app.relaunch();
        app.exit(0);
      }
    }, 150);
    return { ok: true };
  });
  ipcMain.handle('kiosk:getSystemTelemetry', () => {
    let diskFreeMb = null;
    try {
      const stat = fs.statfsSync(app.getPath('userData'));
      if (stat && typeof stat.bavail === 'number' && typeof stat.bsize === 'number') {
        diskFreeMb = Math.floor((stat.bavail * stat.bsize) / (1024 * 1024));
      }
    } catch {
      diskFreeMb = null;
    }
    return {
      appVersion: app.getVersion(),
      osPlatform: `${process.platform} (${os.arch()})`,
      uptimeSeconds: Math.floor(process.uptime()),
      diskFreeMb,
    };
  });

  ipcMain.handle('media:isFfmpegAvailable', () => isFfmpegAvailable());
  ipcMain.handle('media:encodeLiveStripMp4', (_, payload) => encodeLiveStripMp4(payload));
  ipcMain.handle('media:encodeLoopGif', (_, payload) => encodeLoopGif(payload));
  ipcMain.handle('media:uploadPresigned', (_, payload) => uploadToPresignedUrl(payload));

  ipcMain.handle('auth:openExternal', (_, url) => {
    if (typeof url === 'string' && (url.startsWith('https://') || url.startsWith('http://'))) {
      return shell.openExternal(url);
    }
    return false;
  });

  ipcMain.handle('auth:prepareOAuthCallback', () => {
    const nonce = createOAuthCallbackNonce();
    return {
      nonce,
      callbackUrl: `http://127.0.0.1:${localServerPort}/auth/callback?nonce=${encodeURIComponent(nonce)}`,
    };
  });

  ipcMain.handle('kiosk:set', (_, enabled) => {
    return applyKioskMode(activeMainWindow, Boolean(enabled));
  });
  ipcMain.handle('kiosk:get', () => isKioskMode);
  ipcMain.handle('kiosk:setAlwaysOnTop', (_, alwaysOnTop) => {
    if (!isKioskMode || !activeMainWindow || activeMainWindow.isDestroyed()) return false;
    if (alwaysOnTop) {
      activeMainWindow.setAlwaysOnTop(true, 'screen-saver');
    } else {
      activeMainWindow.setAlwaysOnTop(false);
    }
    return true;
  });

  ipcMain.handle('editor:setMenu', (_, isEditor) => {
    if (process.platform !== 'darwin') return;

    if (isEditor) {
      const template = [
        {
          label: app.name,
          submenu: [
            { role: 'about' },
            { type: 'separator' },
            { role: 'services' },
            { type: 'separator' },
            { role: 'hide' },
            { role: 'hideOthers' },
            { role: 'unhide' },
            { type: 'separator' },
            { role: 'quit' }
          ]
        },
        {
          label: 'File',
          submenu: [
            {
              label: 'New Template',
              click: () => mainWindow.webContents.send('editor:action', 'new-template')
            },
            { type: 'separator' },
            {
              label: 'Save Template',
              accelerator: 'CmdOrCtrl+S',
              click: () => mainWindow.webContents.send('editor:action', 'save-template')
            },
            { type: 'separator' },
            {
              label: 'Upload Frame...',
              click: () => mainWindow.webContents.send('editor:action', 'upload-frame')
            }
          ]
        },
        {
          label: 'Edit',
          submenu: [
            {
              label: 'Undo',
              accelerator: 'CmdOrCtrl+Z',
              click: () => mainWindow.webContents.send('editor:action', 'undo')
            },
            {
              label: 'Redo',
              accelerator: 'Shift+CmdOrCtrl+Z',
              click: () => mainWindow.webContents.send('editor:action', 'redo')
            },
            { type: 'separator' },
            { role: 'cut' },
            { role: 'copy' },
            { role: 'paste' },
            { role: 'selectAll' }
          ]
        },
        {
          label: 'View',
          submenu: [
            { role: 'reload' },
            { role: 'forceReload' },
            { role: 'toggleDevTools' },
            { type: 'separator' },
            { role: 'resetZoom' },
            { role: 'zoomIn' },
            { role: 'zoomOut' },
            { type: 'separator' },
            { role: 'togglefullscreen' }
          ]
        },
        {
          label: 'Window',
          submenu: [
            { role: 'minimize' },
            { role: 'zoom' },
            { type: 'separator' },
            { role: 'front' },
            { type: 'separator' },
            { role: 'window' }
          ]
        },
        {
          role: 'help',
          submenu: [
            {
              label: 'About iBooth',
              click: () => mainWindow.webContents.send('editor:action', 'about')
            }
          ]
        }
      ];
      const menu = Menu.buildFromTemplate(template);
      Menu.setApplicationMenu(menu);
    } else {
      // Revert to a basic menu when not in editor
      const template = [
        {
          label: app.name,
          submenu: [
            { role: 'about' },
            { type: 'separator' },
            { role: 'services' },
            { type: 'separator' },
            { role: 'hide' },
            { role: 'hideOthers' },
            { role: 'unhide' },
            { type: 'separator' },
            { role: 'quit' }
          ]
        },
        {
          label: 'Edit',
          submenu: [
            { role: 'undo' },
            { role: 'redo' },
            { type: 'separator' },
            { role: 'cut' },
            { role: 'copy' },
            { role: 'paste' },
            { role: 'selectAll' }
          ]
        },
        {
          label: 'View',
          submenu: [
            { role: 'reload' },
            { role: 'forceReload' },
            { role: 'toggleDevTools' },
            { type: 'separator' },
            { role: 'togglefullscreen' }
          ]
        },
        {
          label: 'Window',
          submenu: [
            { role: 'minimize' },
            { role: 'zoom' },
            { type: 'separator' },
            { role: 'front' },
            { type: 'separator' },
            { role: 'window' }
          ]
        },
        {
          role: 'help',
          submenu: [
            {
              label: 'About iBooth',
              click: () => mainWindow.webContents.send('editor:action', 'about')
            }
          ]
        }
      ];
      const menu = Menu.buildFromTemplate(template);
      Menu.setApplicationMenu(menu);
    }
  });

  app.on('activate', () => {
    // macOS: re-create window when dock icon is clicked and no windows are open
    if (BrowserWindow.getAllWindows().length === 0) {
      activeMainWindow = createWindow();
      activeMainWindow.on('closed', () => {
        activeMainWindow = null;
      });
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  clearAuthVaultIfNotRemembered();
  if (updateCheckTimer) {
    clearInterval(updateCheckTimer);
    updateCheckTimer = null;
  }
});

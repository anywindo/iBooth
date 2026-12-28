import { BrowserWindow, dialog, ipcMain, nativeImage, shell } from 'electron';
import { execFile } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import fs from 'fs';
import os from 'os';

let cachedSharp = undefined;
async function getSharp() {
  if (cachedSharp !== undefined) return cachedSharp;
  try {
    const mod = await import('sharp');
    cachedSharp = mod.default || mod;
  } catch (err) {
    console.warn('[Printer] Optional sharp module unavailable, falling back to nativeImage/RGB:', err?.message || err);
    cachedSharp = null;
  }
  return cachedSharp;
}

const execFileAsync = promisify(execFile);

const VIRTUAL_PRINTERS = new Set(['Save as PDF', 'Dummy Printer (Test)']);

function getPpdPath(deviceName) {
  if (!deviceName || typeof deviceName !== 'string') return null;
  // Prevent path traversal; CUPS queue names map directly to <queue>.ppd
  const safeName = path.basename(deviceName.trim());
  if (!safeName || safeName !== deviceName.trim()) return null;
  const dir = process.platform === 'darwin' ? '/private/etc/cups/ppd' : '/etc/cups/ppd';
  return path.join(dir, `${safeName}.ppd`);
}

function readPpdMetadata(deviceName) {
  const labels = {}; // { [optionKey]: { [choiceValue]: humanLabel } }
  const paperDimensions = {}; // { [pageSizeValue]: { widthIn, heightIn } }
  const ppdPath = getPpdPath(deviceName);
  if (!ppdPath) return { labels, paperDimensions };

  try {
    if (!fs.existsSync(ppdPath)) return { labels, paperDimensions };
    const content = fs.readFileSync(ppdPath, 'utf8');
    const lines = content.split(/\r?\n/);

    for (const line of lines) {
      // Match choice labels like: *BRMediaType Glossy/Glossy Paper: "..."
      const choiceMatch = line.match(/^\*([A-Za-z0-9_-]+)\s+([^\s/:]+)\/([^:]+):/);
      if (choiceMatch) {
        const [, key, value, rawLabel] = choiceMatch;
        if (!labels[key]) labels[key] = {};
        if (!labels[key][value]) {
          labels[key][value] = rawLabel.trim();
        }
      }

      // Match paper dimensions in PostScript points (72 pt = 1 in):
      // *PaperDimension 4x6.Fullbleed/Photo (Borderless): "288 432"
      const dimMatch = line.match(/^\*PaperDimension\s+([^\s/:]+)(?:\/[^:]+)?:\s*"(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)"/);
      if (dimMatch) {
        const [, sizeKey, wPt, hPt] = dimMatch;
        const widthIn = parseFloat(wPt) / 72;
        const heightIn = parseFloat(hPt) / 72;
        if (widthIn > 0 && heightIn > 0) {
          paperDimensions[sizeKey] = { widthIn, heightIn };
        }
      }
    }
  } catch {
    // Ignore PPD read errors; lpoptions alone still provides raw values
  }

  return { labels, paperDimensions };
}

/**
 * Query all driver-supported options for a printer via CUPS `lpoptions -p <name> -l`.
 * Returns an array of { key, label, defaultValue, choices: [{ value, label }] }.
 */
export async function getPrinterOptions(deviceName) {
  const trimmed = typeof deviceName === 'string' ? deviceName.trim() : '';
  if (!trimmed || VIRTUAL_PRINTERS.has(trimmed)) return [];
  if (process.platform !== 'darwin' && process.platform !== 'linux') return [];

  try {
    const { stdout } = await execFileAsync('lpoptions', ['-p', trimmed, '-l'], { timeout: 5000 });
    const { labels: ppdLabels } = readPpdMetadata(trimmed);
    const result = [];

    for (const rawLine of stdout.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) continue;
      const colonIdx = line.indexOf(':');
      if (colonIdx === -1) continue;

      const left = line.slice(0, colonIdx).trim();
      const right = line.slice(colonIdx + 1).trim();
      if (!left || !right) continue;

      const slashIdx = left.indexOf('/');
      const key = (slashIdx === -1 ? left : left.slice(0, slashIdx)).trim();
      const label = (slashIdx === -1 ? left : left.slice(slashIdx + 1)).trim();
      if (!key) continue;

      let defaultValue = '';
      const choices = [];
      for (const token of right.split(/\s+/)) {
        if (!token) continue;
        const isDefault = token.startsWith('*');
        const value = isDefault ? token.slice(1) : token;
        if (!value) continue;
        if (isDefault) defaultValue = value;

        const ppdLabel = ppdLabels[key]?.[value];
        let choiceLabel = value;
        if (ppdLabel && ppdLabel.toLowerCase() !== value.toLowerCase()) {
          choiceLabel = key === 'PageSize' ? `${ppdLabel} (${value})` : ppdLabel;
        }
        choices.push({ value, label: choiceLabel });
      }

      if (choices.length > 0) {
        result.push({ key, label, defaultValue, choices });
      }
    }

    return result;
  } catch (err) {
    console.warn(`[Printer] Failed to query options for "${trimmed}":`, err?.message || err);
    return [];
  }
}

async function find4x6MediaOption(deviceName) {
  const options = await getPrinterOptions(deviceName);
  const pageSize = options.find((opt) => /^PageSize$/i.test(opt.key));
  if (!pageSize) return null;

  const values = pageSize.choices.map((c) => c.value);
  const exactFullbleed = values.find((o) => /^4x6\.fullbleed$/i.test(o));
  if (exactFullbleed) return exactFullbleed;

  const any4x6Borderless = values.find((o) =>
    /(4x6|101\.6.*152\.4|na_index-4x6).*(fullbleed|borderless)/i.test(o)
  );
  if (any4x6Borderless) return any4x6Borderless;

  const exact4x6 = values.find((o) => /^4x6$/i.test(o));
  if (exact4x6) return exact4x6;

  const any4x6 = values.find((o) => /^(4x6|na_index-4x6)/i.test(o));
  if (any4x6) return any4x6;

  return null;
}

async function printPdfWithMacLp(pdfBuffer, { deviceName, isLandscape, printerOptions = {} }) {
  const tempPath = path.join(os.tmpdir(), `ibooth-print-${Date.now()}.pdf`);
  fs.writeFileSync(tempPath, pdfBuffer);
  try {
    const args = [];
    if (deviceName) {
      args.push('-d', deviceName);
    }
    args.push('-t', 'iBooth Print');

    const safeOptions = printerOptions && typeof printerOptions === 'object' ? printerOptions : {};
    const explicitPageSize =
      typeof safeOptions.PageSize === 'string' && safeOptions.PageSize.trim()
        ? safeOptions.PageSize.trim()
        : null;

    const media = explicitPageSize || (await find4x6MediaOption(deviceName));
    if (media) {
      args.push('-o', `media=${media}`);
    }

    let hasExplicitOrientation = false;
    for (const [rawKey, rawVal] of Object.entries(safeOptions)) {
      const key = typeof rawKey === 'string' ? rawKey.trim() : '';
      const val = typeof rawVal === 'string' ? rawVal.trim() : '';
      if (!key || !val) continue;
      if (key === 'PageSize' || key === 'media') continue;
      if (/orientation/i.test(key)) hasExplicitOrientation = true;
      args.push('-o', `${key}=${val}`);
    }

    if (isLandscape && !hasExplicitOrientation) {
      args.push('-o', 'orientation-requested=4');
    }
    args.push('-o', 'fit-to-page');
    args.push(tempPath);

    await execFileAsync('lp', args, { timeout: 15000 });
  } finally {
    try {
      fs.unlinkSync(tempPath);
    } catch {
      // ignore cleanup errors
    }
  }
}

function createHiddenPrintWindow(imagePath, copies, onSuccess, onError) {
  const printWindow = new BrowserWindow({
    show: false,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      webSecurity: false
    }
  });

  printWindow.loadFile(path.join(__dirname, '../../electron/print-template.html'));

  const readyHandler = () => {
    onSuccess(printWindow);
    ipcMain.removeListener('print-ready', readyHandler);
    ipcMain.removeListener('print-error', errorHandler);
  };

  const errorHandler = () => {
    onError(new Error('Failed to load image for printing'));
    ipcMain.removeListener('print-ready', readyHandler);
    ipcMain.removeListener('print-error', errorHandler);
    printWindow.close();
  };

  ipcMain.on('print-ready', readyHandler);
  ipcMain.on('print-error', errorHandler);

  printWindow.webContents.on('did-finish-load', () => {
    printWindow.webContents.send('print-init', { imagePath, copies });
  });

  return printWindow;
}

/**
 * Convert an RGB image (base64 data URL) to CMYK-adjusted PNG.
 * Uses sharp to convert to CMYK colour space and back to sRGB,
 * which applies gamut mapping so printed colours are more accurate.
 */
export async function convertToCmyk(dataUrl) {
  const sharp = await getSharp();
  if (!sharp) {
    return dataUrl;
  }

  const base64Data = dataUrl.replace(/^data:image\/\w+;base64,/, '');
  const inputBuffer = Buffer.from(base64Data, 'base64');

  const cmykBuffer = await sharp(inputBuffer)
    .toColourspace('cmyk')
    .png()
    .toBuffer();

  return `data:image/png;base64,${cmykBuffer.toString('base64')}`;
}

export async function printImage({ imagePath, copies = 1, silent = false, deviceName = '', printerOptions = {}, colorMode = 'rgb' }) {
  // Mock printing if Dummy Printer (Test) is selected
  if (deviceName === 'Dummy Printer (Test)') {
    console.log(`[Printer Mock] Printing ${copies} copies silently to Dummy Printer (Test)`);
    try {
      const base64Data = imagePath.replace(/^data:image\/\w+;base64,/, '');
      const buffer = Buffer.from(base64Data, 'base64');
      const tempPath = path.join(os.tmpdir(), `ibooth-dummy-print-${Date.now()}.png`);
      fs.writeFileSync(tempPath, buffer);
      shell.openPath(tempPath);
    } catch (e) {
      console.error('[Printer Mock] Failed to write and open mock print file:', e);
    }
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve(true);
      }, 1000);
    });
  }

  // Only apply the CMYK gamut pass when the export colour mode asks for it
  const printImagePath = colorMode === 'cmyk' ? await convertToCmyk(imagePath) : imagePath;

  const normalizedCopies = Math.max(1, Math.floor(Number(copies) || 1));

  return new Promise((resolve, reject) => {
    createHiddenPrintWindow(printImagePath, normalizedCopies, async (printWindow) => {
      try {
        const trimmedDeviceName = typeof deviceName === 'string' ? deviceName.trim() : '';

        const base64Data = imagePath.replace(/^data:image\/\w+;base64,/, '');
        const imgBuffer = Buffer.from(base64Data, 'base64');
        const sharp = await getSharp();
        let width = 0;
        let height = 0;
        if (sharp) {
          const meta = await sharp(imgBuffer).metadata();
          width = meta.width || 0;
          height = meta.height || 0;
        } else {
          const size = nativeImage.createFromBuffer(imgBuffer).getSize();
          width = size.width || 0;
          height = size.height || 0;
        }
        const isLandscape = width > height;

        if (trimmedDeviceName === 'Save as PDF') {
          const pdfBuffer = await printWindow.webContents.printToPDF({
            printBackground: true,
            margins: { top: 0, bottom: 0, left: 0, right: 0 },
            pageSize: isLandscape ? { width: 6, height: 4 } : { width: 4, height: 6 },
          });
          if (!printWindow.isDestroyed()) printWindow.close();
          const tempPath = path.join(os.tmpdir(), `ibooth-print-${Date.now()}.pdf`);
          fs.writeFileSync(tempPath, pdfBuffer);
          await shell.openPath(tempPath);
          resolve(true);
          return;
        }

        if (trimmedDeviceName) {
          const printers = await printWindow.webContents.getPrintersAsync();
          const matched = printers.find((p) => p.name === trimmedDeviceName);
          if (!matched) {
            if (!printWindow.isDestroyed()) printWindow.close();
            reject(new Error(`Printer "${trimmedDeviceName}" is not available. Please check your printer settings.`));
            return;
          }
        }

        // On macOS silent printing, Chromium's webContents.print() injects incompatible
        // CUPS options (e.g. Resolution=72dpi, media=A4, vendor color flags) that cause
        // drivers like Brother CUPS to hang at "Connected to printer". Rendering a clean
        // borderless PDF and submitting via native `lp` matches macOS Preview's path.
        if (process.platform === 'darwin' && Boolean(silent)) {
          let pdfPageSize = isLandscape ? { width: 6, height: 4 } : { width: 4, height: 6 };
          const selectedPageSize =
            printerOptions && typeof printerOptions.PageSize === 'string'
              ? printerOptions.PageSize.trim()
              : '';
          if (selectedPageSize && trimmedDeviceName) {
            const { paperDimensions } = readPpdMetadata(trimmedDeviceName);
            const dim = paperDimensions[selectedPageSize];
            if (dim) {
              const shortSide = Math.min(dim.widthIn, dim.heightIn);
              const longSide = Math.max(dim.widthIn, dim.heightIn);
              pdfPageSize = isLandscape
                ? { width: longSide, height: shortSide }
                : { width: shortSide, height: longSide };
            }
          }

          const pdfBuffer = await printWindow.webContents.printToPDF({
            printBackground: true,
            margins: { top: 0, bottom: 0, left: 0, right: 0 },
            pageSize: pdfPageSize,
          });
          if (!printWindow.isDestroyed()) printWindow.close();
          await printPdfWithMacLp(pdfBuffer, {
            deviceName: trimmedDeviceName,
            isLandscape,
            printerOptions,
          });
          resolve(true);
          return;
        }

        const printOptions = {
          silent: Boolean(silent),
          printBackground: true,
          color: true,
          margins: { marginType: 'none' },
          pageSize: isLandscape
            ? { width: 152400, height: 101600 }
            : { width: 101600, height: 152400 },
          // Multi-copy pagination is handled in print-template.html because
          // Electron/Chromium ignores printOptions.copies on macOS and some drivers.
          copies: 1,
        };
        if (trimmedDeviceName) {
          printOptions.deviceName = trimmedDeviceName;
        }
        if (!printOptions.silent) {
          printWindow.setAlwaysOnTop(true, 'screen-saver');
          printWindow.focus();
        }
        printWindow.webContents.print(printOptions, (success, failureReason) => {
          if (!printWindow.isDestroyed()) printWindow.close();
          if (!success) {
            reject(new Error(`Print failed: ${failureReason}`));
          } else {
            resolve(true);
          }
        });
      } catch (err) {
        if (!printWindow.isDestroyed()) printWindow.close();
        reject(err);
      }
    }, reject);
  });
}

import fs from 'fs';
import path from 'path';
import { app } from 'electron';

const VIRTUAL_PRINTERS = new Set(['Save as PDF', 'Dummy Printer (Test)']);

function getCounterPath() {
  return path.join(app.getPath('userData'), 'print-counter.json');
}

export function getPrintCount() {
  try {
    const parsed = JSON.parse(fs.readFileSync(getCounterPath(), 'utf8'));
    const count = Math.floor(Number(parsed?.count));
    return Number.isFinite(count) && count > 0 ? count : 0;
  } catch {
    return 0;
  }
}

function writePrintCount(count) {
  try {
    fs.writeFileSync(getCounterPath(), JSON.stringify({ count }, null, 2));
  } catch (error) {
    console.error('Failed to save print counter', error);
  }
  return count;
}

export function recordPrintJob({ copies = 1, deviceName = '' } = {}) {
  const name = typeof deviceName === 'string' ? deviceName.trim() : '';
  const current = getPrintCount();
  if (VIRTUAL_PRINTERS.has(name)) return current;
  const sheets = Math.max(1, Math.floor(Number(copies) || 1));
  return writePrintCount(current + sheets);
}

export function resetPrintCount() {
  return writePrintCount(0);
}

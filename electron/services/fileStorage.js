import { app, dialog } from 'electron';
import fs from 'fs';
import path from 'path';

let userDataPath = '';

export function initStorage() {
  userDataPath = app.getPath('userData');
  const dirs = [
    'templates',
    'templates/frames',
    'sessions',
    'sessions/photos',
    'sync'
  ];

  dirs.forEach(dir => {
    const fullPath = path.join(userDataPath, dir);
    if (!fs.existsSync(fullPath)) {
      fs.mkdirSync(fullPath, { recursive: true });
    }
  });

  // Initialize templates index if it doesn't exist
  const templatesIndex = path.join(userDataPath, 'templates/index.json');
  if (!fs.existsSync(templatesIndex)) {
    fs.writeFileSync(templatesIndex, JSON.stringify([]));
  }

  // Initialize sessions index if it doesn't exist
  const sessionsIndex = path.join(userDataPath, 'sessions/index.json');
  if (!fs.existsSync(sessionsIndex)) {
    fs.writeFileSync(sessionsIndex, JSON.stringify([]));
  }
}

export function listTemplates() {
  const templatesIndex = path.join(userDataPath, 'templates/index.json');
  try {
    const data = fs.readFileSync(templatesIndex, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Failed to list templates', error);
    return [];
  }
}

export async function saveTemplate(template) {
  const templatesIndex = path.join(userDataPath, 'templates/index.json');
  let templates = [];
  try {
    const data = fs.readFileSync(templatesIndex, 'utf8');
    templates = JSON.parse(data);
  } catch (error) {
    // Ignore, use empty array
  }

  const existingIndex = templates.findIndex(t => t.id === template.id);
  if (existingIndex >= 0) {
    templates[existingIndex] = { ...templates[existingIndex], ...template, updated_at: new Date().toISOString() };
  } else {
    templates.push({ ...template, updated_at: new Date().toISOString() });
  }

  fs.writeFileSync(templatesIndex, JSON.stringify(templates, null, 2));
  return template;
}

export async function deleteTemplate(id) {
  const templatesIndex = path.join(userDataPath, 'templates/index.json');
  let templates = [];
  try {
    const data = fs.readFileSync(templatesIndex, 'utf8');
    templates = JSON.parse(data);
  } catch (error) {
    // Ignore
  }

  templates = templates.filter(t => t.id !== id);
  fs.writeFileSync(templatesIndex, JSON.stringify(templates, null, 2));
  
  // Try to delete associated frame if exists locally, but we don't track the filename precisely here yet 
  // unless it's a file:// URL. We can just leave it for now or implement cleanup later.
  return true;
}

export async function importFrame(window) {
  const result = await dialog.showOpenDialog(window, {
    title: 'Import Frame',
    filters: [
      { name: 'Images', extensions: ['png', 'jpg', 'jpeg'] }
    ],
    properties: ['openFile']
  });

  if (result.canceled || result.filePaths.length === 0) {
    return null;
  }

  const sourcePath = result.filePaths[0];
  const ext = path.extname(sourcePath);
  const fileName = `frame_${Date.now()}${ext}`;
  const destPath = path.join(userDataPath, 'templates/frames', fileName);

  fs.copyFileSync(sourcePath, destPath);
  return destPath;
}

export async function syncManagedTemplates(payload = {}) {
  const incoming = Array.isArray(payload?.templates) ? payload.templates : [];
  const replaceManaged = payload?.replaceManaged !== false;
  const templatesIndex = path.join(userDataPath, 'templates/index.json');
  const framesDir = path.join(userDataPath, 'templates/frames');

  let existing = [];
  try {
    const data = fs.readFileSync(templatesIndex, 'utf8');
    const parsed = JSON.parse(data);
    if (Array.isArray(parsed)) existing = parsed;
  } catch {
    existing = [];
  }

  const existingById = new Map(existing.map((t) => [t.id, t]));
  const keptFrameFiles = new Set();
  const syncedManaged = [];

  for (const rawTpl of incoming) {
    if (!rawTpl || typeof rawTpl !== 'object' || !rawTpl.id) continue;
    const safeId = String(rawTpl.id).replace(/[^a-zA-Z0-9_-]/g, '_');
    const prev = existingById.get(rawTpl.id);
    let localFramePath = rawTpl.frameImage || '';

    if (
      typeof rawTpl.frameImage === 'string' &&
      (rawTpl.frameImage.startsWith('https://') ||
        rawTpl.frameImage.startsWith('http://'))
    ) {
      let ext = '.webp';
      try {
        const parsedUrl = new URL(rawTpl.frameImage);
        const urlExt = path.extname(parsedUrl.pathname).toLowerCase();
        if (['.png', '.webp', '.jpg', '.jpeg'].includes(urlExt)) {
          ext = urlExt;
        }
      } catch {
        // default .webp
      }

      const fileName = `dash_${safeId}${ext}`;
      const destPath = path.join(framesDir, fileName);
      const needsDownload =
        !fs.existsSync(destPath) ||
        !prev ||
        prev.remoteFrameUrl !== rawTpl.frameImage ||
        prev.updated_at !== rawTpl.updated_at;

      if (needsDownload) {
        try {
          const res = await fetch(rawTpl.frameImage);
          if (res.ok) {
            const arrBuf = await res.arrayBuffer();
            fs.writeFileSync(destPath, Buffer.from(arrBuf));
          }
        } catch (err) {
          console.warn(
            '[fileStorage] Failed to cache managed frame:',
            rawTpl.id,
            err?.message || err
          );
        }
      }

      if (fs.existsSync(destPath)) {
        localFramePath = destPath;
        keptFrameFiles.add(fileName);
      }
    }

    syncedManaged.push({
      ...rawTpl,
      owner_id: 'local',
      managedByDash: true,
      remoteFrameUrl: rawTpl.frameImage || null,
      frameImage: localFramePath,
    });
  }

  const manualTemplates = replaceManaged
    ? existing.filter((t) => !t?.managedByDash)
    : existing.filter(
        (t) =>
          !t?.managedByDash &&
          !syncedManaged.some((incomingTpl) => incomingTpl.id === t.id)
      );

  const merged = [...syncedManaged, ...manualTemplates];
  fs.writeFileSync(templatesIndex, JSON.stringify(merged, null, 2));

  try {
    const files = fs.readdirSync(framesDir);
    for (const f of files) {
      if (f.startsWith('dash_') && !keptFrameFiles.has(f)) {
        fs.unlinkSync(path.join(framesDir, f));
      }
    }
  } catch {
    // Ignore cleanup errors
  }

  return { ok: true, count: syncedManaged.length, templates: merged };
}

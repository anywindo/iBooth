import { app, dialog } from 'electron';
import crypto from 'crypto';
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

const MAX_SYNC_FRAME_BYTES = 10 * 1024 * 1024;

function readTemplatesIndex() {
  const templatesIndex = path.join(userDataPath, 'templates/index.json');
  try {
    const data = fs.readFileSync(templatesIndex, 'utf8');
    const parsed = JSON.parse(data);
    if (!Array.isArray(parsed)) return [];
    let repaired = false;
    const normalized = parsed.map((t) => {
      if (t && typeof t === 'object' && (typeof t.id !== 'string' || !t.id.trim())) {
        repaired = true;
        return { ...t, id: crypto.randomUUID() };
      }
      return t;
    });
    if (repaired) {
      fs.writeFileSync(templatesIndex, JSON.stringify(normalized, null, 2));
    }
    return normalized;
  } catch {
    return [];
  }
}

function writeTemplatesIndex(templates) {
  const templatesIndex = path.join(userDataPath, 'templates/index.json');
  fs.writeFileSync(templatesIndex, JSON.stringify(templates, null, 2));
}

function readDeletedIds() {
  const deletedFile = path.join(userDataPath, 'templates/deleted_ids.json');
  try {
    const data = fs.readFileSync(deletedFile, 'utf8');
    const parsed = JSON.parse(data);
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string' && id.trim()) : [];
  } catch {
    return [];
  }
}

function writeDeletedIds(ids) {
  const deletedFile = path.join(userDataPath, 'templates/deleted_ids.json');
  const unique = Array.from(new Set(ids.filter((id) => typeof id === 'string' && id.trim())));
  fs.writeFileSync(deletedFile, JSON.stringify(unique, null, 2));
}

function resolveFrameForDashPush(tpl) {
  const rawFrame = typeof tpl?.frameImage === 'string' ? tpl.frameImage.trim() : '';
  if (!rawFrame) return '';
  if (
    rawFrame.startsWith('data:image/') ||
    rawFrame.startsWith('https://') ||
    rawFrame.startsWith('http://')
  ) {
    return rawFrame;
  }

  let localPath = rawFrame;
  if (localPath.startsWith('file://')) {
    localPath = localPath.replace(/^file:\/\//, '');
  }

  if (tpl?.remoteFrameUrl && path.basename(localPath).startsWith('dash_')) {
    return tpl.remoteFrameUrl;
  }

  try {
    if (!fs.existsSync(localPath)) {
      return tpl?.remoteFrameUrl || '';
    }
    const stat = fs.statSync(localPath);
    if (stat.size > MAX_SYNC_FRAME_BYTES) {
      return '';
    }
    const ext = path.extname(localPath).toLowerCase();
    const mime =
      ext === '.png'
        ? 'image/png'
        : ext === '.jpg' || ext === '.jpeg'
          ? 'image/jpeg'
          : ext === '.webp'
            ? 'image/webp'
            : null;
    if (!mime) return '';
    const b64 = fs.readFileSync(localPath).toString('base64');
    return `data:${mime};base64,${b64}`;
  } catch {
    return tpl?.remoteFrameUrl || '';
  }
}

export function listTemplates() {
  try {
    return readTemplatesIndex();
  } catch (error) {
    console.error('Failed to list templates', error);
    return [];
  }
}

export async function saveTemplate(template) {
  const templates = readTemplatesIndex();
  const normalizedId =
    !template.id || template.id === 'default-template'
      ? crypto.randomUUID()
      : template.id;
  const existingIndex = templates.findIndex((t) => t.id === normalizedId);
  const existing = existingIndex >= 0 ? templates[existingIndex] : null;
  const nowIso = new Date().toISOString();

  const savedRecord = {
    ...(existing || {}),
    ...template,
    id: normalizedId,
    managedByDash:
      template.managedByDash !== undefined
        ? template.managedByDash
        : existing?.managedByDash ?? false,
    tenantTemplateId:
      template.tenantTemplateId !== undefined
        ? template.tenantTemplateId
        : existing?.tenantTemplateId,
    remoteFrameUrl:
      template.remoteFrameUrl !== undefined
        ? template.remoteFrameUrl
        : existing?.remoteFrameUrl,
    dashUpdatedAt:
      template.dashUpdatedAt !== undefined
        ? template.dashUpdatedAt
        : existing?.dashUpdatedAt,
    dirtyForDash: template.dirtyForDash === false ? false : true,
    updated_at: template.updated_at || nowIso,
  };

  if (existingIndex >= 0) {
    templates[existingIndex] = savedRecord;
  } else {
    templates.push(savedRecord);
  }

  writeTemplatesIndex(templates);

  const deletedIds = readDeletedIds();
  const idsToClear = new Set(
    [savedRecord.id, savedRecord.tenantTemplateId].filter(Boolean)
  );
  if (deletedIds.some((id) => idsToClear.has(id))) {
    writeDeletedIds(deletedIds.filter((id) => !idsToClear.has(id)));
  }

  return savedRecord;
}

export async function deleteTemplate(id) {
  const templates = readTemplatesIndex();
  const target = templates.find((t) => t.id === id);

  if (target && (target.managedByDash || target.tenantTemplateId)) {
    const remoteId = target.tenantTemplateId || target.id;
    const deletedIds = readDeletedIds();
    if (remoteId && !deletedIds.includes(remoteId)) {
      deletedIds.push(remoteId);
      writeDeletedIds(deletedIds);
    }
  }

  const remaining = templates.filter((t) => t.id !== id);
  writeTemplatesIndex(remaining);

  // Try to delete associated frame if exists locally, but we don't track the filename precisely here yet
  // unless it's a file:// URL. We can just leave it for now or implement cleanup later.
  return true;
}

export function getPendingDashSync() {
  const templates = readTemplatesIndex();
  const deletedIds = readDeletedIds();

  const upsertTemplates = templates
    .filter((t) => t && t.id && (!t.managedByDash || Boolean(t.dirtyForDash)))
    .map((t) => ({
      ...t,
      frameImage: resolveFrameForDashPush(t),
    }));

  return { upsertTemplates, deletedIds };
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
  const ackDeletedIds = Array.isArray(payload?.ackDeletedIds)
    ? payload.ackDeletedIds.filter((id) => typeof id === 'string')
    : [];
  const syncedLocalIds = Array.isArray(payload?.syncedLocalIds)
    ? payload.syncedLocalIds.filter((id) => typeof id === 'string')
    : [];

  const framesDir = path.join(userDataPath, 'templates/frames');

  if (ackDeletedIds.length > 0) {
    const ackSet = new Set(ackDeletedIds);
    const currentDeleted = readDeletedIds();
    writeDeletedIds(currentDeleted.filter((id) => !ackSet.has(id)));
  }

  const existing = readTemplatesIndex();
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
      layers: Array.isArray(rawTpl.layers) ? rawTpl.layers : [],
      owner_id: 'local',
      managedByDash: true,
      tenantTemplateId: rawTpl.id,
      dirtyForDash: false,
      dashUpdatedAt: rawTpl.updated_at || null,
      remoteFrameUrl: rawTpl.frameImage || null,
      frameImage: localFramePath,
    });
  }

  const incomingIdSet = new Set(syncedManaged.map((t) => t.id));
  const syncedLocalIdSet = new Set(syncedLocalIds);

  const manualTemplates = replaceManaged
    ? existing.filter(
        (t) =>
          t &&
          (!t.managedByDash || Boolean(t.dirtyForDash)) &&
          !syncedLocalIdSet.has(t.id) &&
          !incomingIdSet.has(t.id)
      )
    : existing.filter(
        (t) =>
          t &&
          !t.managedByDash &&
          !syncedLocalIdSet.has(t.id) &&
          !incomingIdSet.has(t.id)
      );

  const merged = [...syncedManaged, ...manualTemplates];
  writeTemplatesIndex(merged);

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

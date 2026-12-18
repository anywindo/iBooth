import { CANVAS_PRESETS } from '../../core/constants.js';

export const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function readImageSize(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = reject;
    image.src = src;
  });
}

export function findBestPresetForFrame(frameSize) {
  const frameRatio = frameSize.width / frameSize.height;
  return CANVAS_PRESETS
    .map((preset) => {
      const presetRatio = preset.width / preset.height;
      const ratioScore = Math.abs(frameRatio - presetRatio);
      const dimensionScore =
        Math.abs(frameSize.width - preset.width) / preset.width +
        Math.abs(frameSize.height - preset.height) / preset.height;
      return { preset, score: ratioScore + dimensionScore * 0.08 };
    })
    .sort((a, b) => a.score - b.score)[0].preset;
}

/**
 * Snap a moving slot rect to canvas edges/center, sibling slot edges/centers, and user guides.
 * Returns adjusted { x, y } and active alignment guides ({ orientation: 'v'|'h', pos }).
 */
export function computeSnapResult(movingRect, otherSlots, canvasWidth, canvasHeight, userGuides = [], threshold = 6) {
  const candidateX = [0, canvasWidth / 2, canvasWidth];
  const candidateY = [0, canvasHeight / 2, canvasHeight];

  for (const s of otherSlots) {
    candidateX.push(s.x, s.x + s.width / 2, s.x + s.width);
    candidateY.push(s.y, s.y + s.height / 2, s.y + s.height);
  }

  for (const g of userGuides) {
    if (g.orientation === 'v') candidateX.push(g.pos);
    else if (g.orientation === 'h') candidateY.push(g.pos);
  }

  let bestX = { dist: threshold + 1, delta: 0, pos: null };
  const xAnchors = [
    { val: movingRect.x },
    { val: movingRect.x + movingRect.width / 2 },
    { val: movingRect.x + movingRect.width }
  ];

  for (const anchor of xAnchors) {
    for (const target of candidateX) {
      const dist = Math.abs(target - anchor.val);
      if (dist <= threshold && dist < bestX.dist) {
        bestX = { dist, delta: target - anchor.val, pos: target };
      }
    }
  }

  let bestY = { dist: threshold + 1, delta: 0, pos: null };
  const yAnchors = [
    { val: movingRect.y },
    { val: movingRect.y + movingRect.height / 2 },
    { val: movingRect.y + movingRect.height }
  ];

  for (const anchor of yAnchors) {
    for (const target of candidateY) {
      const dist = Math.abs(target - anchor.val);
      if (dist <= threshold && dist < bestY.dist) {
        bestY = { dist, delta: target - anchor.val, pos: target };
      }
    }
  }

  const nextX = clamp(movingRect.x + bestX.delta, 0, canvasWidth - movingRect.width);
  const nextY = clamp(movingRect.y + bestY.delta, 0, canvasHeight - movingRect.height);

  const guides = [];
  if (bestX.pos !== null) {
    guides.push({ orientation: 'v', pos: bestX.pos });
  }
  if (bestY.pos !== null) {
    guides.push({ orientation: 'h', pos: bestY.pos });
  }

  return { x: nextX, y: nextY, guides };
}

export const LAYOUT_PRESETS = [
  { id: '1x3', label: '1×3', cols: 1, rows: 3 },
  { id: '1x4', label: '1×4', cols: 1, rows: 4 },
  { id: '2x2', label: '2×2', cols: 2, rows: 2 },
  { id: '2x3', label: '2×3', cols: 2, rows: 3 },
  { id: '2x4', label: '2×4', cols: 2, rows: 4 }
];

export function generateGridLayoutSlots(cols, rows, canvasWidth, canvasHeight, margin = 48, gap = 24, uidFn, radius = 0) {
  const safeMargin = clamp(Number(margin) || 0, 0, Math.floor(Math.min(canvasWidth, canvasHeight) / 3));
  const safeGap = clamp(Number(gap) || 0, 0, 200);
  const safeRadius = clamp(Number(radius) || 0, 0, 160);
  const slotWidth = Math.max(60, Math.floor((canvasWidth - safeMargin * 2 - safeGap * (cols - 1)) / cols));
  const slotHeight = Math.max(60, Math.floor((canvasHeight - safeMargin * 2 - safeGap * (rows - 1)) / rows));

  const coords = [];
  if (cols === 2 && rows >= 3) {
    // Classic 2-column strip ordering: left column top-to-bottom, then right column top-to-bottom
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        coords.push({ c, r });
      }
    }
  } else {
    // Row-major ordering
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        coords.push({ c, r });
      }
    }
  }

  return coords.map(({ c, r }, index) => ({
    id: uidFn(),
    name: `Slot ${index + 1}`,
    x: clamp(safeMargin + c * (slotWidth + safeGap), 0, canvasWidth - 60),
    y: clamp(safeMargin + r * (slotHeight + safeGap), 0, canvasHeight - 60),
    width: Math.min(slotWidth, canvasWidth),
    height: Math.min(slotHeight, canvasHeight),
    rotation: 0,
    radius: safeRadius,
    fit: 'cover'
  }));
}

export function distributeSlotsEvenly(slots, axis) {
  if (!slots || slots.length < 3) return slots;

  const posKey = axis === 'h' ? 'x' : 'y';
  const sizeKey = axis === 'h' ? 'width' : 'height';

  const indexed = slots.map((slot, idx) => ({ idx, slot }))
    .sort((a, b) => a.slot[posKey] - b.slot[posKey]);

  const firstStart = indexed[0].slot[posKey];
  const lastEnd = indexed[indexed.length - 1].slot[posKey] + indexed[indexed.length - 1].slot[sizeKey];
  const totalItemSize = indexed.reduce((sum, item) => sum + item.slot[sizeKey], 0);
  const gap = (lastEnd - firstStart - totalItemSize) / (indexed.length - 1);

  const next = [...slots];
  let cursor = firstStart + indexed[0].slot[sizeKey] + gap;
  for (let i = 1; i < indexed.length - 1; i++) {
    const { idx, slot } = indexed[i];
    next[idx] = { ...slot, [posKey]: Math.round(cursor) };
    cursor += slot[sizeKey] + gap;
  }

  return next;
}

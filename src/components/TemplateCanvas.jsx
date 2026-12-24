import React, { useRef, useEffect } from 'react';

// Canvas drawing utilities
function drawBaseFrame(template, context) {
  const width = template.width;
  const height = template.height;
  context.fillStyle = "#fbfbf7";
  context.fillRect(0, 0, width, height);
  const gradient = context.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "#f7faf8");
  gradient.addColorStop(1, "#dfe8e5");
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);
  context.fillStyle = "rgba(15, 118, 110, 0.10)";
  context.beginPath();
  context.arc(width / 2, Math.min(290, height * 0.2), Math.min(width, height) * 0.28, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "rgba(15, 118, 110, 0.22)";
  context.lineWidth = 2;
  context.strokeRect(28, 28, width - 56, height - 56);
}

async function drawFrameOverlay(template, context) {
  if (template.frameImage) {
    try {
      const image = await loadImage(getLocalMediaUrl(template.frameImage));
      context.drawImage(image, 0, 0, template.width, template.height);
    } catch {
      return;
    }
  }
}

function drawTemplateTitle(template, context) {
  context.fillStyle = "#31524e";
  context.font = "800 28px Inter, sans-serif";
  context.textAlign = "center";
  context.fillText(template.name, template.width / 2, template.height - 56);
}

function drawActiveSlot(context, slot) {
  const cx = slot.x + slot.width / 2;
  const cy = slot.y + slot.height / 2;
  context.save();
  context.translate(cx, cy);
  context.rotate((slot.rotation * Math.PI) / 180);
  context.strokeStyle = "#c2410c";
  context.lineWidth = 8;
  roundedRect(context, -slot.width / 2 - 6, -slot.height / 2 - 6, slot.width + 12, slot.height + 12, slot.radius + 8);
  context.stroke();
  context.restore();
}

function roundedRect(context, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + width, y, x + width, y + height, r);
  context.arcTo(x + width, y + height, x, y + height, r);
  context.arcTo(x, y + height, x, y, r);
  context.arcTo(x, y, x + width, y, r);
  context.closePath();
}

function drawFittedImage(context, image, x, y, width, height, fit, mirror) {
  const imageRatio = image.width / image.height;
  const boxRatio = width / height;
  let drawWidth = width;
  let drawHeight = height;
  if ((fit === "cover" && imageRatio > boxRatio) || (fit === "contain" && imageRatio < boxRatio)) {
    drawWidth = height * imageRatio;
  } else {
    drawHeight = width / imageRatio;
  }
  const dx = x + (width - drawWidth) / 2;
  const dy = y + (height - drawHeight) / 2;
  context.save();
  if (mirror) {
    context.translate(x + width, y);
    context.scale(-1, 1);
    context.drawImage(image, width - dx - drawWidth, dy - y, drawWidth, drawHeight);
  } else {
    context.drawImage(image, dx, dy, drawWidth, drawHeight);
  }
  context.restore();
}

import { getLocalMediaUrl } from '../core/platform';

function loadImage(src) {
  return new Promise((resolve, reject) => {
    // If the image is coming from the backend's storage, proxy it through Vite
    // to avoid CORS errors when crossOrigin = "anonymous" is set.
    if (src && src.includes('localhost:8000/storage')) {
      src = src.replace(/https?:\/\/localhost:8000\/storage/, '/storage');
    }
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

export async function loadTemplateFrameImage(template) {
  if (!template?.frameImage) return null;
  try {
    return await loadImage(getLocalMediaUrl(template.frameImage));
  } catch {
    return null;
  }
}

function drawSlotHighlight(context, slot, { strokeStyle, fillStyle = null, lineWidth = 8, lineDash = [] }) {
  const cx = slot.x + slot.width / 2;
  const cy = slot.y + slot.height / 2;
  context.save();
  context.translate(cx, cy);
  context.rotate((slot.rotation * Math.PI) / 180);
  if (fillStyle) {
    roundedRect(context, -slot.width / 2, -slot.height / 2, slot.width, slot.height, slot.radius);
    context.fillStyle = fillStyle;
    context.fill();
  }
  context.strokeStyle = strokeStyle;
  context.lineWidth = lineWidth;
  context.setLineDash(lineDash);
  roundedRect(context, -slot.width / 2 - 6, -slot.height / 2 - 6, slot.width + 12, slot.height + 12, slot.radius + 8);
  context.stroke();
  context.restore();
}

function drawDragGhost(context, image, slot, point, template) {
  const maxDim = Math.min(template.width, template.height) * 0.42;
  const baseWidth = Math.max(80, Math.min(slot.width * 0.72, maxDim));
  const aspect = slot.height / Math.max(1, slot.width);
  const ghostWidth = baseWidth;
  const ghostHeight = Math.max(60, Math.min(baseWidth * aspect, maxDim * 1.2));
  const x = point.x - ghostWidth / 2;
  const y = point.y - ghostHeight / 2;

  context.save();
  context.globalAlpha = 0.92;
  context.shadowColor = "rgba(15, 23, 42, 0.35)";
  context.shadowBlur = 24;
  context.shadowOffsetY = 10;
  roundedRect(context, x, y, ghostWidth, ghostHeight, 14);
  context.fillStyle = "#ffffff";
  context.fill();

  context.shadowColor = "transparent";
  context.save();
  roundedRect(context, x + 4, y + 4, ghostWidth - 8, ghostHeight - 8, 10);
  context.clip();
  drawFittedImage(context, image, x + 4, y + 4, ghostWidth - 8, ghostHeight - 8, slot.fit || "cover", false);
  context.restore();

  context.strokeStyle = "#6d28d9";
  context.lineWidth = 4;
  roundedRect(context, x, y, ghostWidth, ghostHeight, 14);
  context.stroke();
  context.restore();
}

export function drawTemplateFrameSync(
  template,
  context,
  slotImages = [],
  frameImage = null,
  scale = 1,
  activeIndex = -1,
  dragState = null
) {
  if (!template || !context) return;

  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.clearRect(0, 0, template.width, template.height);
  drawBaseFrame(template, context);

  for (const [index, slot] of template.slots.entries()) {
    context.save();
    const cx = slot.x + slot.width / 2;
    const cy = slot.y + slot.height / 2;
    context.translate(cx, cy);
    context.rotate((slot.rotation * Math.PI) / 180);
    context.translate(-slot.width / 2, -slot.height / 2);
    roundedRect(context, 0, 0, slot.width, slot.height, slot.radius);
    context.clip();
    context.fillStyle = "#e9efed";
    context.fillRect(0, 0, slot.width, slot.height);
    context.strokeStyle = "#b7c3bf";
    context.lineWidth = 2;
    context.strokeRect(0, 0, slot.width, slot.height);

    const image = slotImages[index];
    if (image) {
      drawFittedImage(context, image, 0, 0, slot.width, slot.height, slot.fit, false);
      if (dragState && dragState.sourceIndex === index) {
        context.fillStyle = "rgba(15, 23, 42, 0.38)";
        context.fillRect(0, 0, slot.width, slot.height);
      }
    } else {
      context.fillStyle = "#47625d";
      context.font = "700 34px Inter, sans-serif";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(String(index + 1), slot.width / 2, slot.height / 2);
    }
    context.restore();
  }

  if (frameImage) {
    context.drawImage(frameImage, 0, 0, template.width, template.height);
  }

  if (activeIndex >= 0 && template.slots[activeIndex]) {
    drawActiveSlot(context, template.slots[activeIndex]);
  }

  if (dragState) {
    const sourceSlot = template.slots[dragState.sourceIndex];
    if (sourceSlot) {
      drawSlotHighlight(context, sourceSlot, {
        strokeStyle: "#64748b",
        lineWidth: 6,
        lineDash: [16, 12],
      });
    }
    if (
      dragState.targetIndex >= 0 &&
      dragState.targetIndex !== dragState.sourceIndex &&
      template.slots[dragState.targetIndex]
    ) {
      drawSlotHighlight(context, template.slots[dragState.targetIndex], {
        strokeStyle: "#6d28d9",
        fillStyle: "rgba(109, 40, 217, 0.22)",
        lineWidth: 9,
        lineDash: [18, 10],
      });
    }
    if (dragState.pointerPoint && sourceSlot && slotImages[dragState.sourceIndex]) {
      drawDragGhost(context, slotImages[dragState.sourceIndex], sourceSlot, dragState.pointerPoint, template);
    }
  }
}

export async function drawTemplateToCanvas(template, canvas, captures = [], activeIndex = -1, shouldCancel = null) {
  // Preload all capture images and the frame overlay in parallel before
  // touching the 2D context so concurrent/interleaved draws can never
  // corrupt canvas clip/transform state across await boundaries.
  const [loadedCaptures, frameImage] = await Promise.all([
    Promise.all(
      template.slots.map((_, index) =>
        captures[index] ? loadImage(captures[index]).catch(() => null) : Promise.resolve(null)
      )
    ),
    loadTemplateFrameImage(template),
  ]);

  if (shouldCancel && shouldCancel()) return null;

  const context = canvas.getContext("2d");
  if (!context) return null;

  drawTemplateFrameSync(template, context, loadedCaptures, frameImage, 1, activeIndex);
  return { slotImages: loadedCaptures, frameImage };
}

// React Component
const DRAG_THRESHOLD_PX = 6;

function pointInSlot(point, slot) {
  const cx = slot.x + slot.width / 2;
  const cy = slot.y + slot.height / 2;
  const angle = -(slot.rotation * Math.PI) / 180;
  const dx = point.x - cx;
  const dy = point.y - cy;
  const localX = dx * Math.cos(angle) - dy * Math.sin(angle) + slot.width / 2;
  const localY = dx * Math.sin(angle) + dy * Math.cos(angle) + slot.height / 2;
  return localX >= 0 && localX <= slot.width && localY >= 0 && localY <= slot.height;
}

export default function TemplateCanvas({
  template,
  captures = [],
  activeIndex = -1,
  className,
  style,
  onSlotClick,
  onSlotSwap
}) {
  const canvasRef = useRef(null);
  const assetsRef = useRef({ slotImages: [], frameImage: null });
  const dragRef = useRef(null);
  const suppressClickRef = useRef(false);
  const hoverCursorRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    if (canvasRef.current && template) {
      drawTemplateToCanvas(template, canvasRef.current, captures, activeIndex, () => cancelled)
        .then((assets) => {
          if (!cancelled && assets) {
            assetsRef.current = assets;
          }
        });
    }
    return () => {
      cancelled = true;
    };
  }, [template, captures, activeIndex]);

  if (!template) return null;

  function getCanvasPoint(event) {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: ((event.clientX - rect.left) / rect.width) * template.width,
      y: ((event.clientY - rect.top) / rect.height) * template.height,
    };
  }

  function findSlotAtPoint(point) {
    if (!point) return -1;
    return template.slots.findLastIndex((slot) => pointInSlot(point, slot));
  }

  function redrawWithDrag(dragState) {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!context) return;
    drawTemplateFrameSync(
      template,
      context,
      assetsRef.current.slotImages,
      assetsRef.current.frameImage,
      1,
      activeIndex,
      dragState
    );
  }

  function setCanvasCursor(cursorValue) {
    const canvas = canvasRef.current;
    if (!canvas || hoverCursorRef.current === cursorValue) return;
    hoverCursorRef.current = cursorValue;
    canvas.style.cursor = cursorValue;
  }

  function handlePointerDown(event) {
    if (!onSlotSwap) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const point = getCanvasPoint(event);
    const slotIndex = findSlotAtPoint(point);
    if (slotIndex < 0 || !captures[slotIndex]) return;

    suppressClickRef.current = false;
    dragRef.current = {
      pointerId: event.pointerId,
      fromIndex: slotIndex,
      targetIndex: slotIndex,
      startX: event.clientX,
      startY: event.clientY,
      isDragging: false,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function handlePointerMove(event) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      if (onSlotSwap) {
        const idx = findSlotAtPoint(getCanvasPoint(event));
        if (idx >= 0 && captures[idx]) setCanvasCursor("grab");
        else if (idx >= 0 && onSlotClick) setCanvasCursor("pointer");
        else setCanvasCursor("default");
      }
      return;
    }

    const distance = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY);
    if (!drag.isDragging && distance < DRAG_THRESHOLD_PX) return;

    drag.isDragging = true;
    const point = getCanvasPoint(event);
    const targetIndex = findSlotAtPoint(point);
    drag.targetIndex = targetIndex;
    setCanvasCursor("grabbing");
    redrawWithDrag({
      sourceIndex: drag.fromIndex,
      targetIndex,
      pointerPoint: point,
    });
  }

  function finishDrag(event, cancelled = false) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    event.currentTarget.releasePointerCapture?.(event.pointerId);
    dragRef.current = null;

    if (!drag.isDragging) return;

    suppressClickRef.current = true;
    const targetIndex = !cancelled ? findSlotAtPoint(getCanvasPoint(event)) : -1;
    redrawWithDrag(null);
    setCanvasCursor("grab");

    if (!cancelled && targetIndex >= 0 && targetIndex !== drag.fromIndex && onSlotSwap) {
      onSlotSwap(drag.fromIndex, targetIndex);
    }
  }

  function handleClick(event) {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    if (!onSlotClick) return;
    const slotIndex = findSlotAtPoint(getCanvasPoint(event));
    if (slotIndex >= 0) onSlotClick(slotIndex);
  }

  const defaultCursor = onSlotSwap ? "grab" : (onSlotClick ? "pointer" : undefined);

  return (
    <canvas
      ref={canvasRef}
      width={template.width}
      height={template.height}
      className={className}
      style={{
        maxWidth: '100%',
        height: 'auto',
        cursor: defaultCursor,
        touchAction: onSlotSwap ? 'none' : undefined,
        ...style
      }}
      onPointerDown={onSlotSwap ? handlePointerDown : undefined}
      onPointerMove={onSlotSwap ? handlePointerMove : undefined}
      onPointerUp={onSlotSwap ? (e) => finishDrag(e, false) : undefined}
      onPointerCancel={onSlotSwap ? (e) => finishDrag(e, true) : undefined}
      onClick={handleClick}
    />
  );
}

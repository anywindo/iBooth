import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Magnet, Ruler, Upload, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Stage,
  Layer as KonvaLayer,
  Rect,
  Ellipse,
  Star,
  RegularPolygon,
  Arrow,
  Text as KonvaText,
  Image as KonvaImage,
  Group,
  Transformer
} from 'react-konva';
import { Button } from '../Button.jsx';
import { uid, useStore } from '../../core/useStore.js';
import { getLocalMediaUrl } from '../../core/platform.js';
import { clamp, computeSnapResult } from './editorUtils.js';
import { ensureGoogleFontLoaded, getGradientPoints } from './layerModel.js';
import { CanvasRulers } from './CanvasRulers.jsx';
import { EditorToolDock } from './EditorToolDock.jsx';

function useLoadedImage(src, { useLocalMedia = true } = {}) {
  const [image, setImage] = useState(null);

  useEffect(() => {
    if (!src) {
      setImage(null);
      return;
    }
    let cancelled = false;
    const img = new Image();
    if (useLocalMedia) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      if (!cancelled) setImage(img);
    };
    img.onerror = () => {
      if (!cancelled) setImage(null);
    };
    img.src = useLocalMedia ? getLocalMediaUrl(src) : src;
    return () => {
      cancelled = true;
    };
  }, [src, useLocalMedia]);

  return image;
}

function getKonvaFillProps(layer, width, height, centeredOrigin = false) {
  if (layer.fillType === 'gradient') {
    const { start, end } = getGradientPoints(width, height, layer.gradientAngle ?? 45);
    const ox = centeredOrigin ? width / 2 : 0;
    const oy = centeredOrigin ? height / 2 : 0;
    return {
      fill: undefined,
      fillLinearGradientStartPoint: { x: start.x - ox, y: start.y - oy },
      fillLinearGradientEndPoint: { x: end.x - ox, y: end.y - oy },
      fillLinearGradientColorStops: [
        0,
        layer.gradientColor1 || '#6366f1',
        1,
        layer.gradientColor2 || '#ec4899'
      ]
    };
  }
  return {
    fill: layer.fill || undefined,
    fillLinearGradientColorStops: undefined
  };
}

function getKonvaShadowProps(layer) {
  if (!layer.shadowEnabled) return { shadowEnabled: false };
  return {
    shadowEnabled: true,
    shadowColor: layer.shadowColor || 'rgba(0,0,0,0.35)',
    shadowBlur: Number(layer.shadowBlur) || 12,
    shadowOffsetX: Number(layer.shadowOffsetX) || 0,
    shadowOffsetY: Number(layer.shadowOffsetY) || 6
  };
}

function computeDistanceGuides(source, targetRect) {
  const lines = [];
  const sLeft = source.x;
  const sRight = source.x + source.width;
  const sTop = source.y;
  const sBottom = source.y + source.height;
  const sMidX = sLeft + source.width / 2;
  const sMidY = sTop + source.height / 2;

  const tLeft = targetRect.x;
  const tRight = targetRect.x + targetRect.width;
  const tTop = targetRect.y;
  const tBottom = targetRect.y + targetRect.height;

  // Horizontal gap
  if (sRight < tLeft) {
    lines.push({ orientation: 'h', x1: sRight, y1: sMidY, x2: tLeft, y2: sMidY, dist: Math.round(tLeft - sRight) });
  } else if (tRight < sLeft) {
    lines.push({ orientation: 'h', x1: tRight, y1: sMidY, x2: sLeft, y2: sMidY, dist: Math.round(sLeft - tRight) });
  } else {
    // Inside or overlapping horizontally: measure to left/right edge
    if (targetRect.isCanvas) {
      if (sLeft > 0) lines.push({ orientation: 'h', x1: 0, y1: sMidY, x2: sLeft, y2: sMidY, dist: Math.round(sLeft) });
      if (tRight - sRight > 0) lines.push({ orientation: 'h', x1: sRight, y1: sMidY, x2: tRight, y2: sMidY, dist: Math.round(tRight - sRight) });
    }
  }

  // Vertical gap
  if (sBottom < tTop) {
    lines.push({ orientation: 'v', x1: sMidX, y1: sBottom, x2: sMidX, y2: tTop, dist: Math.round(tTop - sBottom) });
  } else if (tBottom < sTop) {
    lines.push({ orientation: 'v', x1: sMidX, y1: tBottom, x2: sMidX, y2: sTop, dist: Math.round(sTop - tBottom) });
  } else {
    if (targetRect.isCanvas) {
      if (sTop > 0) lines.push({ orientation: 'v', x1: sMidX, y1: 0, x2: sMidX, y2: sTop, dist: Math.round(sTop) });
      if (tBottom - sBottom > 0) lines.push({ orientation: 'v', x1: sMidX, y1: sBottom, x2: sMidX, y2: tBottom, dist: Math.round(tBottom - sBottom) });
    }
  }

  return lines.filter((l) => l.dist > 0);
}

function ImageLayerNode({ layer, isDraggable, onSelect, onHover, onDragStart, onDragMove, onDragEnd, onTransformEnd, nodeRef }) {
  const img = useLoadedImage(layer.src);
  const w = layer.width;
  const h = layer.height;

  let dx = 0;
  let dy = 0;
  let dw = w;
  let dh = h;
  if (img && img.naturalWidth && img.naturalHeight) {
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const boxRatio = w / h;
    if ((layer.fit === 'cover' && imgRatio > boxRatio) || (layer.fit !== 'cover' && imgRatio < boxRatio)) {
      dw = h * imgRatio;
    } else {
      dh = w / imgRatio;
    }
    dx = (w - dw) / 2;
    dy = (h - dh) / 2;
  }

  return (
    <Group
      ref={nodeRef}
      id={layer.id}
      x={layer.x + w / 2}
      y={layer.y + h / 2}
      width={w}
      height={h}
      offsetX={w / 2}
      offsetY={h / 2}
      scaleX={layer.flipX ? -1 : 1}
      scaleY={layer.flipY ? -1 : 1}
      rotation={layer.rotation || 0}
      opacity={layer.opacity ?? 1}
      globalCompositeOperation={layer.blendMode || 'source-over'}
      draggable={isDraggable}
      clipFunc={
        layer.radius > 0
          ? (ctx) => {
              const r = Math.min(layer.radius, w / 2, h / 2);
              ctx.beginPath();
              ctx.moveTo(r, 0);
              ctx.arcTo(w, 0, w, h, r);
              ctx.arcTo(w, h, 0, h, r);
              ctx.arcTo(0, h, 0, 0, r);
              ctx.arcTo(0, 0, w, 0, r);
              ctx.closePath();
            }
          : undefined
      }
      onMouseDown={onSelect}
      onTap={onSelect}
      onMouseEnter={() => onHover?.(layer.id)}
      onMouseLeave={() => onHover?.(null)}
      onDragStart={onDragStart}
      onDragMove={onDragMove}
      onDragEnd={onDragEnd}
      onTransformEnd={onTransformEnd}
    >
      <Rect width={w} height={h} fill={img ? 'transparent' : '#e2e8f0'} {...getKonvaShadowProps(layer)} />
      {img && <KonvaImage image={img} x={dx} y={dy} width={dw} height={dh} />}
    </Group>
  );
}

function SlotLayerNode({
  layer,
  slotIndex,
  placeholderImg,
  showSamplePhotos,
  isSelected,
  isDraggable,
  onSelect,
  onHover,
  onDragStart,
  onDragMove,
  onDragEnd,
  onTransformEnd,
  nodeRef
}) {
  const w = layer.width;
  const h = layer.height;

  let dx = 0;
  let dy = 0;
  let dw = w;
  let dh = h;
  let crop = undefined;
  if (placeholderImg && placeholderImg.naturalWidth && placeholderImg.naturalHeight) {
    const natW = placeholderImg.naturalWidth;
    const natH = placeholderImg.naturalHeight;
    const imgRatio = natW / natH;
    const boxRatio = w / h;
    if (layer.fit === 'cover') {
      if (imgRatio > boxRatio) {
        const sw = natH * boxRatio;
        crop = { x: (natW - sw) / 2, y: 0, width: sw, height: natH };
      } else {
        const sh = natW / boxRatio;
        crop = { x: 0, y: (natH - sh) / 2, width: natW, height: sh };
      }
    } else {
      if (imgRatio > boxRatio) {
        dh = w / imgRatio;
      } else {
        dw = h * imgRatio;
      }
      dx = (w - dw) / 2;
      dy = (h - dh) / 2;
    }
  }

  return (
    <Group
      ref={nodeRef}
      id={layer.id}
      x={layer.x + w / 2}
      y={layer.y + h / 2}
      width={w}
      height={h}
      offsetX={w / 2}
      offsetY={h / 2}
      rotation={layer.rotation || 0}
      opacity={layer.opacity ?? 1}
      draggable={isDraggable}
      onMouseDown={onSelect}
      onTap={onSelect}
      onMouseEnter={() => onHover?.(layer.id)}
      onMouseLeave={() => onHover?.(null)}
      onDragStart={onDragStart}
      onDragMove={onDragMove}
      onDragEnd={onDragEnd}
      onTransformEnd={onTransformEnd}
    >
      <Group
        clipFunc={(ctx) => {
          const r = Math.min(layer.radius || 0, w / 2, h / 2);
          ctx.beginPath();
          ctx.moveTo(r, 0);
          ctx.arcTo(w, 0, w, h, r);
          ctx.arcTo(w, h, 0, h, r);
          ctx.arcTo(0, h, 0, 0, r);
          ctx.arcTo(0, 0, w, 0, r);
          ctx.closePath();
        }}
      >
        <Rect width={w} height={h} fill="#e5ecea" />
        {showSamplePhotos && placeholderImg && (
          <KonvaImage image={placeholderImg} x={dx} y={dy} width={dw} height={dh} crop={crop} />
        )}
      </Group>

      <Rect
        width={w}
        height={h}
        cornerRadius={layer.radius || 0}
        stroke={isSelected ? '#c2410c' : 'rgba(20, 125, 112, 0.92)'}
        strokeWidth={2}
        listening={false}
      />

      <Group x={10} y={10} listening={false}>
        <Rect width={28} height={28} cornerRadius={14} fill="rgba(15, 37, 36, 0.78)" />
        <KonvaText
          width={28}
          height={28}
          text={String(slotIndex + 1)}
          fontSize={14}
          fontStyle="bold"
          fontFamily="Inter, sans-serif"
          fill="#ffffff"
          align="center"
          verticalAlign="middle"
        />
      </Group>
    </Group>
  );
}

function renderSingleKonvaLayer({
  layer,
  slotIndexMap,
  placeholderImg,
  showSamplePhotos,
  selectedLayerIds,
  activeTool,
  editingTextId,
  setEditingTextId,
  setEditingTextValue,
  onSelectLayer,
  onHover,
  handleLayerDragStart,
  handleLayerDragMove,
  handleLayerDragEnd,
  handleLayerTransformEnd,
  nodeRefs,
  isChild = false
}) {
  if (layer.visible === false) return null;
  const isDraggable = !isChild && activeTool === 'select' && !layer.locked;
  const isSelected = !isChild && selectedLayerIds.includes(layer.id);
  const onSelect = isChild
    ? undefined
    : (e) => {
        if (activeTool === 'select') {
          const additive = Boolean(e?.evt?.shiftKey || e?.evt?.metaKey || e?.evt?.ctrlKey);
          if (!additive && selectedLayerIds.includes(layer.id) && selectedLayerIds.length > 1) {
            return;
          }
          onSelectLayer(layer.id, additive);
        }
      };

  const commonProps = {
    onSelect,
    onHover: isChild ? undefined : onHover,
    isDraggable,
    onDragStart: isChild ? undefined : (e) => handleLayerDragStart(layer, e),
    onDragMove: isChild ? undefined : (e) => handleLayerDragMove(layer, e),
    onDragEnd: isChild ? undefined : (e) => handleLayerDragEnd(layer, e),
    onTransformEnd: isChild ? undefined : (e) => handleLayerTransformEnd(layer, e),
    nodeRef: isChild
      ? undefined
      : (el) => {
          if (el) nodeRefs.current[layer.id] = el;
        }
  };

  if (layer.type === 'group') {
    const w = layer.width;
    const h = layer.height;
    return (
      <Group
        key={layer.id}
        ref={commonProps.nodeRef}
        id={layer.id}
        x={layer.x + w / 2}
        y={layer.y + h / 2}
        width={w}
        height={h}
        offsetX={w / 2}
        offsetY={h / 2}
        scaleX={layer.flipX ? -1 : 1}
        scaleY={layer.flipY ? -1 : 1}
        rotation={layer.rotation || 0}
        opacity={layer.opacity ?? 1}
        globalCompositeOperation={layer.blendMode || 'source-over'}
        draggable={isDraggable}
        onMouseDown={onSelect}
        onTap={onSelect}
        onMouseEnter={() => onHover?.(layer.id)}
        onMouseLeave={() => onHover?.(null)}
        onDragStart={commonProps.onDragStart}
        onDragMove={commonProps.onDragMove}
        onDragEnd={commonProps.onDragEnd}
        onTransformEnd={commonProps.onTransformEnd}
      >
        {(layer.children || []).map((child) =>
          renderSingleKonvaLayer({
            layer: child,
            slotIndexMap,
            placeholderImg,
            showSamplePhotos,
            selectedLayerIds,
            activeTool,
            editingTextId,
            setEditingTextId,
            setEditingTextValue,
            onSelectLayer,
            onHover,
            handleLayerDragStart,
            handleLayerDragMove,
            handleLayerDragEnd,
            handleLayerTransformEnd,
            nodeRefs,
            isChild: true
          })
        )}
      </Group>
    );
  }

  if (layer.type === 'slot') {
    return (
      <SlotLayerNode
        key={layer.id}
        layer={layer}
        slotIndex={slotIndexMap.get(layer.id) || 0}
        placeholderImg={placeholderImg}
        showSamplePhotos={showSamplePhotos}
        isSelected={isSelected}
        {...commonProps}
      />
    );
  }

  if (layer.type === 'rect') {
    return (
      <Rect
        key={layer.id}
        ref={commonProps.nodeRef}
        id={layer.id}
        x={layer.x + layer.width / 2}
        y={layer.y + layer.height / 2}
        width={layer.width}
        height={layer.height}
        offsetX={layer.width / 2}
        offsetY={layer.height / 2}
        scaleX={layer.flipX ? -1 : 1}
        scaleY={layer.flipY ? -1 : 1}
        rotation={layer.rotation || 0}
        opacity={layer.opacity ?? 1}
        globalCompositeOperation={layer.blendMode || 'source-over'}
        {...getKonvaFillProps(layer, layer.width, layer.height, false)}
        {...getKonvaShadowProps(layer)}
        stroke={layer.stroke || undefined}
        strokeWidth={layer.stroke ? Number(layer.strokeWidth) || 0 : 0}
        cornerRadius={layer.radius || 0}
        draggable={isDraggable}
        onMouseDown={onSelect}
        onTap={onSelect}
        onMouseEnter={() => commonProps.onHover?.(layer.id)}
        onMouseLeave={() => commonProps.onHover?.(null)}
        onDragStart={commonProps.onDragStart}
        onDragMove={commonProps.onDragMove}
        onDragEnd={commonProps.onDragEnd}
        onTransformEnd={commonProps.onTransformEnd}
      />
    );
  }

  if (layer.type === 'ellipse') {
    return (
      <Ellipse
        key={layer.id}
        ref={commonProps.nodeRef}
        id={layer.id}
        x={layer.x + layer.width / 2}
        y={layer.y + layer.height / 2}
        radiusX={Math.max(4, layer.width / 2)}
        radiusY={Math.max(4, layer.height / 2)}
        scaleX={layer.flipX ? -1 : 1}
        scaleY={layer.flipY ? -1 : 1}
        rotation={layer.rotation || 0}
        opacity={layer.opacity ?? 1}
        globalCompositeOperation={layer.blendMode || 'source-over'}
        {...getKonvaFillProps(layer, layer.width, layer.height, true)}
        {...getKonvaShadowProps(layer)}
        stroke={layer.stroke || undefined}
        strokeWidth={layer.stroke ? Number(layer.strokeWidth) || 0 : 0}
        draggable={isDraggable}
        onMouseDown={onSelect}
        onTap={onSelect}
        onMouseEnter={() => commonProps.onHover?.(layer.id)}
        onMouseLeave={() => commonProps.onHover?.(null)}
        onDragStart={commonProps.onDragStart}
        onDragMove={commonProps.onDragMove}
        onDragEnd={commonProps.onDragEnd}
        onTransformEnd={commonProps.onTransformEnd}
      />
    );
  }

  if (layer.type === 'star') {
    const outerR = Math.max(8, Math.min(layer.width, layer.height) / 2);
    const innerR = outerR * (layer.innerRadiusRatio || 0.45);
    return (
      <Star
        key={layer.id}
        ref={commonProps.nodeRef}
        id={layer.id}
        x={layer.x + layer.width / 2}
        y={layer.y + layer.height / 2}
        numPoints={Math.max(3, layer.numPoints || 5)}
        innerRadius={innerR}
        outerRadius={outerR}
        scaleX={layer.flipX ? -1 : 1}
        scaleY={layer.flipY ? -1 : 1}
        rotation={layer.rotation || 0}
        opacity={layer.opacity ?? 1}
        globalCompositeOperation={layer.blendMode || 'source-over'}
        {...getKonvaFillProps(layer, layer.width, layer.height, true)}
        {...getKonvaShadowProps(layer)}
        stroke={layer.stroke || undefined}
        strokeWidth={layer.stroke ? Number(layer.strokeWidth) || 0 : 0}
        draggable={isDraggable}
        onMouseDown={onSelect}
        onTap={onSelect}
        onMouseEnter={() => commonProps.onHover?.(layer.id)}
        onMouseLeave={() => commonProps.onHover?.(null)}
        onDragStart={commonProps.onDragStart}
        onDragMove={commonProps.onDragMove}
        onDragEnd={commonProps.onDragEnd}
        onTransformEnd={commonProps.onTransformEnd}
      />
    );
  }

  if (layer.type === 'polygon') {
    const radius = Math.max(8, Math.min(layer.width, layer.height) / 2);
    return (
      <RegularPolygon
        key={layer.id}
        ref={commonProps.nodeRef}
        id={layer.id}
        x={layer.x + layer.width / 2}
        y={layer.y + layer.height / 2}
        sides={Math.max(3, layer.sides || 6)}
        radius={radius}
        scaleX={layer.flipX ? -1 : 1}
        scaleY={layer.flipY ? -1 : 1}
        rotation={layer.rotation || 0}
        opacity={layer.opacity ?? 1}
        globalCompositeOperation={layer.blendMode || 'source-over'}
        {...getKonvaFillProps(layer, layer.width, layer.height, true)}
        {...getKonvaShadowProps(layer)}
        stroke={layer.stroke || undefined}
        strokeWidth={layer.stroke ? Number(layer.strokeWidth) || 0 : 0}
        draggable={isDraggable}
        onMouseDown={onSelect}
        onTap={onSelect}
        onMouseEnter={() => commonProps.onHover?.(layer.id)}
        onMouseLeave={() => commonProps.onHover?.(null)}
        onDragStart={commonProps.onDragStart}
        onDragMove={commonProps.onDragMove}
        onDragEnd={commonProps.onDragEnd}
        onTransformEnd={commonProps.onTransformEnd}
      />
    );
  }

  if (layer.type === 'line') {
    const thickness = Math.max(2, Number(layer.strokeWidth) || layer.height || 6);
    return (
      <Rect
        key={layer.id}
        ref={commonProps.nodeRef}
        id={layer.id}
        x={layer.x + layer.width / 2}
        y={layer.y + thickness / 2}
        width={layer.width}
        height={thickness}
        offsetX={layer.width / 2}
        offsetY={thickness / 2}
        rotation={layer.rotation || 0}
        opacity={layer.opacity ?? 1}
        globalCompositeOperation={layer.blendMode || 'source-over'}
        {...getKonvaShadowProps(layer)}
        fill={layer.stroke || '#111827'}
        draggable={isDraggable}
        onMouseDown={onSelect}
        onTap={onSelect}
        onMouseEnter={() => commonProps.onHover?.(layer.id)}
        onMouseLeave={() => commonProps.onHover?.(null)}
        onDragStart={commonProps.onDragStart}
        onDragMove={commonProps.onDragMove}
        onDragEnd={commonProps.onDragEnd}
        onTransformEnd={commonProps.onTransformEnd}
      />
    );
  }

  if (layer.type === 'arrow') {
    const h = Math.max(12, layer.height || 24);
    return (
      <Arrow
        key={layer.id}
        ref={commonProps.nodeRef}
        id={layer.id}
        x={layer.x + layer.width / 2}
        y={layer.y + h / 2}
        offsetX={layer.width / 2}
        offsetY={h / 2}
        points={[0, h / 2, layer.width, h / 2]}
        pointerLength={Number(layer.pointerLength) || 18}
        pointerWidth={Number(layer.pointerWidth) || 18}
        fill={layer.stroke || '#111827'}
        stroke={layer.stroke || '#111827'}
        strokeWidth={Math.max(2, Number(layer.strokeWidth) || 6)}
        scaleX={layer.flipX ? -1 : 1}
        scaleY={layer.flipY ? -1 : 1}
        rotation={layer.rotation || 0}
        opacity={layer.opacity ?? 1}
        globalCompositeOperation={layer.blendMode || 'source-over'}
        {...getKonvaShadowProps(layer)}
        draggable={isDraggable}
        onMouseDown={onSelect}
        onTap={onSelect}
        onMouseEnter={() => commonProps.onHover?.(layer.id)}
        onMouseLeave={() => commonProps.onHover?.(null)}
        onDragStart={commonProps.onDragStart}
        onDragMove={commonProps.onDragMove}
        onDragEnd={commonProps.onDragEnd}
        onTransformEnd={commonProps.onTransformEnd}
      />
    );
  }

  if (layer.type === 'text') {
    ensureGoogleFontLoaded(layer.fontFamily);
    return (
      <KonvaText
        key={layer.id}
        ref={commonProps.nodeRef}
        id={layer.id}
        x={layer.x + layer.width / 2}
        y={layer.y + layer.height / 2}
        width={layer.width}
        height={layer.height}
        offsetX={layer.width / 2}
        offsetY={layer.height / 2}
        scaleX={layer.flipX ? -1 : 1}
        scaleY={layer.flipY ? -1 : 1}
        rotation={layer.rotation || 0}
        opacity={editingTextId === layer.id ? 0 : layer.opacity ?? 1}
        globalCompositeOperation={layer.blendMode || 'source-over'}
        {...getKonvaShadowProps(layer)}
        text={layer.text || ''}
        fontFamily={layer.fontFamily || 'Inter, sans-serif'}
        fontSize={Number(layer.fontSize) || 44}
        fontStyle={String(layer.fontWeight || '700')}
        fill={layer.color || '#111827'}
        stroke={layer.stroke || undefined}
        strokeWidth={layer.stroke ? Number(layer.strokeWidth) || 0 : 0}
        letterSpacing={Number(layer.letterSpacing) || 0}
        lineHeight={Number(layer.lineHeight) || 1.2}
        align={layer.align || 'center'}
        draggable={isDraggable}
        onMouseDown={onSelect}
        onTap={onSelect}
        onMouseEnter={() => commonProps.onHover?.(layer.id)}
        onMouseLeave={() => commonProps.onHover?.(null)}
        onDblClick={
          isChild
            ? undefined
            : () => {
                if (!layer.locked) {
                  setEditingTextId(layer.id);
                  setEditingTextValue(layer.text || '');
                }
              }
        }
        onDragMove={commonProps.onDragMove}
        onDragEnd={commonProps.onDragEnd}
        onTransformEnd={commonProps.onTransformEnd}
      />
    );
  }

  if (layer.type === 'image') {
    return <ImageLayerNode key={layer.id} layer={layer} {...commonProps} />;
  }

  return null;
}

export function EditorCanvas({
  template,
  layers,
  selectedLayerIds = [],
  activeTool,
  zoom,
  pan,
  theme,
  setZoom,
  setPan,
  setActiveTool,
  onSelectLayer,
  onSelectMany,
  onAddLayer,
  onUpdateLayer,
  onUpdateMultipleLayers,
  onPickImageLayer,
  onDropImageLayer,
  onContextMenu
}) {
  const { t } = useTranslation();
  const scrollerRef = useRef(null);
  const stageContainerRef = useRef(null);
  const konvaStageRef = useRef(null);
  const transformerRef = useRef(null);
  const nodeRefs = useRef({});
  const hasAutoFittedRef = useRef(false);

  const [viewport, setViewport] = useState({ width: 860, height: 844 });
  const [showSamplePhotos, setShowSamplePhotos] = useState(true);
  const [frameOpacity, setFrameOpacity] = useState(1);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [showRulers, setShowRulers] = useState(true);
  const [rulerUnit, setRulerUnit] = useState('px');
  const [guides, setGuides] = useState([]);
  const [activeGuideId, setActiveGuideId] = useState(null);
  const [cursorCanvasPos, setCursorCanvasPos] = useState(null);
  const [snapGuides, setSnapGuides] = useState([]);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [drawDraft, setDrawDraft] = useState(null);
  const [marqueeRect, setMarqueeRect] = useState(null);
  const [editingTextId, setEditingTextId] = useState(null);
  const [editingTextValue, setEditingTextValue] = useState('');
  const [altPressed, setAltPressed] = useState(false);
  const [hoveredLayerId, setHoveredLayerId] = useState(null);
  const spacePressedRef = useRef(false);
  const multiDragRef = useRef(null);

  const placeholderImg = useLoadedImage('/photo-placeholder.webp', { useLocalMedia: false });
  const frameImg = useLoadedImage(template.frameImage);

  const dpi = template.dpi || 300;
  const stageLeft = (viewport.width - template.width * zoom) / 2 + pan.x;
  const stageTop = (viewport.height - template.height * zoom) / 2 + pan.y;

  const slotIndexMap = useMemo(() => {
    const map = new Map();
    let idx = 0;
    const walk = (arr) => {
      for (const l of arr) {
        if (l.type === 'slot') map.set(l.id, idx++);
        else if (l.type === 'group' && l.children) walk(l.children);
      }
    };
    walk(layers);
    return map;
  }, [layers]);

  const selectedLayers = useMemo(
    () => layers.filter((l) => selectedLayerIds.includes(l.id)),
    [layers, selectedLayerIds]
  );

  const distanceGuides = useMemo(() => {
    if (!altPressed || selectedLayers.length !== 1) return [];
    const src = selectedLayers[0];
    const target =
      hoveredLayerId && hoveredLayerId !== src.id
        ? layers.find((l) => l.id === hoveredLayerId)
        : { x: 0, y: 0, width: template.width, height: template.height, isCanvas: true };
    if (!target) return [];
    return computeDistanceGuides(src, target);
  }, [altPressed, selectedLayers, hoveredLayerId, layers, template.width, template.height]);

  useEffect(() => {
    const tr = transformerRef.current;
    if (!tr) return;
    if (activeTool === 'select' && selectedLayers.length > 0 && !editingTextId) {
      const nodes = selectedLayers
        .filter((l) => l.visible !== false && !l.locked)
        .map((l) => nodeRefs.current[l.id])
        .filter(Boolean);
      tr.nodes(nodes);
      tr.getLayer()?.batchDraw();
      return;
    }
    tr.nodes([]);
    tr.getLayer()?.batchDraw();
  }, [activeTool, selectedLayers, layers, editingTextId]);

  const fitStage = (vp = viewport) => {
    const widthFit = (vp.width - 72) / template.width;
    const heightFit = (vp.height - 72) / template.height;
    setPan({ x: 0, y: 0 });
    setZoom(clamp(Math.min(widthFit, heightFit), 0.18, 1));
  };

  useEffect(() => {
    const node = scrollerRef.current;
    if (!node) return;
    const resize = () => {
      const next = { width: node.clientWidth, height: node.clientHeight };
      setViewport(next);
      if (!hasAutoFittedRef.current && next.width > 0 && next.height > 0) {
        hasAutoFittedRef.current = true;
        const widthFit = (next.width - 72) / template.width;
        const heightFit = (next.height - 72) / template.height;
        setPan({ x: 0, y: 0 });
        setZoom(clamp(Math.min(widthFit, heightFit), 0.18, 1));
      }
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    return () => observer.disconnect();
  }, [template.width, template.height, setPan, setZoom]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.code === 'Space' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) {
        spacePressedRef.current = true;
      }
      if (e.key === 'Alt') setAltPressed(true);
    };
    const onKeyUp = (e) => {
      if (e.code === 'Space') spacePressedRef.current = false;
      if (e.key === 'Alt') setAltPressed(false);
    };
    const onBlur = () => setAltPressed(false);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    let touchStartDist = 0;
    let touchStartZoom = 1;
    let touchStartPan = { x: 0, y: 0 };
    let touchStartMidpoint = { x: 0, y: 0 };

    const handleWheel = (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const rect = scroller.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        const currentZoom = useStore.getState().zoom;
        const currentPan = useStore.getState().pan;

        const zoomFactor = e.deltaY > 0 ? 0.94 : 1.06;
        const nextZoom = clamp(currentZoom * zoomFactor, 0.18, 2.25);
        if (nextZoom !== currentZoom) {
          const nextPanX = currentPan.x + (mouseX - rect.width / 2 - currentPan.x) * (1 - nextZoom / currentZoom);
          const nextPanY = currentPan.y + (mouseY - rect.height / 2 - currentPan.y) * (1 - nextZoom / currentZoom);
          setZoom(nextZoom);
          setPan({ x: nextPanX, y: nextPanY });
        }
      }
    };

    const handleTouchStart = (e) => {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        touchStartDist = Math.hypot(dx, dy);
        touchStartZoom = useStore.getState().zoom;
        touchStartPan = useStore.getState().pan;
        const rect = scroller.getBoundingClientRect();
        touchStartMidpoint = {
          x: (e.touches[0].clientX + e.touches[1].clientX) / 2 - rect.left,
          y: (e.touches[0].clientY + e.touches[1].clientY) / 2 - rect.top
        };
      }
    };

    const handleTouchMove = (e) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        const nextZoom = clamp(touchStartZoom * (dist / touchStartDist), 0.18, 2.25);
        const rect = scroller.getBoundingClientRect();
        const nextPanX = touchStartPan.x + (touchStartMidpoint.x - rect.width / 2 - touchStartPan.x) * (1 - nextZoom / touchStartZoom);
        const nextPanY = touchStartPan.y + (touchStartMidpoint.y - rect.height / 2 - touchStartPan.y) * (1 - nextZoom / touchStartZoom);
        setZoom(nextZoom);
        setPan({ x: nextPanX, y: nextPanY });
      }
    };

    scroller.addEventListener('wheel', handleWheel, { passive: false });
    scroller.addEventListener('touchstart', handleTouchStart, { passive: false });
    scroller.addEventListener('touchmove', handleTouchMove, { passive: false });
    return () => {
      scroller.removeEventListener('wheel', handleWheel);
      scroller.removeEventListener('touchstart', handleTouchStart);
      scroller.removeEventListener('touchmove', handleTouchMove);
    };
  }, [setZoom, setPan]);

  const pointerToCanvas = (event) => {
    const rect = stageContainerRef.current.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / zoom,
      y: (event.clientY - rect.top) / zoom
    };
  };

  const cycleRulerUnit = () => {
    setRulerUnit((prev) => (prev === 'px' ? 'mm' : prev === 'mm' ? 'in' : 'px'));
  };

  const formatGuidePos = (posPx) => {
    if (rulerUnit === 'mm') return `${((posPx / dpi) * 25.4).toFixed(1)}mm`;
    if (rulerUnit === 'in') return `${(posPx / dpi).toFixed(2)}in`;
    return `${Math.round(posPx)}px`;
  };

  const trackGuideDrag = (guideId, orientation) => {
    const maxBound = orientation === 'h' ? template.height : template.width;
    setActiveGuideId(guideId);

    const move = (moveEvent) => {
      const point = pointerToCanvas(moveEvent);
      const rawPos = Math.round(orientation === 'h' ? point.y : point.x);
      setGuides((prev) => prev.map((g) => (g.id === guideId ? { ...g, pos: rawPos } : g)));
    };

    const up = (upEvent) => {
      const point = pointerToCanvas(upEvent);
      const finalPos = Math.round(orientation === 'h' ? point.y : point.x);
      if (finalPos < 0 || finalPos > maxBound) {
        setGuides((prev) => prev.filter((g) => g.id !== guideId));
      }
      setActiveGuideId(null);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const startCreateGuide = (orientation, event) => {
    event.preventDefault();
    event.stopPropagation();
    const id = uid();
    const point = pointerToCanvas(event);
    const initialPos = Math.round(orientation === 'h' ? point.y : point.x);
    setGuides((prev) => [...prev, { id, orientation, pos: initialPos }]);
    trackGuideDrag(id, orientation);
  };

  const startMoveGuide = (guide, event) => {
    event.preventDefault();
    event.stopPropagation();
    trackGuideDrag(guide.id, guide.orientation);
  };

  const isCreateTool = ['slot', 'rect', 'ellipse', 'star', 'polygon', 'line', 'arrow', 'text'].includes(activeTool);

  const handleScrollerPointerDown = (event) => {
    if (event.button === 2) return;

    if (spacePressedRef.current || activeTool === 'hand') {
      const start = { x: event.clientX, y: event.clientY, pan };
      setIsPanning(true);

      const move = (moveEvent) => {
        setPan({
          x: start.pan.x + moveEvent.clientX - start.x,
          y: start.pan.y + moveEvent.clientY - start.y
        });
      };

      const up = () => {
        setIsPanning(false);
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
      };

      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
      return;
    }

    if (isCreateTool && stageContainerRef.current) {
      const startPt = pointerToCanvas(event);
      const sx = clamp(startPt.x, 0, template.width);
      const sy = clamp(startPt.y, 0, template.height);
      setDrawDraft({ x: sx, y: sy, width: 0, height: 0 });

      const move = (moveEvent) => {
        const pt = pointerToCanvas(moveEvent);
        const cx = clamp(pt.x, 0, template.width);
        const cy = clamp(pt.y, 0, template.height);
        setDrawDraft({
          x: Math.min(sx, cx),
          y: Math.min(sy, cy),
          width: Math.abs(cx - sx),
          height: Math.abs(cy - sy)
        });
      };

      const up = (upEvent) => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);

        const pt = pointerToCanvas(upEvent);
        const cx = clamp(pt.x, 0, template.width);
        const cy = clamp(pt.y, 0, template.height);
        const w = Math.abs(cx - sx);
        const h = Math.abs(cy - sy);

        setDrawDraft(null);

        if (w < 12 && h < 12) {
          onAddLayer(activeTool, { x: Math.round(sx), y: Math.round(sy) });
        } else {
          onAddLayer(activeTool, {
            x: Math.round(Math.min(sx, cx)),
            y: Math.round(Math.min(sy, cy)),
            width: Math.max(activeTool === 'slot' ? 60 : 20, Math.round(w)),
            height: activeTool === 'line' ? 6 : activeTool === 'arrow' ? 24 : Math.max(activeTool === 'slot' ? 60 : 20, Math.round(h))
          });
        }
        setActiveTool('select');
      };

      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
      return;
    }

    if (activeTool === 'select' && stageContainerRef.current) {
      const konvaStage = konvaStageRef.current;
      const pointerPos = konvaStage?.getPointerPosition();
      const hitTarget = pointerPos ? konvaStage.getIntersection(pointerPos) : null;
      const clickedLayerNode = hitTarget && hitTarget.getParent()?.className !== 'Stage' && hitTarget.id() !== 'canvas-bg';

      if (!clickedLayerNode || !event.target.closest('.template-stage')) {
        const startPt = pointerToCanvas(event);
        const startClient = { x: event.clientX, y: event.clientY };
        let dragged = false;

        const move = (moveEvent) => {
          if (Math.hypot(moveEvent.clientX - startClient.x, moveEvent.clientY - startClient.y) > 4) {
            dragged = true;
          }
          if (!dragged) return;
          const pt = pointerToCanvas(moveEvent);
          setMarqueeRect({
            x: Math.min(startPt.x, pt.x),
            y: Math.min(startPt.y, pt.y),
            width: Math.abs(pt.x - startPt.x),
            height: Math.abs(pt.y - startPt.y)
          });
        };

        const up = (upEvent) => {
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', up);
          window.removeEventListener('pointercancel', up);

          if (!dragged) {
            if (!(upEvent.shiftKey || upEvent.metaKey || upEvent.ctrlKey)) {
              onSelectMany([]);
            }
            setMarqueeRect(null);
            return;
          }

          const pt = pointerToCanvas(upEvent);
          const rx = Math.min(startPt.x, pt.x);
          const ry = Math.min(startPt.y, pt.y);
          const rw = Math.abs(pt.x - startPt.x);
          const rh = Math.abs(pt.y - startPt.y);

          const hits = layers
            .filter((l) => {
              if (l.visible === false || l.locked) return false;
              const lw = l.width;
              const lh = l.type === 'line' ? Math.max(6, Number(l.strokeWidth) || l.height || 6) : l.height;
              return !(l.x + lw < rx || l.x > rx + rw || l.y + lh < ry || l.y > ry + rh);
            })
            .map((l) => l.id);

          if (upEvent.shiftKey || upEvent.metaKey || upEvent.ctrlKey) {
            const merged = Array.from(new Set([...selectedLayerIds, ...hits]));
            onSelectMany(merged);
          } else {
            onSelectMany(hits);
          }
          setMarqueeRect(null);
        };

        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', up);
      }
    }
  };

  const handleLayerDragStart = (layer, e) => {
    if (selectedLayerIds.length > 1 && selectedLayerIds.includes(layer.id)) {
      const anchorNode = e.target;
      const peers = {};
      for (const id of selectedLayerIds) {
        if (id === layer.id) continue;
        const peerLayer = layers.find((l) => l.id === id);
        const peerNode = nodeRefs.current[id];
        if (peerLayer && peerNode && !peerLayer.locked && peerLayer.visible !== false) {
          peers[id] = {
            node: peerNode,
            layer: peerLayer,
            startX: peerNode.x(),
            startY: peerNode.y()
          };
        }
      }
      multiDragRef.current = {
        anchorId: layer.id,
        anchorStartX: anchorNode.x(),
        anchorStartY: anchorNode.y(),
        peers
      };
    } else {
      multiDragRef.current = null;
    }
  };

  const handleLayerDragMove = (layer, e) => {
    const node = e.target;
    const rawX = node.x() - layer.width / 2;
    const rawY = node.y() - layer.height / 2;

    if (snapEnabled && !e.evt.altKey) {
      const otherLayers = layers.filter(
        (l) => l.id !== layer.id && !selectedLayerIds.includes(l.id) && l.visible !== false
      );
      const snapped = computeSnapResult(
        { x: rawX, y: rawY, width: layer.width, height: layer.height },
        otherLayers,
        template.width,
        template.height,
        guides
      );
      node.x(snapped.x + layer.width / 2);
      node.y(snapped.y + layer.height / 2);
      setSnapGuides(snapped.guides);
    } else {
      setSnapGuides([]);
    }

    if (multiDragRef.current && multiDragRef.current.anchorId === layer.id) {
      const dx = node.x() - multiDragRef.current.anchorStartX;
      const dy = node.y() - multiDragRef.current.anchorStartY;
      for (const peer of Object.values(multiDragRef.current.peers)) {
        peer.node.x(peer.startX + dx);
        peer.node.y(peer.startY + dy);
      }
    }
  };

  const handleLayerDragEnd = (layer, e) => {
    setSnapGuides([]);
    const node = e.target;

    if (multiDragRef.current && multiDragRef.current.anchorId === layer.id) {
      const updatesById = {
        [layer.id]: {
          x: Math.round(node.x() - layer.width / 2),
          y: Math.round(node.y() - layer.height / 2)
        }
      };
      for (const [id, peer] of Object.entries(multiDragRef.current.peers)) {
        updatesById[id] = {
          x: Math.round(peer.node.x() - peer.layer.width / 2),
          y: Math.round(peer.node.y() - peer.layer.height / 2)
        };
      }
      multiDragRef.current = null;
      onUpdateMultipleLayers(updatesById);
      return;
    }

    const nextX = Math.round(node.x() - layer.width / 2);
    const nextY = Math.round(node.y() - layer.height / 2);
    if (nextX !== layer.x || nextY !== layer.y) {
      onUpdateLayer(layer.id, { x: nextX, y: nextY });
    }
  };

  const handleLayerTransformEnd = (layer, e) => {
    const node = e.target;
    const sx = Math.abs(node.scaleX());
    const sy = Math.abs(node.scaleY());
    node.scaleX(layer.flipX ? -1 : 1);
    node.scaleY(layer.flipY ? -1 : 1);

    const minW = layer.type === 'slot' ? 60 : 12;
    const minH = layer.type === 'slot' ? 60 : layer.type === 'line' ? 2 : 12;
    const nextW = Math.max(minW, Math.round(layer.width * sx));
    const nextH = Math.max(minH, Math.round(layer.height * sy));
    const nextX = Math.round(node.x() - nextW / 2);
    const nextY = Math.round(node.y() - nextH / 2);
    const nextRot = Math.round(node.rotation());

    onUpdateLayer(layer.id, {
      x: nextX,
      y: nextY,
      width: nextW,
      height: nextH,
      rotation: nextRot
    });
  };

  const handleWorkspaceDrop = (e) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      const point = stageContainerRef.current ? pointerToCanvas(e) : null;
      onDropImageLayer(file, point);
    }
  };

  const editingTextLayer = editingTextId ? layers.find((l) => l.id === editingTextId) : null;

  return (
    <motion.section
      className="workspace"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.2 }}
      onDragOver={(e) => {
        if (e.dataTransfer.types?.includes('Files')) {
          e.preventDefault();
          setIsDraggingOver(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setIsDraggingOver(false);
        }
      }}
      onDrop={handleWorkspaceDrop}
      onPointerMove={(e) => {
        if (stageContainerRef.current) {
          setCursorCanvasPos(pointerToCanvas(e));
        }
      }}
      onPointerLeave={() => setCursorCanvasPos(null)}
    >
      <EditorToolDock
        activeTool={activeTool}
        onSelectTool={setActiveTool}
        onPickImage={onPickImageLayer}
      />

      {showRulers && (
        <CanvasRulers
          viewport={viewport}
          stageLeft={stageLeft}
          stageTop={stageTop}
          zoom={zoom}
          theme={theme}
          unit={rulerUnit}
          dpi={dpi}
          cursorCanvasPos={cursorCanvasPos}
          onCycleUnit={cycleRulerUnit}
          onStartCreateGuide={startCreateGuide}
        />
      )}

      <div
        ref={scrollerRef}
        className={`canvas-scroller ${showRulers ? 'with-rulers' : ''} ${isPanning ? 'panning' : ''}`}
        style={{
          cursor: activeTool === 'hand' ? (isPanning ? 'grabbing' : 'grab') : isCreateTool ? 'crosshair' : undefined
        }}
        onPointerDown={handleScrollerPointerDown}
        onContextMenu={(e) => {
          e.preventDefault();
          const konvaStage = konvaStageRef.current;
          const pos = konvaStage?.getPointerPosition();
          const hit = pos ? konvaStage.getIntersection(pos) : null;
          let targetId = null;
          let curr = hit;
          while (curr && curr.getParent()?.className !== 'Stage') {
            if (curr.id() && curr.id() !== 'canvas-bg') {
              targetId = curr.id();
            }
            curr = curr.getParent();
          }
          if (targetId && !selectedLayerIds.includes(targetId)) {
            onSelectLayer(targetId, false);
          }
          onContextMenu?.({ x: e.clientX, y: e.clientY, layerId: targetId || selectedLayerIds[0] || null });
        }}
      >
        <div
          ref={stageContainerRef}
          className="template-stage"
          style={{
            width: template.width,
            height: template.height,
            left: stageLeft,
            top: stageTop,
            transform: `scale(${zoom})`,
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.25)'
          }}
        >
          <Stage ref={konvaStageRef} width={template.width} height={template.height}>
            <KonvaLayer>
              <Rect
                id="canvas-bg"
                x={0}
                y={0}
                width={template.width}
                height={template.height}
                fill={template.backgroundColor || '#ffffff'}
              />

              {layers.map((layer) =>
                renderSingleKonvaLayer({
                  layer,
                  slotIndexMap,
                  placeholderImg,
                  showSamplePhotos,
                  selectedLayerIds,
                  activeTool,
                  editingTextId,
                  setEditingTextId,
                  setEditingTextValue,
                  onSelectLayer,
                  onHover: setHoveredLayerId,
                  handleLayerDragStart,
                  handleLayerDragMove,
                  handleLayerDragEnd,
                  handleLayerTransformEnd,
                  nodeRefs
                })
              )}

              {frameImg && (
                <KonvaImage
                  image={frameImg}
                  x={0}
                  y={0}
                  width={template.width}
                  height={template.height}
                  opacity={frameOpacity}
                  listening={false}
                />
              )}

              {drawDraft && (
                <Rect
                  x={drawDraft.x}
                  y={drawDraft.y}
                  width={drawDraft.width}
                  height={drawDraft.height}
                  stroke="#6366f1"
                  strokeWidth={2 / zoom}
                  dash={[6 / zoom, 4 / zoom]}
                  fill="rgba(99, 102, 241, 0.12)"
                  listening={false}
                />
              )}

              {marqueeRect && (
                <Rect
                  x={marqueeRect.x}
                  y={marqueeRect.y}
                  width={marqueeRect.width}
                  height={marqueeRect.height}
                  stroke="#6366f1"
                  strokeWidth={1.5 / zoom}
                  fill="rgba(99, 102, 241, 0.10)"
                  listening={false}
                />
              )}
            </KonvaLayer>

            <KonvaLayer>
              <Transformer
                ref={transformerRef}
                rotateEnabled={true}
                rotateAnchorOffset={32}
                rotateAnchorCursor="grab"
                rotationSnaps={[0, 15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 180, -15, -30, -45, -60, -75, -90, -105, -120, -135, -150, -165, -180]}
                rotationSnapTolerance={4}
                anchorSize={10}
                anchorCornerRadius={2}
                borderStroke="#6366f1"
                anchorStroke="#6366f1"
                anchorFill="#ffffff"
                onTransformEnd={() => {
                  const nodes = transformerRef.current?.nodes() || [];
                  if (nodes.length <= 1) return;
                  const updatesById = {};
                  for (const node of nodes) {
                    const id = node.id();
                    const layer = layers.find((l) => l.id === id);
                    if (!layer) continue;
                    const sx = Math.abs(node.scaleX());
                    const sy = Math.abs(node.scaleY());
                    node.scaleX(layer.flipX ? -1 : 1);
                    node.scaleY(layer.flipY ? -1 : 1);
                    const minW = layer.type === 'slot' ? 60 : 12;
                    const minH = layer.type === 'slot' ? 60 : layer.type === 'line' ? 2 : 12;
                    const nextW = Math.max(minW, Math.round(layer.width * sx));
                    const nextH = Math.max(minH, Math.round(layer.height * sy));
                    updatesById[id] = {
                      x: Math.round(node.x() - nextW / 2),
                      y: Math.round(node.y() - nextH / 2),
                      width: nextW,
                      height: nextH,
                      rotation: Math.round(node.rotation())
                    };
                  }
                  onUpdateMultipleLayers(updatesById);
                }}
                boundBoxFunc={(oldBox, newBox) => {
                  const hasSlot = selectedLayers.some((l) => l.type === 'slot');
                  const minSize = hasSlot ? 60 : 12;
                  if (newBox.width < minSize || newBox.height < 2) {
                    return oldBox;
                  }
                  return newBox;
                }}
              />
            </KonvaLayer>
          </Stage>

          {editingTextLayer && (
            <textarea
              className="inline-text-editor"
              autoFocus
              value={editingTextValue}
              onChange={(e) => setEditingTextValue(e.target.value)}
              onBlur={() => {
                onUpdateLayer(editingTextLayer.id, { text: editingTextValue });
                setEditingTextId(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setEditingTextId(null);
                } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                  onUpdateLayer(editingTextLayer.id, { text: editingTextValue });
                  setEditingTextId(null);
                }
              }}
              style={{
                left: editingTextLayer.x,
                top: editingTextLayer.y,
                width: editingTextLayer.width,
                height: editingTextLayer.height,
                fontFamily: editingTextLayer.fontFamily || 'Inter, sans-serif',
                fontSize: `${editingTextLayer.fontSize || 44}px`,
                fontWeight: editingTextLayer.fontWeight || '700',
                color: editingTextLayer.color || '#111827',
                textAlign: editingTextLayer.align || 'center',
                transform: `rotate(${editingTextLayer.rotation || 0}deg)`
              }}
            />
          )}

          {snapGuides.length > 0 && (
            <div className="snap-guides-layer">
              {snapGuides.map((guide, i) => (
                <div
                  key={`${guide.orientation}-${i}`}
                  className={`snap-guide ${guide.orientation}`}
                  style={guide.orientation === 'v' ? { left: guide.pos } : { top: guide.pos }}
                />
              ))}
            </div>
          )}

          {distanceGuides.length > 0 && (
            <div className="distance-guides-layer">
              {distanceGuides.map((d, idx) => (
                <div
                  key={idx}
                  className={`distance-line ${d.orientation}`}
                  style={
                    d.orientation === 'h'
                      ? { left: d.x1, top: d.y1, width: d.x2 - d.x1 }
                      : { left: d.x1, top: d.y1, height: d.y2 - d.y1 }
                  }
                >
                  <span className="distance-badge">{d.dist}px</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {guides.length > 0 && (
          <div className="user-guides-layer">
            {guides.map((guide) => (
              <div
                key={guide.id}
                className={`user-guide ${guide.orientation} ${activeGuideId === guide.id ? 'active' : ''}`}
                style={
                  guide.orientation === 'v'
                    ? { left: stageLeft + guide.pos * zoom }
                    : { top: stageTop + guide.pos * zoom }
                }
                onPointerDown={(e) => startMoveGuide(guide, e)}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  setGuides((prev) => prev.filter((g) => g.id !== guide.id));
                }}
                title="Drag to move · Double-click to remove"
              >
                <span className="user-guide-line" />
                <span className="user-guide-badge">{formatGuidePos(guide.pos)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {isDraggingOver && (
        <div className="canvas-drop-overlay">
          <div className="canvas-drop-card">
            <Upload size={28} />
            <strong>Drop image or sticker to place on canvas</strong>
          </div>
        </div>
      )}

      <div className="preview-hud">
        <Button
          variant={showSamplePhotos ? 'primary' : 'ghost'}
          onClick={() => setShowSamplePhotos((v) => !v)}
          title={t('editor.previewPhotos', 'Preview sample photos inside slots')}
        >
          {showSamplePhotos ? <Eye size={14} /> : <EyeOff size={14} />}
          <span>{t('editor.previewPhotos', 'Preview')}</span>
        </Button>

        <Button
          variant={snapEnabled ? 'primary' : 'ghost'}
          onClick={() => setSnapEnabled((v) => !v)}
          title={t('editor.snapGuides', 'Smart snap guides (hold Alt to bypass)')}
        >
          <Magnet size={14} />
          <span>{t('editor.snapGuides', 'Snap')}</span>
        </Button>

        <Button
          variant={showRulers ? 'primary' : 'ghost'}
          onClick={() => setShowRulers((v) => !v)}
          title={t('editor.rulers', 'Toggle pixel rulers')}
        >
          <Ruler size={14} />
          <span>{t('editor.rulers', 'Rulers')}</span>
        </Button>

        {guides.length > 0 && (
          <Button
            variant="ghost"
            onClick={() => setGuides([])}
            title={t('editor.clearGuides', 'Clear all guides')}
          >
            <X size={14} />
            <span>{t('editor.clearGuides', 'Guides')} ({guides.length})</span>
          </Button>
        )}

        {template.frameImage && (
          <label className="opacity-slider-control" title={t('editor.frameOpacity', 'Frame Opacity')}>
            <span>{t('editor.frameOpacity', 'Frame')}</span>
            <input
              type="range"
              min="0.15"
              max="1"
              step="0.05"
              value={frameOpacity}
              onChange={(e) => setFrameOpacity(Number(e.target.value))}
            />
          </label>
        )}
      </div>

      <div className="zoom-hud">
        <Button
          variant="icon"
          title={t('preview.zoomOut')}
          onClick={() => setZoom(clamp(zoom / 1.15, 0.18, 2.25))}
        >
          -
        </Button>
        <Button title={t('preview.fitToScreen')} onClick={() => fitStage()}>
          {t('preview.fit')}
        </Button>
        <Button title="100%" onClick={() => setZoom(1)}>
          100%
        </Button>
        <Button
          variant="icon"
          title={t('preview.zoomIn')}
          onClick={() => setZoom(clamp(zoom * 1.15, 0.18, 2.25))}
        >
          +
        </Button>
        <span className="zoom-value">{Math.round(zoom * 100)}%</span>
      </div>
    </motion.section>
  );
}

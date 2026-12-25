import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useStore, uid } from '../core/useStore.js';
import { getCanvasPreset } from '../core/constants.js';
import { AppShell } from '../components/AppShell.jsx';
import { AboutModal } from '../components/AboutModal.jsx';
import { TemplateCreationWizard } from '../components/TemplateCreationWizard.jsx';
import { analyzeFrameSlots } from '../core/frameSlotAi.js';
import { useAuthStore } from '../store/authStore.js';
import { isElectron, isMac } from '../core/platform.js';
import { compressToTransparentWebp } from '../utils/compressor.js';
import {
  clamp,
  distributeSlotsEvenly,
  findBestPresetForFrame,
  generateGridLayoutSlots,
  readFileAsDataUrl,
  readImageSize
} from '../components/editor/editorUtils.js';
import {
  createLayer,
  groupLayers,
  hasDecorativeLayers,
  hydrateLayersFromTemplate,
  syncSlotsFromLayers,
  ungroupLayer
} from '../components/editor/layerModel.js';
import { bakeDecorativeLayersToWebp } from '../components/editor/layerCompositor.js';
import { EditorActions, EditorMenu, EditorSaveAction } from '../components/editor/EditorToolbar.jsx';
import { TemplateSettingsPanel } from '../components/editor/TemplateSettingsPanel.jsx';
import { EditorCanvas } from '../components/editor/EditorCanvas.jsx';
import { SlotsAndInspectorPanel } from '../components/editor/SlotsAndInspectorPanel.jsx';
import { SaveSuccessModal } from '../components/editor/SaveSuccessModal.jsx';
import { EditorContextMenu } from '../components/editor/EditorContextMenu.jsx';

export default function EditorScreen({ navigate }) {
  const { t } = useTranslation();
  const user = useAuthStore(state => state.user);
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);
  const location = useLocation();
  const returnTo = location.state?.returnTo || '/';
  const frameRef = useRef(null);
  const imageLayerRef = useRef(null);
  const replacingImageLayerIdRef = useRef(null);

  const template = useStore((store) => store.template);
  const selectedSlotId = useStore((store) => store.selectedSlotId);
  const zoom = useStore((store) => store.zoom);
  const pan = useStore((store) => store.pan);
  const theme = useStore((store) => store.theme);
  const setTemplate = useStore((store) => store.setTemplate);
  const setSelectedSlotId = useStore((store) => store.setSelectedSlotId);
  const setZoom = useStore((store) => store.setZoom);
  const setPan = useStore((store) => store.setPan);
  const resetTemplate = useStore((store) => store.resetTemplate);
  const saveTemplateQuietly = useStore((store) => store.saveTemplateQuietly);
  const showToast = useStore((store) => store.showToast);
  const commitTemplate = useStore((store) => store.commitTemplate);
  const undo = useStore((store) => store.undo);
  const redo = useStore((store) => store.redo);
  const pastTemplates = useStore((store) => store.pastTemplates);
  const futureTemplates = useStore((store) => store.futureTemplates);

  const [activeTool, setActiveTool] = useState('select');
  const [selectedLayerIds, setSelectedLayerIds] = useState(() =>
    selectedSlotId ? [selectedSlotId] : []
  );
  const [contextMenu, setContextMenu] = useState(null);
  const [hasClipboard, setHasClipboard] = useState(false);
  const clipboardRef = useRef([]);
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [showSaveSuccessModal, setShowSaveSuccessModal] = useState(false);
  const [saveStatus, setSaveStatus] = useState(() =>
    template.id === 'default-template' ? 'unsaved' : 'saved'
  );
  const [isWizardOpen, setIsWizardOpen] = useState(false);

  useEffect(() => {
    const isExplicitAction = location.state?.isExplicitEdit;
    if (!isExplicitAction) {
      resetTemplate();
    }
  }, [location.state?.isExplicitEdit, resetTemplate]);

  const layers = useMemo(() => hydrateLayersFromTemplate(template), [template]);
  const selectedLayer = useMemo(
    () => layers.find((l) => l.id === selectedLayerIds[0]) || null,
    [layers, selectedLayerIds]
  );
  const selectedPreset = useMemo(() => getCanvasPreset(template.presetId), [template.presetId]);

  const setSelection = useCallback(
    (ids) => {
      const clean = Array.from(new Set(ids)).filter(Boolean);
      setSelectedLayerIds(clean);
      setSelectedSlotId(clean[0] || null);
    },
    [setSelectedSlotId]
  );

  const selectLayer = useCallback(
    (layerId, additive = false) => {
      if (!layerId) {
        setSelection([]);
        return;
      }
      if (additive) {
        setSelectedLayerIds((prev) => {
          const exists = prev.includes(layerId);
          const next = exists ? prev.filter((id) => id !== layerId) : [...prev, layerId];
          setSelectedSlotId(next[0] || null);
          return next;
        });
      } else {
        setSelection([layerId]);
      }
    },
    [setSelection, setSelectedSlotId]
  );

  const updateTemplate = useCallback(
    (nextTemplate, commit = true) => {
      if (commit) commitTemplate();
      setSaveStatus('unsaved');
      setTemplate(nextTemplate);
      setTimeout(saveTemplateQuietly, 0);
    },
    [commitTemplate, setTemplate, saveTemplateQuietly]
  );

  const updateLayers = useCallback(
    (nextLayers, extraTemplateFields = {}, commit = true) => {
      updateTemplate(
        {
          ...template,
          ...extraTemplateFields,
          layers: nextLayers,
          slots: syncSlotsFromLayers(nextLayers)
        },
        commit
      );
    },
    [template, updateTemplate]
  );

  const addLayer = useCallback(
    (type, overrides = {}) => {
      const countOfType = layers.filter((l) => l.type === type).length + 1;
      const newLayer = createLayer(
        type,
        {
          name: `${type === 'slot' ? 'Slot' : type[0].toUpperCase() + type.slice(1)} ${countOfType}`,
          ...overrides
        },
        uid
      );
      newLayer.x = clamp(newLayer.x, 0, Math.max(0, template.width - newLayer.width));
      newLayer.y = clamp(newLayer.y, 0, Math.max(0, template.height - newLayer.height));
      updateLayers([...layers, newLayer]);
      setSelection([newLayer.id]);
    },
    [layers, template.width, template.height, updateLayers, setSelection]
  );

  const updateLayer = useCallback(
    (layerId, updates, commit = true) => {
      const nextLayers = layers.map((layer) => {
        if (layer.id !== layerId) return layer;
        const next = { ...layer, ...updates };
        if (next.type === 'slot') {
          next.x = clamp(Number(next.x) || 0, 0, template.width - 60);
          next.y = clamp(Number(next.y) || 0, 0, template.height - 60);
          next.width = clamp(Number(next.width) || 60, 60, template.width - next.x);
          next.height = clamp(Number(next.height) || 60, 60, template.height - next.y);
          next.radius = clamp(Number(next.radius) || 0, 0, 160);
        } else {
          next.width = Math.max(12, Number(next.width) || 12);
          next.height = Math.max(2, Number(next.height) || 2);
        }
        next.rotation = Number(next.rotation) || 0;
        return next;
      });
      updateLayers(nextLayers, {}, commit);
    },
    [layers, template.width, template.height, updateLayers]
  );

  const updateMultipleLayers = useCallback(
    (updatesById, commit = true) => {
      const nextLayers = layers.map((layer) => {
        const updates = updatesById[layer.id];
        if (!updates) return layer;
        const next = { ...layer, ...updates };
        if (next.type === 'slot') {
          next.x = clamp(Number(next.x) || 0, 0, template.width - 60);
          next.y = clamp(Number(next.y) || 0, 0, template.height - 60);
          next.width = clamp(Number(next.width) || 60, 60, template.width - next.x);
          next.height = clamp(Number(next.height) || 60, 60, template.height - next.y);
          next.radius = clamp(Number(next.radius) || 0, 0, 160);
        } else {
          next.width = Math.max(12, Number(next.width) || 12);
          next.height = Math.max(2, Number(next.height) || 2);
        }
        next.rotation = Number(next.rotation) || 0;
        return next;
      });
      updateLayers(nextLayers, {}, commit);
    },
    [layers, template.width, template.height, updateLayers]
  );

  const deleteLayer = useCallback(
    (layerIds) => {
      const idsToDelete = Array.isArray(layerIds) ? layerIds : [layerIds];
      const nextLayers = layers.filter((layer) => !idsToDelete.includes(layer.id));
      updateLayers(nextLayers);
      const remaining = selectedLayerIds.filter((id) => !idsToDelete.includes(id));
      setSelection(remaining.length > 0 ? remaining : nextLayers[0]?.id ? [nextLayers[0].id] : []);
    },
    [layers, selectedLayerIds, updateLayers, setSelection]
  );

  const duplicateLayer = useCallback(() => {
    const targets = layers.filter((l) => selectedLayerIds.includes(l.id));
    if (targets.length === 0) return;
    const copies = targets.map((tLayer) => ({
      ...tLayer,
      id: uid(),
      name: `${tLayer.name} Copy`,
      x: clamp(tLayer.x + 24, 0, Math.max(0, template.width - tLayer.width)),
      y: clamp(tLayer.y + 24, 0, Math.max(0, template.height - tLayer.height))
    }));
    updateLayers([...layers, ...copies]);
    setSelection(copies.map((c) => c.id));
  }, [layers, selectedLayerIds, template.width, template.height, updateLayers, setSelection]);

  const moveLayer = useCallback(
    (direction) => {
      const index = layers.findIndex((l) => l.id === selectedSlotId);
      const nextIndex = index + direction;
      if (index < 0 || nextIndex < 0 || nextIndex >= layers.length) return;
      const nextLayers = [...layers];
      const [moved] = nextLayers.splice(index, 1);
      nextLayers.splice(nextIndex, 0, moved);
      updateLayers(nextLayers);
    },
    [layers, selectedSlotId, updateLayers]
  );

  const reorderLayers = useCallback(
    (fromIndex, toIndex) => {
      if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return;
      const nextLayers = [...layers];
      const [moved] = nextLayers.splice(fromIndex, 1);
      nextLayers.splice(toIndex, 0, moved);
      updateLayers(nextLayers);
    },
    [layers, updateLayers]
  );

  const sendLayerEdge = useCallback(
    (toFront) => {
      if (!selectedSlotId) return;
      const index = layers.findIndex((l) => l.id === selectedSlotId);
      if (index < 0) return;
      const nextLayers = [...layers];
      const [moved] = nextLayers.splice(index, 1);
      if (toFront) nextLayers.push(moved);
      else nextLayers.unshift(moved);
      updateLayers(nextLayers);
    },
    [layers, selectedSlotId, updateLayers]
  );

  const copySelectedLayers = useCallback(() => {
    const targets = layers.filter((l) => selectedLayerIds.includes(l.id));
    if (targets.length === 0) return;
    clipboardRef.current = JSON.parse(JSON.stringify(targets));
    setHasClipboard(true);
    showToast(`Copied ${targets.length} layer${targets.length > 1 ? 's' : ''}`, 'info');
  }, [layers, selectedLayerIds, showToast]);

  const pasteClipboardLayers = useCallback(() => {
    if (!clipboardRef.current.length) return;
    const cloneWithNewIds = (l) => ({
      ...l,
      id: uid(),
      children: Array.isArray(l.children) ? l.children.map(cloneWithNewIds) : undefined
    });
    const copies = clipboardRef.current.map((item) => {
      const cloned = cloneWithNewIds(item);
      return {
        ...cloned,
        name: `${cloned.name} Copy`,
        x: clamp(cloned.x + 24, 0, Math.max(0, template.width - cloned.width)),
        y: clamp(cloned.y + 24, 0, Math.max(0, template.height - cloned.height))
      };
    });
    updateLayers([...layers, ...copies]);
    setSelection(copies.map((c) => c.id));
  }, [layers, template.width, template.height, updateLayers, setSelection]);

  const groupSelectedLayers = useCallback(() => {
    const result = groupLayers(layers, selectedLayerIds, uid);
    if (!result) return;
    updateLayers(result.layers);
    setSelection([result.groupId]);
  }, [layers, selectedLayerIds, updateLayers, setSelection]);

  const ungroupSelectedLayer = useCallback(
    (targetId = selectedLayerIds[0]) => {
      if (!targetId) return;
      const result = ungroupLayer(layers, targetId);
      if (!result) return;
      updateLayers(result.layers);
      setSelection(result.childIds);
    },
    [layers, selectedLayerIds, updateLayers, setSelection]
  );

  const flipSelectedLayers = useCallback(
    (axis) => {
      const prop = axis === 'x' ? 'flipX' : 'flipY';
      const updatesById = {};
      for (const l of layers) {
        if (selectedLayerIds.includes(l.id)) {
          updatesById[l.id] = { [prop]: !l[prop] };
        }
      }
      if (Object.keys(updatesById).length > 0) {
        updateMultipleLayers(updatesById);
      }
    },
    [layers, selectedLayerIds, updateMultipleLayers]
  );

  const alignSelectedLayers = useCallback(
    (mode) => {
      const targets = layers.filter((l) => selectedLayerIds.includes(l.id) && !l.locked);
      if (targets.length < 2) return;
      const minX = Math.min(...targets.map((l) => l.x));
      const minY = Math.min(...targets.map((l) => l.y));
      const maxX = Math.max(...targets.map((l) => l.x + l.width));
      const maxY = Math.max(...targets.map((l) => l.y + l.height));
      const centerX = (minX + maxX) / 2;
      const centerY = (minY + maxY) / 2;

      const updatesById = {};
      for (const l of targets) {
        if (mode === 'left') updatesById[l.id] = { x: minX };
        else if (mode === 'right') updatesById[l.id] = { x: maxX - l.width };
        else if (mode === 'centerH') updatesById[l.id] = { x: Math.round(centerX - l.width / 2) };
        else if (mode === 'top') updatesById[l.id] = { y: minY };
        else if (mode === 'bottom') updatesById[l.id] = { y: maxY - l.height };
        else if (mode === 'centerV') updatesById[l.id] = { y: Math.round(centerY - l.height / 2) };
      }
      updateMultipleLayers(updatesById);
    },
    [layers, selectedLayerIds, updateMultipleLayers]
  );

  const changeCanvasPreset = useCallback(
    (presetId) => {
      const preset = getCanvasPreset(presetId);
      const targetDpi = preset.dpi || 300;
      const newWidth = Math.round((preset.mmWidth / 25.4) * targetDpi);
      const newHeight = Math.round((preset.mmHeight / 25.4) * targetDpi);
      const previousWidth = template.width || preset.width;
      const previousHeight = template.height || preset.height;
      const scaleX = newWidth / previousWidth;
      const scaleY = newHeight / previousHeight;

      const nextLayers = layers.map((layer) => ({
        ...layer,
        x: Math.round(layer.x * scaleX),
        y: Math.round(layer.y * scaleY),
        width: Math.max(layer.type === 'slot' ? 60 : 12, Math.round(layer.width * scaleX)),
        height: Math.max(layer.type === 'slot' ? 60 : 4, Math.round(layer.height * scaleY))
      }));

      updateLayers(nextLayers, {
        presetId: preset.id,
        dpi: targetDpi,
        width: newWidth,
        height: newHeight
      });
      setPan({ x: 0, y: 0 });
    },
    [template.width, template.height, layers, updateLayers, setPan]
  );

  const applyAiResult = useCallback(
    (nextTemplate, result) => {
      const decorative = hydrateLayersFromTemplate(nextTemplate).filter((l) => l.type !== 'slot');
      const slotLayers = result.slots.map((s) => ({ ...s, type: 'slot', opacity: 1, visible: true, locked: false }));
      const nextLayers = [...slotLayers, ...decorative];
      updateTemplate({ ...nextTemplate, layers: nextLayers, slots: result.slots });
      setSelectedSlotId(result.slots[0]?.id || null);
      const detail = result.mode !== 'analyzing' ? `\n${result.slots.length} slots` : '';
      showToast(`${result.message}${detail}`, result.mode === 'fallback' ? 'warning' : 'success');
    },
    [updateTemplate, setSelectedSlotId, showToast]
  );

  const uploadFrameFile = useCallback(
    async (file) => {
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        showToast('Please upload a PNG, WebP, or JPG frame file.', 'error');
        return;
      }

      try {
        showToast('Compressing image...', 'info');
        const compressedBlob = await compressToTransparentWebp(file, 2);
        const frameImage = await readFileAsDataUrl(compressedBlob);
        const frameSize = await readImageSize(frameImage);
        const preset = findBestPresetForFrame(frameSize);
        const nextTemplate = {
          ...template,
          frameImage,
          presetId: preset.id,
          dpi: preset.dpi,
          width: preset.width,
          height: preset.height
        };
        setPan({ x: 0, y: 0 });
        showToast(`Canvas preset set to ${preset.name}.\nAnalyzing the frame...`, 'info');
        const result = await analyzeFrameSlots(frameImage, nextTemplate);
        applyAiResult(nextTemplate, result);
      } catch (err) {
        console.error(err);
        showToast('Failed to process frame image.', 'error');
      }
    },
    [template, setPan, showToast, applyAiResult]
  );

  const handleImageLayerFile = useCallback(
    async (file, dropPoint = null) => {
      if (!file || !file.type.startsWith('image/')) return;
      try {
        const compressed = await compressToTransparentWebp(file, 2);
        const src = await readFileAsDataUrl(compressed);
        const size = await readImageSize(src);
        const maxDim = Math.min(template.width, template.height) * 0.45;
        const scale = Math.min(1, maxDim / Math.max(size.width, size.height));
        const w = Math.max(40, Math.round(size.width * scale));
        const h = Math.max(40, Math.round(size.height * scale));

        if (replacingImageLayerIdRef.current) {
          const targetId = replacingImageLayerIdRef.current;
          replacingImageLayerIdRef.current = null;
          updateLayer(targetId, { src, width: w, height: h });
        } else {
          const x = dropPoint
            ? Math.round(clamp(dropPoint.x - w / 2, 0, Math.max(0, template.width - w)))
            : Math.round((template.width - w) / 2);
          const y = dropPoint
            ? Math.round(clamp(dropPoint.y - h / 2, 0, Math.max(0, template.height - h)))
            : Math.round((template.height - h) / 2);
          addLayer('image', {
            src,
            width: w,
            height: h,
            x,
            y
          });
          setActiveTool('select');
        }
      } catch (err) {
        console.error(err);
        showToast('Failed to load image.', 'error');
      }
    },
    [template.width, template.height, addLayer, updateLayer, showToast]
  );

  const matchSlots = useCallback(async () => {
    showToast('Analyzing frame slots...', 'info');
    const result = await analyzeFrameSlots(template.frameImage, template);
    applyAiResult(template, result);
  }, [template, showToast, applyAiResult]);

  const applyLayout = useCallback(
    (cols, rows, margin, gap, radius = 0) => {
      const slotLayers = generateGridLayoutSlots(
        cols,
        rows,
        template.width,
        template.height,
        margin,
        gap,
        uid,
        radius
      ).map((s) => ({ ...s, type: 'slot', opacity: 1, visible: true, locked: false }));
      const decorative = layers.filter((l) => l.type !== 'slot');
      updateLayers([...slotLayers, ...decorative]);
      setSelectedSlotId(slotLayers[0]?.id || null);
      showToast(`Applied ${cols}×${rows} layout (${slotLayers.length} slots)`, 'success');
    },
    [template.width, template.height, layers, updateLayers, setSelectedSlotId, showToast]
  );

  const distributeSlots = useCallback(
    (axis) => {
      const slotLayers = layers.filter((l) => l.type === 'slot');
      if (slotLayers.length < 3) return;
      const distributed = distributeSlotsEvenly(slotLayers, axis);
      const map = new Map(distributed.map((s) => [s.id, s]));
      updateLayers(layers.map((l) => map.get(l.id) || l));
    },
    [layers, updateLayers]
  );

  const matchSlotSizes = useCallback(() => {
    const slotLayers = layers.filter((l) => l.type === 'slot');
    if (slotLayers.length < 2) return;
    const refSlot = selectedLayer?.type === 'slot' ? selectedLayer : slotLayers[0];
    const w = clamp(refSlot.width, 60, template.width);
    const h = clamp(refSlot.height, 60, template.height);
    const nextLayers = layers.map((l) =>
      l.type === 'slot'
        ? {
            ...l,
            width: w,
            height: h,
            x: clamp(l.x, 0, template.width - w),
            y: clamp(l.y, 0, template.height - h)
          }
        : l
    );
    updateLayers(nextLayers);
    showToast(`Matched all slots to ${Math.round(w)}×${Math.round(h)}`, 'success');
  }, [layers, selectedLayer, template.width, template.height, updateLayers, showToast]);

  const applyCornerRadiusToAllSlots = useCallback(
    (nextRadius) => {
      const safeRadius = clamp(Number(nextRadius) || 0, 0, 160);
      const nextLayers = layers.map((l) => (l.type === 'slot' ? { ...l, radius: safeRadius } : l));
      updateLayers(nextLayers);
    },
    [layers, updateLayers]
  );

  const saveTemplateToBackend = useCallback(
    async (quietArg = false) => {
      const quiet = quietArg === true;
      if (!isElectron() && (!isAuthenticated || !user?.id)) {
        if (!quiet) showToast('Please log in to save templates to the cloud.', 'warning');
        return;
      }

      if (!quiet) {
        setSaveStatus('saving');
        showToast('Saving template...', 'info');
      }
      try {
        let templateToSave = {
          ...template,
          layers,
          slots: syncSlotsFromLayers(layers)
        };

        if (hasDecorativeLayers(layers) || (template.backgroundColor && template.backgroundColor !== '#ffffff')) {
          const bakedFrameImage = await bakeDecorativeLayersToWebp(templateToSave, layers);
          templateToSave = { ...templateToSave, frameImage: bakedFrameImage };
        }

        const saveMethod = useStore.getState().saveTemplate;
        const { success, error } = await saveMethod(templateToSave, user?.id || 'local', null);
        if (!success) {
          throw new Error(error || 'Failed to save to cloud');
        }
        saveTemplateQuietly();
        if (!quiet) {
          setSaveStatus('saved');
          showToast('Template successfully saved!', 'success');
          setShowSaveSuccessModal(true);
        }
      } catch (err) {
        console.error(err);
        if (!quiet) {
          setSaveStatus('unsaved');
          showToast(err.message || 'Failed to save template.', 'error');
        }
      }
    },
    [isAuthenticated, user?.id, template, layers, saveTemplateQuietly, showToast]
  );

  const electronHandlersRef = useRef({});
  electronHandlersRef.current = {
    'new-template': () => {
      resetTemplate();
      showToast('Started new template', 'success');
    },
    'save-template': () => saveTemplateToBackend(),
    'upload-frame': () => frameRef.current?.click(),
    undo: () => undo(),
    redo: () => redo(),
    about: () => setShowAboutModal(true)
  };

  useEffect(() => {
    if (isElectron() && isMac() && window.electronAPI?.editor) {
      window.electronAPI.editor.setMenu(true);
      const removeListener = window.electronAPI.editor.onAction((action) => {
        electronHandlersRef.current[action]?.();
      });
      return () => {
        removeListener();
        window.electronAPI.editor.setMenu(false);
      };
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      const target = e.target;
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable
      ) {
        return;
      }

      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (mod && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && key === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if (mod && key === 's') {
        e.preventDefault();
        saveTemplateToBackend();
        return;
      }
      if (mod && key === 'c' && selectedLayerIds.length > 0) {
        e.preventDefault();
        copySelectedLayers();
        return;
      }
      if (mod && key === 'v' && clipboardRef.current.length > 0) {
        e.preventDefault();
        pasteClipboardLayers();
        return;
      }
      if (mod && key === 'g') {
        e.preventDefault();
        if (e.shiftKey && selectedLayer?.type === 'group') {
          ungroupSelectedLayer(selectedLayer.id);
        } else if (selectedLayerIds.length >= 2) {
          groupSelectedLayers();
        }
        return;
      }
      if (mod && key === 'd' && selectedLayerIds.length > 0) {
        e.preventDefault();
        duplicateLayer();
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedLayerIds.length > 0) {
        e.preventDefault();
        deleteLayer(selectedLayerIds);
        return;
      }
      if (e.key === 'Escape') {
        setActiveTool('select');
        setSelection([]);
        setContextMenu(null);
        return;
      }

      // Single-key tool shortcuts
      if (!mod && !e.altKey) {
        if (key === 'v') { setActiveTool('select'); return; }
        if (key === 's') { setActiveTool('slot'); return; }
        if (key === 'r') { setActiveTool('rect'); return; }
        if (key === 'o') { setActiveTool('ellipse'); return; }
        if (key === 'k') { setActiveTool('star'); return; }
        if (key === 'p') { setActiveTool('polygon'); return; }
        if (key === 'l') { setActiveTool('line'); return; }
        if (key === 'a') { setActiveTool('arrow'); return; }
        if (key === 't') { setActiveTool('text'); return; }
        if (key === 'i') {
          replacingImageLayerIdRef.current = null;
          imageLayerRef.current?.click();
          return;
        }
        if (key === 'h') { setActiveTool('hand'); return; }
      }

      if (selectedLayerIds.length > 0 && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
        const dy = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0;
        const updatesById = {};
        for (const l of layers) {
          if (selectedLayerIds.includes(l.id) && !l.locked) {
            updatesById[l.id] = { x: l.x + dx, y: l.y + dy };
          }
        }
        if (Object.keys(updatesById).length > 0) {
          updateMultipleLayers(updatesById);
        }
      }
    };

    const handlePaste = (e) => {
      const target = e.target;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            handleImageLayerFile(file);
            return;
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('paste', handlePaste);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('paste', handlePaste);
    };
  }, [
    undo,
    redo,
    saveTemplateToBackend,
    copySelectedLayers,
    pasteClipboardLayers,
    groupSelectedLayers,
    ungroupSelectedLayer,
    duplicateLayer,
    deleteLayer,
    selectedLayer,
    selectedLayerIds,
    layers,
    setSelection,
    updateMultipleLayers,
    handleImageLayerFile
  ]);

  return (
    <AppShell
      title={t('editor.title')}
      menu={
        <EditorMenu
          navigate={navigate}
          onNewTemplate={() => setIsWizardOpen(true)}
          onSave={saveTemplateToBackend}
          onUploadFrame={() => frameRef.current?.click()}
          onUndo={undo}
          onRedo={redo}
          pastCount={pastTemplates.length}
          futureCount={futureTemplates.length}
        />
      }
      actions={
        <EditorActions
          pastCount={pastTemplates.length}
          futureCount={futureTemplates.length}
          onUndo={undo}
          onRedo={redo}
        />
      }
      rightActions={
        <EditorSaveAction
          saveStatus={saveStatus}
          onSave={saveTemplateToBackend}
        />
      }
      showBackButton
      onBack={() => navigate(returnTo)}
      statusLabel={
        saveStatus === 'saving'
          ? t('editor.savingCloud')
          : saveStatus === 'saved'
            ? t('editor.savedCloud')
            : t('editor.notSavedCloud')
      }
      statusBar={<div>{template.width} × {template.height} px · {selectedPreset.name}</div>}
      statusBarRight={
        <div>
          Part of{' '}
          <a
            href="https://arwndoprtma.space"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: 'inherit', textDecoration: 'none' }}
          >
            arwndoprtma.space
          </a>
        </div>
      }
    >
      <main className="editor-layout">
        <TemplateSettingsPanel
          template={template}
          layers={layers}
          selectedLayerIds={selectedLayerIds}
          selectedPreset={selectedPreset}
          frameInputRef={frameRef}
          onSelectLayer={selectLayer}
          onAddSlot={() => addLayer('slot')}
          onReorderLayers={reorderLayers}
          onUpdateLayer={updateLayer}
          onDeleteLayer={deleteLayer}
          onUpdateTemplate={updateTemplate}
          onChangePreset={changeCanvasPreset}
          onUploadFrameFile={uploadFrameFile}
          onMatchSlots={matchSlots}
          onContextMenu={setContextMenu}
        />

        <EditorCanvas
          template={template}
          layers={layers}
          selectedLayerIds={selectedLayerIds}
          activeTool={activeTool}
          zoom={zoom}
          pan={pan}
          theme={theme}
          setZoom={setZoom}
          setPan={setPan}
          setActiveTool={setActiveTool}
          onSelectLayer={selectLayer}
          onSelectMany={setSelection}
          onAddLayer={addLayer}
          onUpdateLayer={updateLayer}
          onUpdateMultipleLayers={updateMultipleLayers}
          onPickImageLayer={() => {
            replacingImageLayerIdRef.current = null;
            imageLayerRef.current?.click();
          }}
          onDropImageLayer={handleImageLayerFile}
          onContextMenu={setContextMenu}
        />

        <SlotsAndInspectorPanel
          template={template}
          layers={layers}
          selectedLayer={selectedLayer}
          selectedLayers={layers.filter((l) => selectedLayerIds.includes(l.id))}
          onDuplicateLayer={duplicateLayer}
          onMoveLayer={moveLayer}
          onUpdateLayer={updateLayer}
          onDeleteLayer={deleteLayer}
          onReplaceImageLayer={(layerId) => {
            replacingImageLayerIdRef.current = layerId;
            imageLayerRef.current?.click();
          }}
          onGroupSelected={groupSelectedLayers}
          onUngroupSelected={ungroupSelectedLayer}
          onFlipSelected={flipSelectedLayers}
          onAlignSelected={alignSelectedLayers}
          onApplyLayout={applyLayout}
          onDistributeSlots={distributeSlots}
          onMatchSlotSizes={matchSlotSizes}
          onApplyCornerRadiusAll={applyCornerRadiusToAllSlots}
        />
      </main>

      <EditorContextMenu
        menu={contextMenu}
        selectedCount={selectedLayerIds.length}
        targetLayer={
          contextMenu?.layerId ? layers.find((l) => l.id === contextMenu.layerId) : selectedLayer
        }
        hasClipboard={hasClipboard}
        onClose={() => setContextMenu(null)}
        onCopy={copySelectedLayers}
        onPaste={pasteClipboardLayers}
        onDuplicate={duplicateLayer}
        onBringToFront={() => sendLayerEdge(true)}
        onBringForward={() => moveLayer(1)}
        onSendBackward={() => moveLayer(-1)}
        onSendToBack={() => sendLayerEdge(false)}
        onGroup={groupSelectedLayers}
        onUngroup={() => ungroupSelectedLayer(contextMenu?.layerId || selectedLayerIds[0])}
        onFlipH={() => flipSelectedLayers('x')}
        onFlipV={() => flipSelectedLayers('y')}
        onToggleLock={(l) => updateLayer(l.id, { locked: !l.locked })}
        onToggleVisible={(l) => updateLayer(l.id, { visible: l.visible === false })}
        onDelete={() => deleteLayer(selectedLayerIds)}
      />

      <input
        ref={imageLayerRef}
        className="hidden-file"
        type="file"
        accept="image/png,image/webp,image/jpeg,image/svg+xml"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleImageLayerFile(file);
          e.target.value = '';
        }}
      />

      <SaveSuccessModal
        isOpen={showSaveSuccessModal}
        onContinue={() => setShowSaveSuccessModal(false)}
        onGoCatalog={() => navigate('/')}
      />

      {showAboutModal && <AboutModal onClose={() => setShowAboutModal(false)} />}

      <TemplateCreationWizard
        isOpen={isWizardOpen}
        onClose={() => setIsWizardOpen(false)}
        onOpenAdvanced={(initialTemplate) => {
          if (initialTemplate) {
            setTemplate(initialTemplate);
          } else {
            resetTemplate();
          }
        }}
      />
    </AppShell>
  );
}

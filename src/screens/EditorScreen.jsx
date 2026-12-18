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
import { EditorActions, EditorMenu } from '../components/editor/EditorToolbar.jsx';
import { TemplateSettingsPanel } from '../components/editor/TemplateSettingsPanel.jsx';
import { EditorCanvas } from '../components/editor/EditorCanvas.jsx';
import { SlotsAndInspectorPanel } from '../components/editor/SlotsAndInspectorPanel.jsx';
import { SaveSuccessModal } from '../components/editor/SaveSuccessModal.jsx';

export default function EditorScreen({ navigate }) {
  const { t } = useTranslation();
  const { user, isAuthenticated } = useAuthStore();
  const location = useLocation();
  const returnTo = location.state?.returnTo || '/';
  const frameRef = useRef(null);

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

  const selectedSlot = useMemo(
    () => template.slots.find((slot) => slot.id === selectedSlotId) || null,
    [template.slots, selectedSlotId]
  );
  const selectedPreset = useMemo(() => getCanvasPreset(template.presetId), [template.presetId]);

  const updateTemplate = useCallback(
    (nextTemplate, commit = true) => {
      if (commit) commitTemplate();
      setSaveStatus('unsaved');
      setTemplate(nextTemplate);
      setTimeout(saveTemplateQuietly, 0);
    },
    [commitTemplate, setTemplate, saveTemplateQuietly]
  );

  const updateSlot = useCallback(
    (slotId, updates, commit = true) => {
      const slots = template.slots.map((slot) => {
        if (slot.id !== slotId) return slot;
        const next = { ...slot, ...updates };
        next.x = clamp(Number(next.x) || 0, 0, template.width - 60);
        next.y = clamp(Number(next.y) || 0, 0, template.height - 60);
        next.width = clamp(Number(next.width) || 60, 60, template.width - next.x);
        next.height = clamp(Number(next.height) || 60, 60, template.height - next.y);
        next.rotation = Number(next.rotation) || 0;
        next.radius = clamp(Number(next.radius) || 0, 0, 160);
        return next;
      });
      updateTemplate({ ...template, slots }, commit);
    },
    [template, updateTemplate]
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

      const slots = template.slots.map((slot) => {
        const next = {
          ...slot,
          x: Math.round(slot.x * scaleX),
          y: Math.round(slot.y * scaleY),
          width: Math.round(slot.width * scaleX),
          height: Math.round(slot.height * scaleY)
        };
        next.width = clamp(next.width, 60, newWidth);
        next.height = clamp(next.height, 60, newHeight);
        next.x = clamp(next.x, 0, newWidth - next.width);
        next.y = clamp(next.y, 0, newHeight - next.height);
        return next;
      });

      updateTemplate({
        ...template,
        presetId: preset.id,
        dpi: targetDpi,
        width: newWidth,
        height: newHeight,
        slots
      });
      setPan({ x: 0, y: 0 });
    },
    [template, updateTemplate, setPan]
  );

  const applyAiResult = useCallback(
    (nextTemplate, result) => {
      updateTemplate({ ...nextTemplate, slots: result.slots });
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

  const matchSlots = useCallback(async () => {
    showToast('Analyzing frame slots...', 'info');
    const result = await analyzeFrameSlots(template.frameImage, template);
    applyAiResult(template, result);
  }, [template, showToast, applyAiResult]);

  const addSlot = useCallback(
    (radius = 0) => {
      const slot = {
        id: uid(),
        name: `Slot ${template.slots.length + 1}`,
        x: 86,
        y: 100,
        width: Math.min(430, Math.max(60, template.width - 120)),
        height: Math.min(320, Math.max(60, template.height - 160)),
        rotation: 0,
        radius: clamp(Number(radius) || 0, 0, 160),
        fit: 'cover'
      };
      updateTemplate({ ...template, slots: [...template.slots, slot] });
      setSelectedSlotId(slot.id);
    },
    [template, updateTemplate, setSelectedSlotId]
  );

  const deleteSlot = useCallback(
    (slotId) => {
      const slots = template.slots.filter((slot) => slot.id !== slotId);
      updateTemplate({ ...template, slots });
      if (selectedSlotId === slotId) setSelectedSlotId(slots[0]?.id || null);
    },
    [template, selectedSlotId, updateTemplate, setSelectedSlotId]
  );

  const duplicateSlot = useCallback(() => {
    if (!selectedSlot) return;
    const copy = {
      ...selectedSlot,
      id: uid(),
      name: `${selectedSlot.name} Copy`,
      x: clamp(selectedSlot.x + 24, 0, template.width - selectedSlot.width),
      y: clamp(selectedSlot.y + 24, 0, template.height - selectedSlot.height)
    };
    updateTemplate({ ...template, slots: [...template.slots, copy] });
    setSelectedSlotId(copy.id);
  }, [selectedSlot, template, updateTemplate, setSelectedSlotId]);

  const moveLayer = useCallback(
    (direction) => {
      const index = template.slots.findIndex((slot) => slot.id === selectedSlotId);
      const nextIndex = index + direction;
      if (index < 0 || nextIndex < 0 || nextIndex >= template.slots.length) return;
      const slots = [...template.slots];
      const [slot] = slots.splice(index, 1);
      slots.splice(nextIndex, 0, slot);
      updateTemplate({ ...template, slots });
    },
    [template, selectedSlotId, updateTemplate]
  );

  const reorderSlots = useCallback(
    (fromIndex, toIndex) => {
      if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return;
      const slots = [...template.slots];
      const [moved] = slots.splice(fromIndex, 1);
      slots.splice(toIndex, 0, moved);
      updateTemplate({ ...template, slots });
    },
    [template, updateTemplate]
  );

  const applyLayout = useCallback(
    (cols, rows, margin, gap, radius = 0) => {
      const slots = generateGridLayoutSlots(
        cols,
        rows,
        template.width,
        template.height,
        margin,
        gap,
        uid,
        radius
      );
      updateTemplate({ ...template, slots });
      setSelectedSlotId(slots[0]?.id || null);
      showToast(`Applied ${cols}×${rows} layout (${slots.length} slots)`, 'success');
    },
    [template, updateTemplate, setSelectedSlotId, showToast]
  );

  const applyCornerRadiusToAllSlots = useCallback(
    (nextRadius) => {
      const safeRadius = clamp(Number(nextRadius) || 0, 0, 160);
      const slots = template.slots.map((slot) => ({
        ...slot,
        radius: safeRadius
      }));
      updateTemplate({ ...template, slots });
    },
    [template, updateTemplate]
  );

  const distributeSlots = useCallback(
    (axis) => {
      if (template.slots.length < 3) return;
      const slots = distributeSlotsEvenly(template.slots, axis);
      updateTemplate({ ...template, slots });
    },
    [template, updateTemplate]
  );

  const matchSlotSizes = useCallback(() => {
    if (template.slots.length < 2) return;
    const refSlot = selectedSlot || template.slots[0];
    const slots = template.slots.map((slot) => {
      const w = clamp(refSlot.width, 60, template.width);
      const h = clamp(refSlot.height, 60, template.height);
      return {
        ...slot,
        width: w,
        height: h,
        x: clamp(slot.x, 0, template.width - w),
        y: clamp(slot.y, 0, template.height - h)
      };
    });
    updateTemplate({ ...template, slots });
    showToast(`Matched all slots to ${Math.round(refSlot.width)}×${Math.round(refSlot.height)}`, 'success');
  }, [template, selectedSlot, updateTemplate, showToast]);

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
        const saveMethod = useStore.getState().saveTemplate;
        const { success, error } = await saveMethod(template, user?.id || 'local', null);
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
    [isAuthenticated, user?.id, template, saveTemplateQuietly, showToast]
  );

  // Keep latest handlers in a ref so Electron menu registers once on mount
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

  // Global Editor Keyboard Shortcuts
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
      if (mod && key === 'd' && selectedSlot) {
        e.preventDefault();
        duplicateSlot();
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedSlot) {
        e.preventDefault();
        deleteSlot(selectedSlot.id);
        return;
      }
      if (e.key === 'Escape' && selectedSlot) {
        setSelectedSlotId(null);
        return;
      }

      if (selectedSlot && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
        const dy = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0;
        updateSlot(selectedSlot.id, {
          x: selectedSlot.x + dx,
          y: selectedSlot.y + dy
        });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo, saveTemplateToBackend, duplicateSlot, deleteSlot, selectedSlot, setSelectedSlotId, updateSlot]);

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
          navigate={navigate}
          returnTo={returnTo}
          templateId={template.id}
          saveStatus={saveStatus}
          pastCount={pastTemplates.length}
          futureCount={futureTemplates.length}
          onUndo={undo}
          onRedo={redo}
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
          selectedPreset={selectedPreset}
          frameInputRef={frameRef}
          onUpdateTemplate={updateTemplate}
          onChangePreset={changeCanvasPreset}
          onUploadFrameFile={uploadFrameFile}
          onMatchSlots={matchSlots}
        />

        <EditorCanvas
          template={template}
          selectedSlotId={selectedSlotId}
          zoom={zoom}
          pan={pan}
          theme={theme}
          setZoom={setZoom}
          setPan={setPan}
          setSelectedSlotId={setSelectedSlotId}
          commitTemplate={commitTemplate}
          onUpdateSlot={updateSlot}
          onUploadFrameFile={uploadFrameFile}
        />

        <SlotsAndInspectorPanel
          template={template}
          selectedSlot={selectedSlot}
          selectedSlotId={selectedSlotId}
          setSelectedSlotId={setSelectedSlotId}
          onAddSlot={addSlot}
          onDeleteSlot={deleteSlot}
          onDuplicateSlot={duplicateSlot}
          onMoveLayer={moveLayer}
          onReorderSlots={reorderSlots}
          onUpdateSlot={updateSlot}
          onApplyLayout={applyLayout}
          onDistributeSlots={distributeSlots}
          onMatchSlotSizes={matchSlotSizes}
          onApplyCornerRadiusAll={applyCornerRadiusToAllSlots}
        />
      </main>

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

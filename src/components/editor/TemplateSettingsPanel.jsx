import React, { useEffect, useRef, useState } from 'react';
import { Upload, Sparkles, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CollapsibleSection } from '../ui/CollapsibleSection.jsx';
import { Select } from '../ui/Select.jsx';
import { Button } from '../Button.jsx';
import { LayersPanel } from './LayersPanel.jsx';
import {
  CANVAS_PRESETS,
  TEMPLATE_COLOR_STYLES,
  TEMPLATE_THEMES,
  formatMm
} from '../../core/constants.js';
import { getLocalMediaUrl } from '../../core/platform.js';

export function TemplateSettingsPanel({
  template,
  layers,
  selectedLayerIds,
  selectedPreset,
  frameInputRef,
  onSelectLayer,
  onAddSlot,
  onReorderLayers,
  onUpdateLayer,
  onDeleteLayer,
  onUpdateTemplate,
  onChangePreset,
  onUploadFrameFile,
  onMatchSlots,
  onContextMenu
}) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState('template');
  const [tagsInput, setTagsInput] = useState(() => (template.tags || []).join(', '));
  const [isDraggingFrame, setIsDraggingFrame] = useState(false);
  const isEditingTagsRef = useRef(false);

  useEffect(() => {
    if (!isEditingTagsRef.current) {
      setTagsInput((template.tags || []).join(', '));
    }
  }, [template.id, template.tags]);

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDraggingFrame(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      onUploadFrameFile(file);
    }
  };

  return (
    <aside className="panel">
      <div className="panel-tabs">
        <button
          type="button"
          className={`panel-tab ${activeTab === 'template' ? 'active' : ''}`}
          onClick={() => setActiveTab('template')}
        >
          {t('editor.template', 'Template')}
        </button>
        <button
          type="button"
          className={`panel-tab ${activeTab === 'layers' ? 'active' : ''}`}
          onClick={() => setActiveTab('layers')}
        >
          {t('editor.layers', 'Layers')}
        </button>
      </div>

      {activeTab === 'layers' ? (
        <LayersPanel
          layers={layers}
          selectedLayerIds={selectedLayerIds}
          onSelectLayer={onSelectLayer}
          onAddSlot={onAddSlot}
          onReorderLayers={onReorderLayers}
          onUpdateLayer={onUpdateLayer}
          onDeleteLayer={onDeleteLayer}
          onContextMenu={onContextMenu}
        />
      ) : (
        <>
          <CollapsibleSection title={t('editor.template')} note={t('editor.templateNote')}>
            <label>
              Name
              <input
                value={template.name || ''}
                onChange={(event) => onUpdateTemplate({ ...template, name: event.target.value })}
              />
            </label>

            <label>
              Description
              <textarea
                value={template.description || ''}
                onChange={(event) => onUpdateTemplate({ ...template, description: event.target.value })}
                rows={2}
                style={{
                  width: '100%',
                  resize: 'vertical',
                  marginTop: '4px',
                  background: 'var(--bg)',
                  color: 'var(--text)',
                  border: '1px solid var(--border)',
                  borderRadius: '6px',
                  padding: '8px'
                }}
              />
            </label>

            <label>
              Tags (comma separated)
              <input
                value={tagsInput}
                onFocus={() => { isEditingTagsRef.current = true; }}
                onChange={(event) => {
                  const raw = event.target.value;
                  setTagsInput(raw);
                  onUpdateTemplate({
                    ...template,
                    tags: raw.split(',').map((tag) => tag.trim()).filter(Boolean)
                  });
                }}
                onBlur={() => {
                  isEditingTagsRef.current = false;
                  setTagsInput((template.tags || []).join(', '));
                }}
                placeholder="vintage, minimal, etc."
              />
            </label>

            <div className="form-grid">
              <label>
                Theme
                <Select
                  value={template.theme || 'General'}
                  onChange={(event) => onUpdateTemplate({ ...template, theme: event.target.value })}
                >
                  {TEMPLATE_THEMES.map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </Select>
              </label>
              <label>
                Color Style
                <Select
                  value={template.colorStyle || 'Light'}
                  onChange={(event) => onUpdateTemplate({ ...template, colorStyle: event.target.value })}
                >
                  {TEMPLATE_COLOR_STYLES.map((style) => (
                    <option key={style} value={style}>{style}</option>
                  ))}
                </Select>
              </label>
            </div>
          </CollapsibleSection>

          <CollapsibleSection title={t('editor.frameArtwork', 'Frame Artwork')}>
            <div
              className={`frame-dropzone ${isDraggingFrame ? 'dragging' : ''}`}
              onClick={() => frameInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingFrame(true);
              }}
              onDragLeave={() => setIsDraggingFrame(false)}
              onDrop={handleDrop}
            >
              {template.frameImage ? (
                <div className="frame-dropzone-preview">
                  <img src={getLocalMediaUrl(template.frameImage)} alt="Uploaded frame" />
                  <div className="frame-dropzone-text">
                    <strong>Frame uploaded</strong>
                    <small>Click or drop a new image to replace</small>
                  </div>
                </div>
              ) : (
                <div className="frame-dropzone-empty">
                  <Upload size={18} />
                  <div>
                    <strong>Upload Frame</strong>
                    <small>PNG with transparent windows (or drop here)</small>
                  </div>
                </div>
              )}
            </div>

            <div className="frame-actions-compact">
              <Button variant="ai" onClick={onMatchSlots}>
                <Sparkles size={14} />
                <span>Auto-Match Slots</span>
              </Button>
              {template.frameImage && (
                <Button
                  variant="ghost"
                  onClick={() => onUpdateTemplate({ ...template, frameImage: '' })}
                  title="Clear Frame"
                >
                  <Trash2 size={14} />
                  <span>Clear</span>
                </Button>
              )}
            </div>
          </CollapsibleSection>

          <CollapsibleSection title={t('editor.canvasSize', 'Canvas Size')}>
            <label>
              Preset
              <Select
                value={selectedPreset.id}
                onChange={(event) => onChangePreset(event.target.value)}
              >
                {CANVAS_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>{preset.name}</option>
                ))}
              </Select>
            </label>

            <label>
              {t('editor.background', 'Background Color')}
              <div className="color-field-row">
                <input
                  type="color"
                  value={template.backgroundColor || '#ffffff'}
                  onChange={(e) => onUpdateTemplate({ ...template, backgroundColor: e.target.value })}
                />
                <input
                  type="text"
                  value={template.backgroundColor || '#ffffff'}
                  onChange={(e) => onUpdateTemplate({ ...template, backgroundColor: e.target.value })}
                />
              </div>
            </label>

            <div className="output-card">
              <div>
                <span>Pixels</span>
                <strong>{template.width} × {template.height} px</strong>
              </div>
              <div>
                <span>Print</span>
                <strong>{formatMm(selectedPreset.mmWidth)} × {formatMm(selectedPreset.mmHeight)} mm</strong>
              </div>
            </div>
          </CollapsibleSection>
        </>
      )}

      <input
        ref={frameInputRef}
        className="hidden-file"
        type="file"
        accept="image/png,image/webp,image/jpeg"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onUploadFrameFile(file);
          e.target.value = '';
        }}
      />
    </aside>
  );
}

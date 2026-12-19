import React, { useEffect, useState } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndVertical,
  AlignLeft,
  AlignRight,
  AlignStartVertical,
  FlipHorizontal2,
  FlipVertical2,
  FolderPlus,
  RotateCcw,
  RotateCw,
  Ungroup,
  Upload
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CollapsibleSection } from '../ui/CollapsibleSection.jsx';
import { Select } from '../ui/Select.jsx';
import { Button } from '../Button.jsx';
import { LAYOUT_PRESETS } from './editorUtils.js';
import { BLEND_MODES, FONT_FAMILIES, ensureGoogleFontLoaded } from './layerModel.js';

export function SlotsAndInspectorPanel({
  template,
  layers,
  selectedLayer,
  selectedLayers = [],
  onDuplicateLayer,
  onMoveLayer,
  onUpdateLayer,
  onDeleteLayer,
  onReplaceImageLayer,
  onGroupSelected,
  onUngroupSelected,
  onFlipSelected,
  onAlignSelected,
  onApplyLayout,
  onDistributeSlots,
  onMatchSlotSizes,
  onApplyCornerRadiusAll
}) {
  const { t } = useTranslation();
  const [layoutMargin, setLayoutMargin] = useState(48);
  const [layoutGap, setLayoutGap] = useState(24);

  const slotLayers = layers.filter((l) => l.type === 'slot');
  const firstNonZeroRadius = slotLayers.find((s) => (s.radius || 0) > 0)?.radius;
  const [roundedEnabled, setRoundedEnabled] = useState(() => Boolean(firstNonZeroRadius));
  const [cornerRadius, setCornerRadius] = useState(() => firstNonZeroRadius || 16);

  useEffect(() => {
    const activeRadius = template.slots?.find((s) => (s.radius || 0) > 0)?.radius;
    setRoundedEnabled(Boolean(activeRadius));
    if (activeRadius) setCornerRadius(activeRadius);
  }, [template.id]);

  const isMulti = selectedLayers.length >= 2;
  const hasFill = selectedLayer && ['rect', 'ellipse', 'star', 'polygon'].includes(selectedLayer.type);
  const hasShadow = selectedLayer && ['rect', 'ellipse', 'star', 'polygon', 'text', 'image', 'line', 'arrow'].includes(selectedLayer.type);

  return (
    <aside className="panel right">
      <CollapsibleSection
        title={t('editor.layout', 'Layout')}
        note={t('editor.layoutNote', 'Grid & arrange')}
      >
        <div className="layout-preset-grid">
          {LAYOUT_PRESETS.map((preset) => (
            <Button
              key={preset.id}
              onClick={() =>
                onApplyLayout(
                  preset.cols,
                  preset.rows,
                  layoutMargin,
                  layoutGap,
                  roundedEnabled ? cornerRadius : 0
                )
              }
              title={`Apply ${preset.label} grid layout`}
            >
              {preset.label}
            </Button>
          ))}
        </div>

        <div className="form-grid">
          <label>
            {t('editor.margin', 'Margin (px)')}
            <input
              type="number"
              min="0"
              step="4"
              value={layoutMargin}
              onChange={(e) => setLayoutMargin(Number(e.target.value))}
            />
          </label>
          <label>
            {t('editor.gap', 'Gap (px)')}
            <input
              type="number"
              min="0"
              step="4"
              value={layoutGap}
              onChange={(e) => setLayoutGap(Number(e.target.value))}
            />
          </label>
        </div>

        <div className="layout-arrange-row">
          <Button
            disabled={slotLayers.length < 3}
            onClick={() => onDistributeSlots('v')}
            title="Distribute slots evenly vertically"
          >
            {t('editor.spaceV', 'Space V')}
          </Button>
          <Button
            disabled={slotLayers.length < 3}
            onClick={() => onDistributeSlots('h')}
            title="Distribute slots evenly horizontally"
          >
            {t('editor.spaceH', 'Space H')}
          </Button>
          <Button
            disabled={slotLayers.length < 2}
            onClick={onMatchSlotSizes}
            title="Resize all slots to match selected slot"
          >
            {t('editor.sameSize', 'Same Size')}
          </Button>
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', margin: 0 }}>
          <input
            type="checkbox"
            style={{ width: 'auto', margin: 0 }}
            checked={roundedEnabled}
            onChange={(e) => {
              const checked = e.target.checked;
              setRoundedEnabled(checked);
              onApplyCornerRadiusAll(checked ? cornerRadius || 16 : 0);
            }}
          />
          <span style={{ fontWeight: 600, fontSize: '12px' }}>
            {t('editor.enableRoundedCorners', 'Enable Rounded Corners')}
          </span>
        </label>

        {roundedEnabled && (
          <label>
            {t('editor.cornerRadius', 'Corner Radius (px)')}
            <input
              type="number"
              min="0"
              max="160"
              step="2"
              value={cornerRadius}
              onChange={(e) => {
                const val = Number(e.target.value);
                setCornerRadius(val);
                onApplyCornerRadiusAll(val);
              }}
            />
          </label>
        )}
      </CollapsibleSection>

      <CollapsibleSection
        title={t('editor.inspector')}
        note={
          isMulti
            ? `${selectedLayers.length} selected`
            : selectedLayer
              ? selectedLayer.name
              : t('editor.noSlotSelected')
        }
      >
        {isMulti ? (
          <>
            <div className="inspector-summary">
              <strong>{selectedLayers.length} Layers Selected</strong>
              <span>Align, group, or transform together</span>
            </div>

            <div>
              <span style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--muted)', marginBottom: '6px' }}>
                Align Selection
              </span>
              <div className="align-toolbar" style={{ gridTemplateColumns: 'repeat(6, 1fr)' }}>
                <Button title="Align Left" onClick={() => onAlignSelected('left')}><AlignLeft size={14} /></Button>
                <Button title="Align Center H" onClick={() => onAlignSelected('centerH')}><AlignCenterHorizontal size={14} /></Button>
                <Button title="Align Right" onClick={() => onAlignSelected('right')}><AlignRight size={14} /></Button>
                <Button title="Align Top" onClick={() => onAlignSelected('top')}><AlignStartVertical size={14} /></Button>
                <Button title="Align Center V" onClick={() => onAlignSelected('centerV')}><AlignCenterVertical size={14} /></Button>
                <Button title="Align Bottom" onClick={() => onAlignSelected('bottom')}><AlignEndVertical size={14} /></Button>
              </div>
            </div>

            <div className="button-grid">
              <Button variant="primary" onClick={onGroupSelected}>
                <FolderPlus size={14} /> Group (⌘G)
              </Button>
              <Button onClick={onDuplicateLayer}>Duplicate</Button>
              <Button onClick={() => onFlipSelected('x')}><FlipHorizontal2 size={14} /> Flip H</Button>
              <Button onClick={() => onFlipSelected('y')}><FlipVertical2 size={14} /> Flip V</Button>
            </div>
            <Button variant="danger" onClick={() => onDeleteLayer(selectedLayers.map((l) => l.id))}>
              Delete Selected ({selectedLayers.length})
            </Button>
          </>
        ) : !selectedLayer ? (
          <div className="empty-state">
            Select a layer on the canvas or in the Layers panel.
          </div>
        ) : (
          <>
            <div className="inspector-summary">
              <strong>{selectedLayer.name}</strong>
              <span>
                {selectedLayer.type.toUpperCase()} · {Math.round(selectedLayer.width)} ×{' '}
                {Math.round(selectedLayer.height)} px
              </span>
            </div>

            <label>
              Name
              <input
                value={selectedLayer.name}
                onChange={(event) => onUpdateLayer(selectedLayer.id, { name: event.target.value })}
              />
            </label>

            <div className="form-grid">
              {['x', 'y', 'width', 'height', 'rotation'].map((field) => (
                <label key={field}>
                  {field === 'rotation' ? 'Rotation (°)' : field[0].toUpperCase() + field.slice(1)}
                  <input
                    type="number"
                    value={Math.round(selectedLayer[field] || 0)}
                    onChange={(event) =>
                      onUpdateLayer(selectedLayer.id, { [field]: Number(event.target.value) })
                    }
                  />
                </label>
              ))}
              <label>
                {t('editor.opacity', 'Opacity (%)')}
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="5"
                  value={Math.round((selectedLayer.opacity ?? 1) * 100)}
                  onChange={(e) =>
                    onUpdateLayer(selectedLayer.id, {
                      opacity: Math.min(1, Math.max(0, Number(e.target.value) / 100))
                    })
                  }
                />
              </label>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--muted)' }}>
                  {t('editor.rotate', 'Rotate')}
                </span>
                <div className="button-grid" style={{ gridTemplateColumns: 'repeat(3, auto)' }}>
                  <Button
                    onClick={() => {
                      const raw = Math.round(selectedLayer.rotation || 0) - 90;
                      const next = ((((raw + 180) % 360) + 360) % 360) - 180;
                      onUpdateLayer(selectedLayer.id, { rotation: next });
                    }}
                    title={t('editor.rotateLeft90', 'Rotate 90° left')}
                  >
                    <RotateCcw size={14} />
                  </Button>
                  <Button
                    onClick={() => {
                      const raw = Math.round(selectedLayer.rotation || 0) + 90;
                      const next = ((((raw + 180) % 360) + 360) % 360) - 180;
                      onUpdateLayer(selectedLayer.id, { rotation: next });
                    }}
                    title={t('editor.rotateRight90', 'Rotate 90° right')}
                  >
                    <RotateCw size={14} />
                  </Button>
                  <Button
                    onClick={() => onUpdateLayer(selectedLayer.id, { rotation: 0 })}
                    disabled={Math.round(selectedLayer.rotation || 0) === 0}
                    title={t('editor.resetRotation', 'Reset rotation to 0°')}
                  >
                    0°
                  </Button>
                </div>
              </div>
              <input
                type="range"
                min="-180"
                max="180"
                step="1"
                value={Math.max(-180, Math.min(180, Math.round(selectedLayer.rotation || 0)))}
                onChange={(event) =>
                  onUpdateLayer(selectedLayer.id, { rotation: Number(event.target.value) })
                }
                aria-label={t('editor.rotationSlider', 'Rotation angle')}
              />
            </div>

            <div className="form-grid">
              <label>
                Blend Mode
                <Select
                  value={selectedLayer.blendMode || 'source-over'}
                  onChange={(e) => onUpdateLayer(selectedLayer.id, { blendMode: e.target.value })}
                >
                  {BLEND_MODES.map((m) => (
                    <option key={m.value} value={m.value}>{m.label}</option>
                  ))}
                </Select>
              </label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--muted)' }}>Flip</span>
                <div className="button-grid">
                  <Button
                    variant={selectedLayer.flipX ? 'primary' : undefined}
                    onClick={() => onUpdateLayer(selectedLayer.id, { flipX: !selectedLayer.flipX })}
                    title="Flip Horizontal"
                  >
                    <FlipHorizontal2 size={14} />
                  </Button>
                  <Button
                    variant={selectedLayer.flipY ? 'primary' : undefined}
                    onClick={() => onUpdateLayer(selectedLayer.id, { flipY: !selectedLayer.flipY })}
                    title="Flip Vertical"
                  >
                    <FlipVertical2 size={14} />
                  </Button>
                </div>
              </div>
            </div>

            {selectedLayer.type === 'group' && (
              <Button variant="primary" onClick={() => onUngroupSelected(selectedLayer.id)}>
                <Ungroup size={14} /> Ungroup ({selectedLayer.children?.length || 0} items)
              </Button>
            )}

            {selectedLayer.type === 'slot' && (
              <div className="form-grid">
                <label>
                  Radius
                  <input
                    type="number"
                    min="0"
                    max="160"
                    value={Math.round(selectedLayer.radius || 0)}
                    onChange={(e) =>
                      onUpdateLayer(selectedLayer.id, { radius: Number(e.target.value) })
                    }
                  />
                </label>
                <label>
                  Fit
                  <Select
                    value={selectedLayer.fit || 'cover'}
                    onChange={(e) => onUpdateLayer(selectedLayer.id, { fit: e.target.value })}
                  >
                    <option value="cover">Cover</option>
                    <option value="contain">Contain</option>
                  </Select>
                </label>
              </div>
            )}

            {hasFill && (
              <>
                <div className="form-grid">
                  <label>
                    Fill Type
                    <Select
                      value={selectedLayer.fillType || 'solid'}
                      onChange={(e) => onUpdateLayer(selectedLayer.id, { fillType: e.target.value })}
                    >
                      <option value="solid">Solid</option>
                      <option value="gradient">Linear Gradient</option>
                    </Select>
                  </label>
                  {selectedLayer.fillType === 'gradient' && (
                    <label>
                      Angle (°)
                      <input
                        type="number"
                        step="15"
                        value={Number(selectedLayer.gradientAngle ?? 45)}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, { gradientAngle: Number(e.target.value) })
                        }
                      />
                    </label>
                  )}
                </div>

                {selectedLayer.fillType === 'gradient' ? (
                  <div className="form-grid">
                    <label>
                      Color 1
                      <div className="color-field-row">
                        <input
                          type="color"
                          value={selectedLayer.gradientColor1 || '#6366f1'}
                          onChange={(e) =>
                            onUpdateLayer(selectedLayer.id, { gradientColor1: e.target.value })
                          }
                        />
                        <input
                          type="text"
                          value={selectedLayer.gradientColor1 || '#6366f1'}
                          onChange={(e) =>
                            onUpdateLayer(selectedLayer.id, { gradientColor1: e.target.value })
                          }
                        />
                      </div>
                    </label>
                    <label>
                      Color 2
                      <div className="color-field-row">
                        <input
                          type="color"
                          value={selectedLayer.gradientColor2 || '#ec4899'}
                          onChange={(e) =>
                            onUpdateLayer(selectedLayer.id, { gradientColor2: e.target.value })
                          }
                        />
                        <input
                          type="text"
                          value={selectedLayer.gradientColor2 || '#ec4899'}
                          onChange={(e) =>
                            onUpdateLayer(selectedLayer.id, { gradientColor2: e.target.value })
                          }
                        />
                      </div>
                    </label>
                  </div>
                ) : (
                  <label>
                    {t('editor.fill', 'Fill')}
                    <div className="color-field-row">
                      <input
                        type="color"
                        value={selectedLayer.fill || '#6366f1'}
                        onChange={(e) => onUpdateLayer(selectedLayer.id, { fill: e.target.value })}
                      />
                      <input
                        type="text"
                        value={selectedLayer.fill || ''}
                        placeholder="transparent"
                        onChange={(e) => onUpdateLayer(selectedLayer.id, { fill: e.target.value })}
                      />
                    </div>
                  </label>
                )}

                <div className="form-grid">
                  <label>
                    {t('editor.stroke', 'Stroke')}
                    <div className="color-field-row">
                      <input
                        type="color"
                        value={selectedLayer.stroke || '#111827'}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, {
                            stroke: e.target.value,
                            strokeWidth: selectedLayer.strokeWidth || 2
                          })
                        }
                      />
                      <input
                        type="text"
                        value={selectedLayer.stroke || ''}
                        placeholder="none"
                        onChange={(e) => onUpdateLayer(selectedLayer.id, { stroke: e.target.value })}
                      />
                    </div>
                  </label>
                  <label>
                    Stroke Width
                    <input
                      type="number"
                      min="0"
                      max="40"
                      value={Number(selectedLayer.strokeWidth) || 0}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, { strokeWidth: Number(e.target.value) })
                      }
                    />
                  </label>
                </div>

                {selectedLayer.type === 'rect' && (
                  <label>
                    Corner Radius
                    <input
                      type="number"
                      min="0"
                      max="160"
                      value={Math.round(selectedLayer.radius || 0)}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, { radius: Number(e.target.value) })
                      }
                    />
                  </label>
                )}

                {selectedLayer.type === 'star' && (
                  <div className="form-grid">
                    <label>
                      Points
                      <input
                        type="number"
                        min="3"
                        max="24"
                        value={Number(selectedLayer.numPoints) || 5}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, { numPoints: Number(e.target.value) })
                        }
                      />
                    </label>
                    <label>
                      Inner Ratio
                      <input
                        type="number"
                        min="0.1"
                        max="0.9"
                        step="0.05"
                        value={Number(selectedLayer.innerRadiusRatio) || 0.45}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, { innerRadiusRatio: Number(e.target.value) })
                        }
                      />
                    </label>
                  </div>
                )}

                {selectedLayer.type === 'polygon' && (
                  <label>
                    Sides
                    <input
                      type="number"
                      min="3"
                      max="24"
                      value={Number(selectedLayer.sides) || 6}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, { sides: Number(e.target.value) })
                      }
                    />
                  </label>
                )}
              </>
            )}

            {(selectedLayer.type === 'line' || selectedLayer.type === 'arrow') && (
              <div className="form-grid">
                <label>
                  {t('editor.stroke', 'Stroke')}
                  <div className="color-field-row">
                    <input
                      type="color"
                      value={selectedLayer.stroke || '#111827'}
                      onChange={(e) => onUpdateLayer(selectedLayer.id, { stroke: e.target.value })}
                    />
                    <input
                      type="text"
                      value={selectedLayer.stroke || '#111827'}
                      onChange={(e) => onUpdateLayer(selectedLayer.id, { stroke: e.target.value })}
                    />
                  </div>
                </label>
                <label>
                  Thickness
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={Number(selectedLayer.strokeWidth) || 6}
                    onChange={(e) => {
                      const val = Math.max(1, Number(e.target.value));
                      onUpdateLayer(
                        selectedLayer.id,
                        selectedLayer.type === 'line' ? { strokeWidth: val, height: val } : { strokeWidth: val }
                      );
                    }}
                  />
                </label>
              </div>
            )}

            {selectedLayer.type === 'text' && (
              <>
                <label>
                  {t('editor.text', 'Text')}
                  <textarea
                    rows={2}
                    value={selectedLayer.text || ''}
                    onChange={(e) => onUpdateLayer(selectedLayer.id, { text: e.target.value })}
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
                <div className="form-grid">
                  <label>
                    Font
                    <Select
                      value={selectedLayer.fontFamily || 'Inter'}
                      onChange={(e) => {
                        ensureGoogleFontLoaded(e.target.value);
                        onUpdateLayer(selectedLayer.id, { fontFamily: e.target.value });
                      }}
                    >
                      {FONT_FAMILIES.map((f) => (
                        <option key={f} value={f}>{f}</option>
                      ))}
                    </Select>
                  </label>
                  <label>
                    Size
                    <input
                      type="number"
                      min="8"
                      max="300"
                      value={Number(selectedLayer.fontSize) || 44}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, { fontSize: Number(e.target.value) })
                      }
                    />
                  </label>
                  <label>
                    Weight
                    <Select
                      value={String(selectedLayer.fontWeight || '700')}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, { fontWeight: e.target.value })
                      }
                    >
                      <option value="400">Regular</option>
                      <option value="600">Semibold</option>
                      <option value="700">Bold</option>
                      <option value="800">ExtraBold</option>
                    </Select>
                  </label>
                  <label>
                    Align
                    <Select
                      value={selectedLayer.align || 'center'}
                      onChange={(e) => onUpdateLayer(selectedLayer.id, { align: e.target.value })}
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </Select>
                  </label>
                  <label>
                    Letter Spacing
                    <input
                      type="number"
                      step="1"
                      value={Number(selectedLayer.letterSpacing) || 0}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, { letterSpacing: Number(e.target.value) })
                      }
                    />
                  </label>
                  <label>
                    Line Height
                    <input
                      type="number"
                      min="0.6"
                      max="3"
                      step="0.1"
                      value={Number(selectedLayer.lineHeight) || 1.2}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, { lineHeight: Number(e.target.value) })
                      }
                    />
                  </label>
                </div>
                <div className="form-grid">
                  <label>
                    Color
                    <div className="color-field-row">
                      <input
                        type="color"
                        value={selectedLayer.color || '#111827'}
                        onChange={(e) => onUpdateLayer(selectedLayer.id, { color: e.target.value })}
                      />
                      <input
                        type="text"
                        value={selectedLayer.color || '#111827'}
                        onChange={(e) => onUpdateLayer(selectedLayer.id, { color: e.target.value })}
                      />
                    </div>
                  </label>
                  <label>
                    Outline
                    <div className="color-field-row">
                      <input
                        type="color"
                        value={selectedLayer.stroke || '#ffffff'}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, {
                            stroke: e.target.value,
                            strokeWidth: selectedLayer.strokeWidth || 2
                          })
                        }
                      />
                      <input
                        type="number"
                        min="0"
                        max="20"
                        value={Number(selectedLayer.strokeWidth) || 0}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, { strokeWidth: Number(e.target.value) })
                        }
                      />
                    </div>
                  </label>
                </div>
              </>
            )}

            {selectedLayer.type === 'image' && (
              <>
                <Button onClick={() => onReplaceImageLayer(selectedLayer.id)}>
                  <Upload size={14} />
                  <span>Replace Image</span>
                </Button>
                <div className="form-grid">
                  <label>
                    Fit
                    <Select
                      value={selectedLayer.fit || 'contain'}
                      onChange={(e) => onUpdateLayer(selectedLayer.id, { fit: e.target.value })}
                    >
                      <option value="contain">Contain</option>
                      <option value="cover">Cover</option>
                    </Select>
                  </label>
                  <label>
                    Radius
                    <input
                      type="number"
                      min="0"
                      max="160"
                      value={Math.round(selectedLayer.radius || 0)}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, { radius: Number(e.target.value) })
                      }
                    />
                  </label>
                </div>
              </>
            )}

            {hasShadow && (
              <div className="shadow-box">
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', margin: 0 }}>
                  <input
                    type="checkbox"
                    style={{ width: 'auto', margin: 0 }}
                    checked={Boolean(selectedLayer.shadowEnabled)}
                    onChange={(e) =>
                      onUpdateLayer(selectedLayer.id, { shadowEnabled: e.target.checked })
                    }
                  />
                  <span style={{ fontWeight: 700, fontSize: '12px' }}>Drop Shadow</span>
                </label>
                {selectedLayer.shadowEnabled && (
                  <div className="form-grid" style={{ marginTop: '8px' }}>
                    <label>
                      Blur
                      <input
                        type="number"
                        min="0"
                        max="80"
                        value={Number(selectedLayer.shadowBlur) ?? 12}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, { shadowBlur: Number(e.target.value) })
                        }
                      />
                    </label>
                    <label>
                      Color
                      <input
                        type="color"
                        value={
                          selectedLayer.shadowColor?.startsWith('#')
                            ? selectedLayer.shadowColor
                            : '#000000'
                        }
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, { shadowColor: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Offset X
                      <input
                        type="number"
                        value={Number(selectedLayer.shadowOffsetX) || 0}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, { shadowOffsetX: Number(e.target.value) })
                        }
                      />
                    </label>
                    <label>
                      Offset Y
                      <input
                        type="number"
                        value={Number(selectedLayer.shadowOffsetY) ?? 6}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, { shadowOffsetY: Number(e.target.value) })
                        }
                      />
                    </label>
                  </div>
                )}
              </div>
            )}

            <div>
              <span
                style={{
                  display: 'block',
                  fontSize: '12px',
                  fontWeight: 700,
                  color: 'var(--muted)',
                  marginBottom: '6px'
                }}
              >
                {t('editor.align', 'Align to Canvas')}
              </span>
              <div className="align-toolbar">
                <Button
                  title={t('editor.alignLeft', 'Align Left')}
                  onClick={() => onUpdateLayer(selectedLayer.id, { x: 0 })}
                >
                  <AlignLeft size={14} />
                </Button>
                <Button
                  title={t('editor.alignCenterH', 'Center Horizontally')}
                  onClick={() =>
                    onUpdateLayer(selectedLayer.id, {
                      x: Math.round((template.width - selectedLayer.width) / 2)
                    })
                  }
                >
                  <AlignCenterHorizontal size={14} />
                </Button>
                <Button
                  title={t('editor.alignCenterV', 'Center Vertically')}
                  onClick={() =>
                    onUpdateLayer(selectedLayer.id, {
                      y: Math.round((template.height - selectedLayer.height) / 2)
                    })
                  }
                >
                  <AlignCenterVertical size={14} />
                </Button>
                <Button
                  title={t('editor.alignRight', 'Align Right')}
                  onClick={() =>
                    onUpdateLayer(selectedLayer.id, {
                      x: template.width - selectedLayer.width
                    })
                  }
                >
                  <AlignRight size={14} />
                </Button>
              </div>
            </div>

            <div className="button-grid">
              <Button onClick={onDuplicateLayer}>Duplicate</Button>
              <Button onClick={() => onMoveLayer(1)}>Bring Forward</Button>
              <Button onClick={() => onMoveLayer(-1)}>Send Backward</Button>
              <Button variant="danger" onClick={() => onDeleteLayer(selectedLayer.id)}>
                Delete
              </Button>
            </div>
          </>
        )}
      </CollapsibleSection>
    </aside>
  );
}

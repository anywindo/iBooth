import React, { useEffect, useState } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignLeft,
  AlignRight,
  GripVertical
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CollapsibleSection } from '../ui/CollapsibleSection.jsx';
import { Button } from '../Button.jsx';
import { LAYOUT_PRESETS } from './editorUtils.js';

export function SlotsAndInspectorPanel({
  template,
  selectedSlot,
  selectedSlotId,
  setSelectedSlotId,
  onAddSlot,
  onDeleteSlot,
  onDuplicateSlot,
  onMoveLayer,
  onReorderSlots,
  onUpdateSlot,
  onApplyLayout,
  onDistributeSlots,
  onMatchSlotSizes,
  onApplyCornerRadiusAll
}) {
  const { t } = useTranslation();
  const [dragIndex, setDragIndex] = useState(null);
  const [dragOverIndex, setDragOverIndex] = useState(null);
  const [layoutMargin, setLayoutMargin] = useState(48);
  const [layoutGap, setLayoutGap] = useState(24);

  const firstNonZeroRadius = template.slots.find((s) => (s.radius || 0) > 0)?.radius;
  const [roundedEnabled, setRoundedEnabled] = useState(() => Boolean(firstNonZeroRadius));
  const [cornerRadius, setCornerRadius] = useState(() => firstNonZeroRadius || 16);

  useEffect(() => {
    const activeRadius = template.slots.find((s) => (s.radius || 0) > 0)?.radius;
    setRoundedEnabled(Boolean(activeRadius));
    if (activeRadius) setCornerRadius(activeRadius);
  }, [template.id]);

  const handleDrop = (targetIndex) => {
    if (dragIndex !== null && dragIndex !== targetIndex) {
      onReorderSlots(dragIndex, targetIndex);
    }
    setDragIndex(null);
    setDragOverIndex(null);
  };

  return (
    <aside className="panel right">
      <CollapsibleSection
        title={t('editor.slots')}
        note={template.slots.length}
        noteClassName="slot-count"
        headingClassName="section-heading inline"
      >
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <Button variant="primary" onClick={() => onAddSlot(roundedEnabled ? cornerRadius : 0)}>
            {t('editor.addSlot')}
          </Button>
        </div>

        <div className="slot-list">
          {template.slots.map((slot, index) => (
            <div
              key={slot.id}
              draggable
              onDragStart={(e) => {
                setDragIndex(index);
                e.dataTransfer.effectAllowed = 'move';
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverIndex !== index) setDragOverIndex(index);
              }}
              onDragLeave={() => {
                if (dragOverIndex === index) setDragOverIndex(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                handleDrop(index);
              }}
              onDragEnd={() => {
                setDragIndex(null);
                setDragOverIndex(null);
              }}
              className={`slot-item ${slot.id === selectedSlotId ? 'active' : ''} ${dragOverIndex === index && dragIndex !== index ? 'drag-over' : ''}`}
              onClick={() => setSelectedSlotId(slot.id)}
            >
              <span className="slot-drag-grip" title="Drag to reorder">
                <GripVertical size={14} />
              </span>
              <div className="slot-meta">
                <span className="slot-name">{index + 1}. {slot.name}</span>
                <span className="slot-size">
                  {Math.round(slot.x)}, {Math.round(slot.y)} · {Math.round(slot.width)} × {Math.round(slot.height)}
                </span>
              </div>
              <Button
                variant="icon"
                title={t('editor.deleteSlot')}
                onClick={(event) => {
                  event.stopPropagation();
                  onDeleteSlot(slot.id);
                }}
              >
                ×
              </Button>
            </div>
          ))}
        </div>
      </CollapsibleSection>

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
            disabled={template.slots.length < 3}
            onClick={() => onDistributeSlots('v')}
            title="Distribute slots evenly vertically"
          >
            {t('editor.spaceV', 'Space V')}
          </Button>
          <Button
            disabled={template.slots.length < 3}
            onClick={() => onDistributeSlots('h')}
            title="Distribute slots evenly horizontally"
          >
            {t('editor.spaceH', 'Space H')}
          </Button>
          <Button
            disabled={template.slots.length < 2}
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
        note={selectedSlot ? selectedSlot.name : t('editor.noSlotSelected')}
      >
        {!selectedSlot ? (
          <div className="empty-state">{t('editor.selectSlotHint')}</div>
        ) : (
          <>
            <div className="inspector-summary">
              <strong>{selectedSlot.name}</strong>
              <span>
                {Math.round(selectedSlot.width)} × {Math.round(selectedSlot.height)} px at{' '}
                {Math.round(selectedSlot.x)}, {Math.round(selectedSlot.y)}
              </span>
            </div>

            <label>
              Name
              <input
                value={selectedSlot.name}
                onChange={(event) => onUpdateSlot(selectedSlot.id, { name: event.target.value })}
              />
            </label>

            <div className="form-grid">
              {['x', 'y', 'width', 'height', 'rotation', 'radius'].map((field) => (
                <label key={field}>
                  {field[0].toUpperCase() + field.slice(1)}
                  <input
                    type="number"
                    value={Math.round(selectedSlot[field])}
                    onChange={(event) =>
                      onUpdateSlot(selectedSlot.id, { [field]: Number(event.target.value) })
                    }
                  />
                </label>
              ))}
            </div>

            <label>
              Fit
              <select
                value={selectedSlot.fit || 'cover'}
                onChange={(event) => onUpdateSlot(selectedSlot.id, { fit: event.target.value })}
              >
                <option value="cover">Cover</option>
                <option value="contain">Contain</option>
              </select>
            </label>

            <div>
              <span style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--muted)', marginBottom: '6px' }}>
                {t('editor.align', 'Align to Canvas')}
              </span>
              <div className="align-toolbar">
                <Button
                  title={t('editor.alignLeft', 'Align Left')}
                  onClick={() => onUpdateSlot(selectedSlot.id, { x: 0 })}
                >
                  <AlignLeft size={14} />
                </Button>
                <Button
                  title={t('editor.alignCenterH', 'Center Horizontally')}
                  onClick={() =>
                    onUpdateSlot(selectedSlot.id, {
                      x: Math.round((template.width - selectedSlot.width) / 2)
                    })
                  }
                >
                  <AlignCenterHorizontal size={14} />
                </Button>
                <Button
                  title={t('editor.alignCenterV', 'Center Vertically')}
                  onClick={() =>
                    onUpdateSlot(selectedSlot.id, {
                      y: Math.round((template.height - selectedSlot.height) / 2)
                    })
                  }
                >
                  <AlignCenterVertical size={14} />
                </Button>
                <Button
                  title={t('editor.alignRight', 'Align Right')}
                  onClick={() =>
                    onUpdateSlot(selectedSlot.id, { x: template.width - selectedSlot.width })
                  }
                >
                  <AlignRight size={14} />
                </Button>
              </div>
            </div>

            <div className="button-grid">
              <Button onClick={onDuplicateSlot}>Duplicate</Button>
              <Button onClick={() => onMoveLayer(1)}>Bring Forward</Button>
              <Button onClick={() => onMoveLayer(-1)}>Send Backward</Button>
              <Button variant="danger" onClick={() => onDeleteSlot(selectedSlot.id)}>
                Delete
              </Button>
            </div>
          </>
        )}
      </CollapsibleSection>
    </aside>
  );
}

import React, { useState } from 'react';
import {
  ArrowRight,
  Camera,
  ChevronDown,
  ChevronRight,
  Circle,
  Eye,
  EyeOff,
  Folder,
  GripVertical,
  Hexagon,
  Image as ImageIcon,
  Lock,
  Minus,
  Plus,
  Square,
  Star,
  Trash2,
  Type,
  Unlock
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '../Button.jsx';

const TYPE_ICONS = {
  slot: Camera,
  rect: Square,
  ellipse: Circle,
  star: Star,
  polygon: Hexagon,
  line: Minus,
  arrow: ArrowRight,
  text: Type,
  image: ImageIcon,
  group: Folder
};

export function LayersPanel({
  layers,
  selectedLayerIds = [],
  onSelectLayer,
  onAddSlot,
  onReorderLayers,
  onUpdateLayer,
  onDeleteLayer,
  onContextMenu
}) {
  const { t } = useTranslation();
  const [dragDisplayIdx, setDragDisplayIdx] = useState(null);
  const [dragOverDisplayIdx, setDragOverDisplayIdx] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');

  // Display topmost layer first (reverse z-order, like Figma)
  const reversedLayers = [...layers].reverse();
  const toActualIndex = (displayIdx) => layers.length - 1 - displayIdx;

  const handleDrop = (targetDisplayIdx) => {
    if (dragDisplayIdx !== null && dragDisplayIdx !== targetDisplayIdx) {
      onReorderLayers(toActualIndex(dragDisplayIdx), toActualIndex(targetDisplayIdx));
    }
    setDragDisplayIdx(null);
    setDragOverDisplayIdx(null);
  };

  const commitRename = (layerId) => {
    const trimmed = editingName.trim();
    if (trimmed) {
      onUpdateLayer(layerId, { name: trimmed });
    }
    setEditingId(null);
  };

  return (
    <div className="layers-panel-body">
      <div className="layers-panel-header">
        <span className="panel-title">
          {t('editor.layers', 'Layers')} ({layers.length})
        </span>
        <Button variant="primary" onClick={() => onAddSlot()}>
          <Plus size={14} />
          <span>{t('editor.addSlot', 'Add Slot')}</span>
        </Button>
      </div>

      {layers.length === 0 ? (
        <div className="empty-state" style={{ margin: '12px' }}>
          Use the top toolbar to add photo slots, shapes, text, or images.
        </div>
      ) : (
        <div className="layer-list">
          {reversedLayers.map((layer, displayIdx) => {
            const Icon = TYPE_ICONS[layer.type] || Square;
            const isSelected = selectedLayerIds.includes(layer.id);
            const isHidden = layer.visible === false;
            const isLocked = layer.locked === true;
            const isGroup = layer.type === 'group';

            return (
              <React.Fragment key={layer.id}>
                <div
                  draggable={editingId !== layer.id}
                  onDragStart={(e) => {
                    setDragDisplayIdx(displayIdx);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverDisplayIdx !== displayIdx) setDragOverDisplayIdx(displayIdx);
                  }}
                  onDragLeave={() => {
                    if (dragOverDisplayIdx === displayIdx) setDragOverDisplayIdx(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDrop(displayIdx);
                  }}
                  onDragEnd={() => {
                    setDragDisplayIdx(null);
                    setDragOverDisplayIdx(null);
                  }}
                  className={`layer-row ${isSelected ? 'active' : ''} ${isHidden ? 'is-hidden' : ''} ${dragOverDisplayIdx === displayIdx && dragDisplayIdx !== displayIdx ? 'drag-over' : ''}`}
                  onClick={(e) => onSelectLayer(layer.id, e.shiftKey || e.metaKey || e.ctrlKey)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!selectedLayerIds.includes(layer.id)) {
                      onSelectLayer(layer.id, false);
                    }
                    onContextMenu?.({ x: e.clientX, y: e.clientY, layerId: layer.id });
                  }}
                >
                  <span className="slot-drag-grip" title="Drag to reorder z-order">
                    <GripVertical size={13} />
                  </span>
                  {isGroup ? (
                    <button
                      type="button"
                      className="layer-icon-btn"
                      style={{ width: 16, minWidth: 16 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateLayer(layer.id, { collapsed: !layer.collapsed });
                      }}
                    >
                      {layer.collapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
                    </button>
                  ) : null}
                  <span className="layer-type-icon" title={layer.type}>
                    <Icon size={14} />
                  </span>

                  <div className="layer-row-name">
                    {editingId === layer.id ? (
                      <input
                        autoFocus
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        onBlur={() => commitRename(layer.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRename(layer.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        onClick={(e) => e.stopPropagation()}
                      />
                    ) : (
                      <span
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          setEditingId(layer.id);
                          setEditingName(layer.name);
                        }}
                        title="Double-click to rename"
                      >
                        {layer.name}
                      </span>
                    )}
                  </div>

                  <div className="layer-row-actions" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className={`layer-icon-btn ${isLocked ? 'active' : ''}`}
                      title={isLocked ? 'Unlock layer' : 'Lock layer'}
                      onClick={() => onUpdateLayer(layer.id, { locked: !isLocked })}
                    >
                      {isLocked ? <Lock size={13} /> : <Unlock size={13} />}
                    </button>
                    <button
                      type="button"
                      className={`layer-icon-btn ${isHidden ? 'active' : ''}`}
                      title={isHidden ? 'Show layer' : 'Hide layer'}
                      onClick={() => onUpdateLayer(layer.id, { visible: isHidden })}
                    >
                      {isHidden ? <EyeOff size={13} /> : <Eye size={13} />}
                    </button>
                    <button
                      type="button"
                      className="layer-icon-btn danger"
                      title="Delete layer"
                      onClick={() => onDeleteLayer(layer.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                {isGroup && !layer.collapsed && Array.isArray(layer.children) && (
                  [...layer.children].reverse().map((child) => {
                    const ChildIcon = TYPE_ICONS[child.type] || Square;
                    return (
                      <div key={child.id} className="layer-row layer-row-nested">
                        <span className="layer-type-icon">
                          <ChildIcon size={13} />
                        </span>
                        <div className="layer-row-name">
                          <span>{child.name}</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </React.Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
}

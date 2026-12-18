import React from 'react';
import {
  ArrowRight,
  Camera,
  Circle,
  Hand,
  Hexagon,
  ImagePlus,
  Minus,
  MousePointer2,
  Square,
  Star,
  Type
} from 'lucide-react';
import { Button } from '../Button.jsx';

const TOOLS = [
  { id: 'select', label: 'Select', shortcut: 'V', Icon: MousePointer2 },
  { id: 'slot', label: 'Photo Slot', shortcut: 'S', Icon: Camera },
  { id: 'rect', label: 'Rectangle', shortcut: 'R', Icon: Square },
  { id: 'ellipse', label: 'Ellipse', shortcut: 'O', Icon: Circle },
  { id: 'star', label: 'Star', shortcut: 'K', Icon: Star },
  { id: 'polygon', label: 'Polygon', shortcut: 'P', Icon: Hexagon },
  { id: 'line', label: 'Line', shortcut: 'L', Icon: Minus },
  { id: 'arrow', label: 'Arrow', shortcut: 'A', Icon: ArrowRight },
  { id: 'text', label: 'Text', shortcut: 'T', Icon: Type },
  { id: 'image', label: 'Image / Sticker', shortcut: 'I', Icon: ImagePlus },
  { id: 'hand', label: 'Hand (Pan)', shortcut: 'H', Icon: Hand }
];

export function EditorToolDock({ activeTool, onSelectTool, onPickImage }) {
  return (
    <div className="tool-dock" role="toolbar" aria-label="Editor Tools">
      {TOOLS.map(({ id, label, shortcut, Icon }) => (
        <Button
          key={id}
          variant={activeTool === id ? 'primary' : 'ghost'}
          onClick={() => {
            if (id === 'image') {
              onPickImage();
            } else {
              onSelectTool(id);
            }
          }}
          title={`${label} (${shortcut})`}
        >
          <Icon size={15} />
        </Button>
      ))}
    </div>
  );
}

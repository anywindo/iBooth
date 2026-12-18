import React, { useState } from 'react';
import { Home as HomeIcon, Undo2, Redo2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '../Button.jsx';
import { isElectron, isMac } from '../../core/platform.js';

export function EditorMenu({
  navigate,
  onNewTemplate,
  onSave,
  onUploadFrame,
  onUndo,
  onRedo,
  pastCount,
  futureCount
}) {
  const { t } = useTranslation();
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [editMenuOpen, setEditMenuOpen] = useState(false);
  const isNativeMacMenu = isElectron() && isMac();

  return (
    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
      <button
        className="menu-dropdown-button"
        onClick={() => navigate('/')}
        title={t('booth.returnHome')}
        style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
      >
        <HomeIcon size={16} />
        <span>{t('common.home')}</span>
      </button>

      {!isNativeMacMenu && (
        <>
          <div className="menu-dropdown" onMouseLeave={() => setFileMenuOpen(false)}>
            <button
              className="menu-dropdown-button"
              onPointerDown={() => setFileMenuOpen((prev) => !prev)}
            >
              File
            </button>
            {fileMenuOpen && (
              <div className="menu-dropdown-content" onClick={() => setFileMenuOpen(false)}>
                <button className="menu-dropdown-item" onClick={onNewTemplate}>
                  New Template
                </button>
                <div className="menu-divider" />
                <button
                  className="menu-dropdown-item"
                  onClick={onSave}
                  style={{ color: '#10b981', fontWeight: 'bold' }}
                >
                  Save Template
                  <span style={{ opacity: 0.5, float: 'right' }}>⌘S</span>
                </button>
                <div className="menu-divider" />
                <button className="menu-dropdown-item" onClick={onUploadFrame}>
                  Upload Frame...
                </button>
              </div>
            )}
          </div>

          <div className="menu-dropdown" onMouseLeave={() => setEditMenuOpen(false)}>
            <button
              className="menu-dropdown-button"
              onPointerDown={() => setEditMenuOpen((prev) => !prev)}
            >
              Edit
            </button>
            {editMenuOpen && (
              <div className="menu-dropdown-content" onClick={() => setEditMenuOpen(false)}>
                <button className="menu-dropdown-item" disabled={pastCount === 0} onClick={onUndo}>
                  Undo <span style={{ opacity: 0.5, float: 'right' }}>⌘Z</span>
                </button>
                <button className="menu-dropdown-item" disabled={futureCount === 0} onClick={onRedo}>
                  Redo <span style={{ opacity: 0.5, float: 'right' }}>⇧⌘Z</span>
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export function EditorActions({
  navigate,
  returnTo,
  templateId,
  saveStatus,
  pastCount,
  futureCount,
  onUndo,
  onRedo,
  onSave
}) {
  return (
    <>
      <Button
        variant="icon"
        title="Undo (⌘Z)"
        onClick={onUndo}
        disabled={pastCount === 0}
      >
        <Undo2 size={16} />
      </Button>
      <Button
        variant="icon"
        title="Redo (⇧⌘Z)"
        onClick={onRedo}
        disabled={futureCount === 0}
      >
        <Redo2 size={16} />
      </Button>
      <Button
        variant="primary"
        onClick={onSave}
        disabled={saveStatus === 'saving'}
      >
        {saveStatus === 'saving' ? 'Saving...' : 'Save'}
      </Button>
      <Button
        variant="warning"
        onClick={() => navigate(`/booth/${templateId}`, { state: { returnTo } })}
      >
        Start
      </Button>
    </>
  );
}

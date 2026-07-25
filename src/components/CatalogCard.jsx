import React from 'react';
import { motion } from 'framer-motion';
import { Heart, Star, Share2, Trash2 } from 'lucide-react';
import { Button } from './Button';
import { formatTemplateDate } from './TemplateDrawer';
import { getLocalMediaUrl } from '../core/platform';

export function getInitials(name) {
  if (!name) return '?';
  return name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
}

export function getRandomColor(name) {
  if (!name) return '#6b7280';
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const c = (hash & 0x00FFFFFF).toString(16).toUpperCase();
  return '#' + '00000'.substring(0, 6 - c.length) + c;
}

export const TemplateThumbnail = ({ template }) => {
  const aspectRatio = (template.width || 1200) / (template.height || 1800);
  const tWidth = template.width || 1200;
  const tHeight = template.height || 1800;

  return (
    <div style={{
      position: 'relative',
      height: '100%',
      maxHeight: '240px',
      aspectRatio,
      margin: '0 auto',
      background: '#fff',
      boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
    }}>
      {!(template.frameImage || template.frame_image_url) && template.slots?.map(slot => (
        <div key={slot.id} style={{
          position: 'absolute',
          left: `${(slot.x / tWidth) * 100}%`,
          top: `${(slot.y / tHeight) * 100}%`,
          width: `${(slot.width / tWidth) * 100}%`,
          height: `${(slot.height / tHeight) * 100}%`,
          borderRadius: slot.radius ? `${(slot.radius / tWidth) * 100}%` : 0,
          backgroundColor: '#e2e8f0',
          border: '1px solid #cbd5e1',
          transform: `rotate(${slot.rotation || 0}deg)`
        }} />
      ))}
      {(template.frameImage || template.frame_image_url) && (
        <img src={getLocalMediaUrl(template.frameImage || template.frame_image_url)} alt={template.name} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none' }} draggable="false" />
      )}
    </div>
  );
};

export function CatalogCard({ 
  template,
  creatorName,
  isAuthenticated,
  user,
  likedTemplateIds = [],
  toggleLike,
  setTemplates,
  loadTemplateToEditor,
  startBoothSession,
  setSelectedTemplate,
  showToast,
  setTemplateToDelete
}) {
  return (
    <motion.article
      className="catalog-card"
      onClick={() => setSelectedTemplate(template)}
      style={{ cursor: 'pointer' }}
      variants={{
        hidden: { opacity: 0, y: 14 },
        show: { opacity: 1, y: 0 }
      }}
    >
      <div className="catalog-preview">
        <div className="catalog-preview-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <div style={{
            width: '18px',
            height: '18px',
            borderRadius: '50%',
            background: getRandomColor(creatorName),
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '8px',
            fontWeight: 800
          }}>
            {getInitials(creatorName)}
          </div>
          <span>{creatorName}</span>
        </div>
        <TemplateThumbnail template={template} />
      </div>
      <div className="catalog-card-body">
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
            <h3 style={{ margin: 0 }}>{template.name}</h3>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center' }}>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (!isAuthenticated || user?.id === 'local') {
                    toggleLike(template.id);
                    return;
                  }
                  toggleLike(template.id);
                  setTemplates(current => current.map(t => {
                    if (t.id === template.id) {
                      const isCurrentlyLiked = likedTemplateIds.includes(template.id);
                      return { ...t, like_count: (t.like_count || 0) + (isCurrentlyLiked ? -1 : 1) };
                    }
                    return t;
                  }));
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '2px 4px',
                  color: likedTemplateIds.includes(template.id) ? '#ef4444' : 'var(--text)',
                  transition: 'color 0.2s ease, transform 0.1s ease',
                  transform: 'scale(1)',
                }}
                onMouseDown={(e) => e.currentTarget.style.transform = 'scale(0.9)'}
                onMouseUp={(e) => e.currentTarget.style.transform = 'scale(1)'}
                onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
              >
                <Heart size={14} fill={likedTemplateIds.includes(template.id) ? '#ef4444' : 'none'} />
                <span style={{ fontSize: '11px', fontWeight: 600 }}>{template.like_count || 0}</span>
              </button>
              
              {template.average_rating > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '2px 4px', color: '#eab308' }}>
                  <Star size={14} fill="#eab308" />
                  <span style={{ fontSize: '11px', fontWeight: 600 }}>{Number(template.average_rating).toFixed(1)}</span>
                </div>
              )}

              <span className="catalog-badge" style={{ fontSize: '10px', padding: '2px 6px', background: 'var(--accent-bg)', color: 'var(--accent)', border: '1px solid var(--accent)', borderRadius: '4px', fontWeight: 700 }}>
                {template.details.format}
              </span>
              <span className="catalog-badge" style={{ fontSize: '10px', padding: '2px 6px', background: 'var(--bg)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: '4px', fontWeight: 700 }}>
                {template.details.slotsCount} slots
              </span>
            </div>
          </div>
          <p style={{ marginTop: '8px' }}>Created {formatTemplateDate(template.created_at)}</p>
        </div>
        <div className="catalog-card-actions">
          {(isAuthenticated && (user?.role === 'super_admin' || user?.id === template.owner_id || template.owner_id === 'local')) && (
            <Button onClick={(e) => { e.stopPropagation(); loadTemplateToEditor(template); }}>Edit</Button>
          )}
          <Button variant="primary" style={{ flex: 1 }} onClick={(e) => { e.stopPropagation(); startBoothSession(template); }}>Start</Button>
          <Button
            title="Share template"
            aria-label={`Share ${template.name}`}
            onClick={(e) => {
              e.stopPropagation();
              const isElectronEnv = window && window.process && window.process.type;
              const baseUrl = isElectronEnv ? 'https://ibooth.arwndoprtma.space' : window.location.origin;
              const shareUrl = `${baseUrl}/share?t=${template.id}`;
              navigator.clipboard.writeText(shareUrl)
                .then(() => showToast('Share link copied to clipboard!', 'success'))
                .catch(() => showToast('Failed to copy link', 'error'));
            }}
            style={{ flex: 'none', padding: '0 16px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <Share2 size={15} />
          </Button>
          {(isAuthenticated && (user?.role === 'super_admin' || user?.id === template.owner_id || template.owner_id === 'local')) && (
            <Button
              className="catalog-delete-button"
              title="Delete template"
              aria-label={`Delete ${template.name}`}
              onClick={(event) => { event.stopPropagation(); setTemplateToDelete(template.id); }}
            >
              <Trash2 size={15} />
            </Button>
          )}
        </div>
      </div>
    </motion.article>
  );
}

export function EmptySlotCard() {
  return (
    <motion.article
      className="catalog-card"
      style={{ opacity: 0.2, borderStyle: 'dashed', borderColor: 'var(--border)', background: 'transparent', boxShadow: 'none' }}
      variants={{
        hidden: { opacity: 0, y: 14 },
        show: { opacity: 0.2, y: 0 }
      }}
    >
      <div className="catalog-preview" style={{ background: 'transparent', borderBottomStyle: 'dashed', boxShadow: 'none' }}>
      </div>
      <div className="catalog-card-body" style={{ opacity: 0 }}>
        <div>
          <h3>Placeholder</h3>
          <p>Hidden</p>
        </div>
        <div className="catalog-card-actions">
          <Button>Start</Button>
        </div>
      </div>
    </motion.article>
  );
}

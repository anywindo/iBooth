import React from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { Heart, Star, Share2, Trash2 } from 'lucide-react';
import { Button } from './Button';
import { formatTemplateDate } from './TemplateDrawer';
import { getLocalMediaUrl } from '../core/platform';
import { useIsMobilePortrait } from '../hooks/useIsMobilePortrait.js';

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
      overflow: 'hidden',
      boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
    }}>
      {template.slots?.map(slot => (
        <div key={slot.id} style={{
          position: 'absolute',
          left: `${(slot.x / tWidth) * 100}%`,
          top: `${(slot.y / tHeight) * 100}%`,
          width: `${(slot.width / tWidth) * 100}%`,
          height: `${(slot.height / tHeight) * 100}%`,
          borderRadius: slot.radius ? `${(slot.radius / tWidth) * 100}%` : 0,
          overflow: 'hidden',
          transform: `rotate(${slot.rotation || 0}deg)`
        }}>
          <img
            src="/photo-placeholder.webp"
            alt="placeholder"
            loading="lazy"
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', pointerEvents: 'none' }}
            draggable="false"
          />
        </div>
      ))}
      {(template.frameImage || template.frame_image_url) && (
        <img src={getLocalMediaUrl(template.frameImage || template.frame_image_url)} alt={template.name} loading="lazy" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none' }} draggable="false" />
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
  setTemplateToDelete,
  disableEditing = false,
  hideSocial = false,
  dataTour
}) {
  const { t } = useTranslation();
  const isMobilePortrait = useIsMobilePortrait();
  return (
    <motion.article
      className="catalog-card"
      data-tour={dataTour}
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
              {!hideSocial && (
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
                        return { ...t, like_count: Math.max(0, (t.like_count || 0) + (isCurrentlyLiked ? -1 : 1)) };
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
              )}
              
              {!hideSocial && template.average_rating > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '2px 4px', color: '#eab308' }}>
                  <Star size={14} fill="#eab308" />
                  <span style={{ fontSize: '11px', fontWeight: 600 }}>{Number(template.average_rating).toFixed(1)}</span>
                </div>
              )}

              <span className="catalog-badge" style={{ fontSize: '10px', padding: '2px 6px', background: 'var(--accent-bg)', color: 'var(--accent)', border: '1px solid var(--accent)', borderRadius: '4px', fontWeight: 700 }}>
                {template.details.format}
              </span>
              <span className="catalog-badge" style={{ fontSize: '10px', padding: '2px 6px', background: 'var(--bg)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: '4px', fontWeight: 700 }}>
                {t('catalog.slotsCount', { count: template.details.slotsCount })}
              </span>
            </div>
          </div>
          <p style={{ marginTop: '8px' }}>{t('catalog.created', { date: formatTemplateDate(template.created_at) })}</p>
        </div>
        <div className="catalog-card-actions">
          {(!disableEditing && !isMobilePortrait && isAuthenticated && (user?.role === 'super_admin' || user?.id === template.owner_id || template.owner_id === 'local')) && (
            <Button onClick={(e) => { e.stopPropagation(); loadTemplateToEditor(template); }}>{t('catalog.edit')}</Button>
          )}
          <Button variant="primary" style={{ flex: 1 }} onClick={(e) => { e.stopPropagation(); startBoothSession(template); }}>{t('catalog.start')}</Button>
          {!hideSocial && (
            <Button
              title={t('catalog.shareTemplate')}
              aria-label={t('catalog.shareNamed', { name: template.name })}
              onClick={(e) => {
                e.stopPropagation();
                const isElectronEnv = window && window.process && window.process.type;
                const baseUrl = isElectronEnv ? 'https://ibooth.arwndoprtma.space' : window.location.origin;
                const shareUrl = `${baseUrl}/share?t=${template.id}`;
                navigator.clipboard.writeText(shareUrl)
                  .then(() => showToast(t('catalog.shareCopied'), 'success'))
                  .catch(() => showToast(t('catalog.copyFailed'), 'error'));
              }}
              style={{ flex: 'none', padding: '0 16px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <Share2 size={15} />
            </Button>
          )}
          {(!disableEditing && isAuthenticated && (user?.role === 'super_admin' || user?.id === template.owner_id || template.owner_id === 'local')) && (
            <Button
              className="catalog-delete-button"
              title={t('catalog.deleteTemplate')}
              aria-label={t('catalog.deleteNamed', { name: template.name })}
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

export function EmptySlotCard({ shimmer = false }) {
  return (
    <motion.article
      className={`catalog-card catalog-card-empty${shimmer ? ' is-shimmer' : ''}`}
      aria-hidden="true"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
    >
      <div className="catalog-preview catalog-preview-empty-slot">
        {shimmer && (
          <>
            <div
              className="catalog-shimmer"
              style={{
                position: 'absolute',
                top: '12px',
                left: '12px',
                width: '74px',
                height: '24px',
                borderRadius: '999px'
              }}
            />
            <div
              className="catalog-shimmer"
              style={{
                width: '150px',
                height: '225px',
                borderRadius: '10px'
              }}
            />
          </>
        )}
      </div>
      <div className="catalog-card-body">
        {shimmer ? (
          <>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <div className="catalog-shimmer" style={{ width: '52%', height: '20px', borderRadius: '6px' }} />
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                  <div className="catalog-shimmer" style={{ width: '38px', height: '20px', borderRadius: '4px' }} />
                  <div className="catalog-shimmer" style={{ width: '48px', height: '20px', borderRadius: '4px' }} />
                </div>
              </div>
              <div className="catalog-shimmer" style={{ width: '38%', height: '14px', borderRadius: '6px', marginTop: '10px' }} />
            </div>
            <div className="catalog-card-actions">
              <div className="catalog-shimmer" style={{ flex: 1, height: '48px', borderRadius: '10px' }} />
              <div className="catalog-shimmer" style={{ flex: '0 0 48px', height: '48px', borderRadius: '10px' }} />
            </div>
          </>
        ) : (
          <div style={{ opacity: 0, display: 'flex', flexDirection: 'column', gap: '16px', flexGrow: 1, justifyContent: 'space-between' }}>
            <div>
              <h3>Placeholder</h3>
              <p>Hidden</p>
            </div>
            <div className="catalog-card-actions">
              <Button>Start</Button>
            </div>
          </div>
        )}
      </div>
    </motion.article>
  );
}

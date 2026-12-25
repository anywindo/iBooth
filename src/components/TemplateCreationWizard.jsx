import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { X, Upload, Sparkles, FileEdit, Check, ArrowRight } from 'lucide-react';
import { Button } from './Button.jsx';
import { Select } from './ui/Select.jsx';
import { useStore } from '../core/useStore.js';
import { useAuthStore } from '../store/authStore.js';
import { analyzeFrameSlots } from '../core/frameSlotAi.js';
import { compressToTransparentWebp } from '../utils/compressor.js';
import { TEMPLATE_COLOR_STYLES, TEMPLATE_THEMES } from '../core/constants.js';
import { isElectron } from '../core/platform.js';
import { findBestPresetForFrame } from './editor/editorUtils.js';

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function readImageSize(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.width, height: img.height });
    img.onerror = reject;
    img.src = src;
  });
}

export const TemplateCreationWizard = ({ isOpen, onClose, onOpenAdvanced }) => {
  const { t } = useTranslation();
  const user = useAuthStore(state => state.user);
  const [step, setStep] = useState('choose'); // 'choose', 'simplified'
  const [name, setName] = useState('');
  const [format, setFormat] = useState('4x6');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [theme, setTheme] = useState('General');
  const [colorStyle, setColorStyle] = useState('Light');
  const [frameImage, setFrameImage] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [frameSize, setFrameSize] = useState({ width: 0, height: 0 });
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzedSlots, setAnalyzedSlots] = useState([]);
  const [isSaving, setIsSaving] = useState(false);

  const fileInputRef = useRef(null);
  const saveTemplate = useStore(state => state.saveTemplate);
  const showToast = useStore(state => state.showToast);

  const resetState = () => {
    setStep('choose');
    setName('');
    setFormat('4x6');
    setDescription('');
    setTags('');
    setTheme('General');
    setColorStyle('Light');
    setFrameImage(null);
    setFrameSize({ width: 0, height: 0 });
    setIsAnalyzing(false);
    setAnalyzedSlots([]);
    setIsSaving(false);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleOpenAdvanced = () => {
    // Pass whatever data they've inputted so far to the advanced editor
    let initialTemplate = null;
    if (name || description || frameImage || tags || theme !== 'General' || colorStyle !== 'Light') {
      initialTemplate = {
        name,
        description,
        tags: tags ? tags.split(',').map(t => t.trim()).filter(Boolean) : [],
        theme,
        colorStyle,
        details: {
          format,
          slotsCount: analyzedSlots.length || 0,
        },
        slots: analyzedSlots || [],
        frameImage: frameImage || null,
        width: frameSize?.width || 1200,
        height: frameSize?.height || 1800,
        background: '#ffffff'
      };
    }
    handleClose();
    onOpenAdvanced(initialTemplate);
  };

  const handleFileUpload = async (file) => {
    if (!file) return;

    try {
      setIsAnalyzing(true);
      const compressedBlob = await compressToTransparentWebp(file, 2);
      const dataUrl = await readFileAsDataUrl(compressedBlob);
      const size = await readImageSize(dataUrl);

      setFrameImage(dataUrl);
      setFrameSize(size);

      // Auto-detect format based on aspect ratio
      const ratio = size.width / size.height;
      if (ratio >= 0.9 && ratio <= 1.1) {
        setFormat('Square');
      } else if (ratio <= 0.45 || ratio >= 2.2) {
        setFormat('2x6');
      } else {
        setFormat('4x6');
      }

      // Temporary template object for AI
      const tempTemplate = { width: size.width, height: size.height };
      const result = await analyzeFrameSlots(dataUrl, tempTemplate);

      if (result.slots && result.slots.length > 0) {
        setAnalyzedSlots(result.slots);
        showToast(t('templateWizard.toastAiDetected', { count: result.slots.length }), 'success');
      } else {
        showToast(t('templateWizard.toastAiNoSlots'), 'warning');
      }
    } catch (err) {
      console.error(err);
      showToast(t('templateWizard.toastAnalyzeError'), 'error');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSavePublish = async () => {
    if (!name.trim()) {
      showToast(t('templateWizard.toastEnterName'), 'warning');
      return;
    }
    if (!frameImage) {
      showToast(t('templateWizard.toastUploadFrame'), 'warning');
      return;
    }
    if (analyzedSlots.length === 0) {
      showToast(t('templateWizard.toastNoSlotsUseAdvanced'), 'warning');
      return;
    }
    if (!isElectron() && !user?.id) {
      showToast(t('templateWizard.toastLoginToPublish'), 'warning');
      return;
    }

    setIsSaving(true);
    try {
      const preset = findBestPresetForFrame(frameSize);
      const parsedTags = tags.split(',').map((t) => t.trim()).filter(Boolean);
      const newTemplate = {
        name,
        presetId: preset.id,
        dpi: preset.dpi,
        description,
        tags: parsedTags,
        theme,
        colorStyle,
        details: {
          format,
          slotsCount: analyzedSlots.length
        },
        slots: analyzedSlots,
        frameImage,
        width: frameSize.width,
        height: frameSize.height,
        background: '#ffffff'
      };

      const { success, error } = await saveTemplate(newTemplate, user?.id || 'local', null);
      if (!success) throw new Error(error || t('templateWizard.toastSaveFailed'));

      showToast(t('templateWizard.toastPublished'), 'success');
      handleClose();
    } catch (err) {
      console.error(err);
      showToast(t('templateWizard.toastPublishError'), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            style={{
              position: 'relative', width: step === 'simplified' ? '900px' : '600px', maxWidth: '90vw', background: 'var(--panel)',
              borderRadius: '16px', border: '1px solid var(--border)', boxShadow: '0 24px 48px rgba(0,0,0,0.4)',
              overflow: 'hidden', display: 'flex', flexDirection: 'column', transition: 'width 0.3s ease'
            }}
          >
            {/* Header */}
            <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg)' }}>
              <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 600, color: 'var(--text-h)' }}>
                {step === 'choose' ? t('templateWizard.titleCreate') : t('templateWizard.titleSimplified')}
              </h2>
              <Button variant="ghost" onClick={handleClose} style={{ padding: '6px' }}><X size={18} /></Button>
            </div>

            {/* Body */}
            <div style={{ padding: '32px', display: 'flex', flexDirection: 'column', gap: '24px' }}>

              {step === 'choose' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                  <button
                    onClick={() => setStep('simplified')}
                    style={{ background: 'var(--bg)', border: '2px solid var(--accent)', borderRadius: '12px', padding: '24px', textAlign: 'left', cursor: 'pointer', transition: 'all 0.2s', display: 'flex', flexDirection: 'column', gap: '12px' }}
                    className="hover-lift"
                  >
                    <div style={{ background: 'var(--accent-bg)', width: '40px', height: '40px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent)' }}>
                      <Sparkles size={20} />
                    </div>
                    <h3 style={{ margin: 0, fontSize: '16px', color: 'var(--text-h)' }}>{t('templateWizard.simplifiedTitle')}</h3>
                    <p style={{ margin: 0, fontSize: '13px', color: 'var(--text)', lineHeight: 1.5 }}>{t('templateWizard.simplifiedDesc')}</p>
                  </button>

                  <button
                    onClick={handleOpenAdvanced}
                    style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '12px', padding: '24px', textAlign: 'left', cursor: 'pointer', transition: 'all 0.2s', display: 'flex', flexDirection: 'column', gap: '12px' }}
                    className="hover-lift"
                  >
                    <div style={{ background: 'rgba(255,255,255,0.05)', width: '40px', height: '40px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text)' }}>
                      <FileEdit size={20} />
                    </div>
                    <h3 style={{ margin: 0, fontSize: '16px', color: 'var(--text-h)' }}>{t('templateWizard.advancedTitle')}</h3>
                    <p style={{ margin: 0, fontSize: '13px', color: 'var(--text)', lineHeight: 1.5 }}>{t('templateWizard.advancedDesc')}</p>
                  </button>
                </div>
              )}

              {step === 'simplified' && (
                <div style={{ display: 'flex', gap: '32px' }}>
                  {/* Left Column: Form */}
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text)' }}>{t('templateWizard.nameLabel')}</label>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={t('templateWizard.namePlaceholder')}
                        style={{ boxSizing: 'border-box', height: '42px', padding: '0 12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-h)', fontSize: '14px', outline: 'none', width: '100%' }}
                      />
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text)' }}>{t('templateWizard.descriptionLabel')}</label>
                      <textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder={t('templateWizard.descriptionPlaceholder')}
                        style={{ boxSizing: 'border-box', minHeight: '80px', padding: '12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-h)', fontSize: '14px', outline: 'none', width: '100%', resize: 'vertical' }}
                      />
                    </div>

                    <div style={{ display: 'flex', gap: '16px' }}>
                      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text)' }}>{t('templateWizard.themeLabel')}</label>
                        <Select
                          value={theme}
                          onChange={(e) => setTheme(e.target.value)}
                          style={{ height: '42px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-h)' }}
                        >
                          {TEMPLATE_THEMES.map((item) => (
                            <option key={item} value={item}>{item}</option>
                          ))}
                        </Select>
                      </div>
                      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text)' }}>{t('templateWizard.colorStyleLabel')}</label>
                        <Select
                          value={colorStyle}
                          onChange={(e) => setColorStyle(e.target.value)}
                          style={{ height: '42px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-h)' }}
                        >
                          {TEMPLATE_COLOR_STYLES.map((style) => (
                            <option key={style} value={style}>{style}</option>
                          ))}
                        </Select>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text)' }}>{t('templateWizard.tagsLabel')}</label>
                      <input
                        type="text"
                        value={tags}
                        onChange={(e) => setTags(e.target.value)}
                        placeholder={t('templateWizard.tagsPlaceholder')}
                        style={{ boxSizing: 'border-box', height: '42px', padding: '0 12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text-h)', fontSize: '14px', outline: 'none', width: '100%' }}
                      />
                    </div>
                  </div>

                  {/* Right Column: Frame Image */}
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px', minWidth: '280px' }}>
                    <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text)' }}>{t('templateWizard.frameImageLabel')}</label>


                    {!frameImage ? (
                      <div
                        onClick={() => fileInputRef.current?.click()}
                        onDragOver={(e) => { e.preventDefault(); if (!isAnalyzing) setIsDragging(true); }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setIsDragging(false);
                          if (isAnalyzing) return;
                          const file = e.dataTransfer.files?.[0];
                          if (file && file.type.startsWith('image/')) handleFileUpload(file);
                        }}
                        style={{ flex: 1, minHeight: '260px', border: `2px dashed ${isDragging ? 'var(--accent)' : 'var(--border)'}`, borderRadius: '12px', padding: '40px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', cursor: 'pointer', background: isDragging ? 'rgba(var(--accent-rgb), 0.08)' : 'rgba(255,255,255,0.02)', transition: 'background 0.2s, border-color 0.2s' }}
                      >
                        {isAnalyzing ? (
                          <div className="loading-spinner" style={{ width: 32, height: 32, border: '3px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
                        ) : (
                          <>
                            <Upload size={24} color="var(--text)" />
                            <div style={{ textAlign: 'center' }}>
                              <p style={{ margin: '0 0 4px 0', fontWeight: 600, color: 'var(--text-h)' }}>{t('templateWizard.clickUpload')}</p>
                              <p style={{ margin: 0, fontSize: '12px', color: 'var(--text)' }}>{t('templateWizard.uploadHint')}</p>
                              <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: 'var(--text)' }}>{t('templateWizard.dragDropHint')}</p>
                            </div>
                          </>
                        )}
                      </div>
                    ) : (
                      <div style={{ position: 'relative', border: '1px solid var(--border)', borderRadius: '8px', background: 'var(--code-bg)', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '20px', minHeight: '200px' }}>
                        <div style={{ position: 'relative', width: 'auto', height: '100%', maxHeight: '300px', aspectRatio: `${frameSize.width}/${frameSize.height}` }}>
                          <img src={frameImage} alt={t('templateWizard.framePreviewAlt')} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                          {/* AI Slots Overlay */}
                          {analyzedSlots.map((slot, index) => (
                            <div key={slot.id} style={{
                              position: 'absolute',
                              left: `${(slot.x / frameSize.width) * 100}%`,
                              top: `${(slot.y / frameSize.height) * 100}%`,
                              width: `${(slot.width / frameSize.width) * 100}%`,
                              height: `${(slot.height / frameSize.height) * 100}%`,
                              border: '2px solid var(--accent)',
                              background: 'rgba(var(--accent-rgb), 0.2)',
                              display: 'flex', alignItems: 'center', justifyContent: 'center'
                            }}>
                              <span style={{ background: 'var(--accent)', color: '#fff', fontSize: '10px', padding: '2px 6px', borderRadius: '4px', fontWeight: 'bold' }}>{t('templateWizard.slotLabel', { number: index + 1 })}</span>
                            </div>
                          ))}
                        </div>
                        <Button
                          variant="ghost"
                          size="small"
                          onClick={() => { setFrameImage(null); setAnalyzedSlots([]); }}
                          style={{ position: 'absolute', top: '8px', right: '8px', background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}
                        >
                          <X size={14} />
                        </Button>
                      </div>
                    )}
                    <input type="file" ref={fileInputRef} onChange={(e) => { handleFileUpload(e.target.files[0]); e.target.value = ''; }} accept="image/png,image/jpeg,image/webp" style={{ display: 'none' }} />
                  </div>

                </div>
              )}
            </div>

            {/* Footer */}
            {step === 'simplified' && (
              <div style={{ padding: '16px 24px', borderTop: '1px solid var(--border)', background: 'var(--bg)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Button variant="ghost" onClick={() => setStep('choose')}>{t('templateWizard.back')}</Button>
                <div style={{ display: 'flex', gap: '12px' }}>
                  <Button variant="secondary" onClick={handleOpenAdvanced} disabled={isSaving || isAnalyzing}>
                    <FileEdit size={16} /> {t('templateWizard.openAdvanced')}
                  </Button>
                  <Button variant="primary" onClick={handleSavePublish} disabled={isSaving || isAnalyzing || !frameImage}>
                    {isSaving ? t('templateWizard.publishing') : <><Check size={16} /> {t('templateWizard.savePublish')}</>}
                  </Button>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

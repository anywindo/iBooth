import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useStore, loadFinalSession } from '../core/useStore.js';
import { formatMm, getTemplatePreset } from '../core/constants.js';
import { AppShell } from '../components/AppShell.jsx';
import { Button } from '../components/Button.jsx';
import TemplateCanvas from '../components/TemplateCanvas.jsx';
import Dialog from '../components/Dialog.jsx';
import { motion, AnimatePresence } from 'framer-motion';
import { Printer, Download, ArrowLeft, RotateCcw, LogOut, SlidersHorizontal, ChevronDown, ZoomIn, ZoomOut, Maximize, Minus, Plus } from 'lucide-react';
import { isElectron } from '../core/platform.js';

function slug(value) {
  return String(value || 'photobooth-strip')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'photobooth-strip';
}

export default function PreviewScreen({ navigate }) {
  const location = useLocation();
  const returnTo = location.state?.returnTo || '/';
  const paneRef = useRef(null);
  const canvasRef = useRef(null);
  const template = useStore((store) => store.template);
  const logTemplateEvent = useStore((store) => store.logTemplateEvent);
  const setBooth = useStore((store) => store.setBooth);
  const previewZoom = useStore((store) => store.previewZoom);
  const setPreviewZoom = useStore((store) => store.setPreviewZoom);
  const [fitZoom, setFitZoom] = useState(previewZoom);
  const session = loadFinalSession();
  const preset = getTemplatePreset(template);
  const output = useMemo(() => ({
    width: session.width || template.width,
    height: session.height || template.height,
    mmWidth: session.mmWidth || preset.mmWidth,
    mmHeight: session.mmHeight || preset.mmHeight,
    dpi: session.dpi || preset.dpi,
    bleed: session.bleed || template.bleed || 2,
    bleedColor: session.bleedColor || template.bleedColor || '#ffffff',
    enableBleed: session.enableBleed ?? template.enableBleed ?? false
  }), [session.width, session.height, session.mmWidth, session.mmHeight, session.dpi, session.bleed, session.bleedColor, session.enableBleed, template.width, template.height, template.bleed, template.bleedColor, template.enableBleed, preset]);

  const exportSettings = useStore((store) => store.exportSettings);
  const [filename, setFilename] = useState(slug(session.templateName || template.name));
  const [format, setFormat] = useState(exportSettings?.format || 'png');
  const [ppi, setPpi] = useState(exportSettings?.ppi || output.dpi);
  const [showExportSettings, setShowExportSettings] = useState(false);
  const [colorMode, setColorMode] = useState(exportSettings?.colorMode || 'rgb');
  const [includeBleed, setIncludeBleed] = useState(
    typeof exportSettings?.includeBleed === 'boolean' ? exportSettings.includeBleed : output.enableBleed
  );
  const [previewBleed, setPreviewBleed] = useState(
    typeof exportSettings?.bleed === 'number' ? exportSettings.bleed : output.bleed
  );
  const [previewBleedColor, setPreviewBleedColor] = useState(
    exportSettings?.bleedColor || output.bleedColor
  );
  const [showExitDialog, setShowExitDialog] = useState(false);
  const [showNewSessionDialog, setShowNewSessionDialog] = useState(false);
  const [printCopies, setPrintCopies] = useState(1);

  const scale = ppi / output.dpi;
  const imageWidth = Math.round(output.width * scale);
  const imageHeight = Math.round(output.height * scale);
  const bleedPixels = includeBleed ? Math.round(previewBleed / 25.4 * ppi) : 0;
  const exportWidth = imageWidth + 2 * bleedPixels;
  const exportHeight = imageHeight + 2 * bleedPixels;
  const targetWidth = session.image ? exportWidth : output.width;
  const targetHeight = session.image ? exportHeight : output.height;
  const minZoom = Math.min(0.1, fitZoom || 0.1);

  useEffect(() => {
    const node = paneRef.current;
    if (!node) return;
    const resize = () => {
      const availableWidth = Math.max(160, node.clientWidth - 72);
      const availableHeight = Math.max(160, node.clientHeight - 72);
      const nextFitZoom = Math.min(availableWidth / targetWidth, availableHeight / targetHeight, 1);
      setFitZoom(nextFitZoom);
      setPreviewZoom(nextFitZoom);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    return () => observer.disconnect();
  }, [targetWidth, targetHeight, setPreviewZoom]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !session.image) return;
    const image = new Image();
    image.onload = () => {
      const context = canvas.getContext('2d');
      context.clearRect(0, 0, canvas.width, canvas.height);
      
      const bPixels = includeBleed ? Math.round((previewBleed || 0) / 25.4 * ppi) : 0;
      const innerWidth = canvas.width - 2 * bPixels;
      const innerHeight = canvas.height - 2 * bPixels;
      
      if (format === 'jpeg') {
        context.fillStyle = '#ffffff';
        context.fillRect(bPixels, bPixels, innerWidth, innerHeight);
      }
      
      if (includeBleed && bPixels > 0) {
        context.fillStyle = previewBleedColor || '#ffffff';
        context.fillRect(0, 0, canvas.width, bPixels); // Top
        context.fillRect(0, canvas.height - bPixels, canvas.width, bPixels); // Bottom
        context.fillRect(0, bPixels, bPixels, canvas.height - 2 * bPixels); // Left
        context.fillRect(canvas.width - bPixels, bPixels, bPixels, canvas.height - 2 * bPixels); // Right
      }
      
      context.drawImage(image, bPixels, bPixels, innerWidth, innerHeight);
    };
    image.src = session.image;
  }, [session.image, includeBleed, previewBleed, previewBleedColor, output.dpi, format, ppi]);

  useEffect(() => {
    const pane = paneRef.current;
    if (!pane) return;

    const handleWheel = (e) => {
      if (e.ctrlKey) {
        e.preventDefault();
        const zoomSensitivity = 0.005;
        const zoomChange = e.deltaY * -zoomSensitivity;
        setPreviewZoom((prev) => Math.min(Math.max(minZoom, prev + zoomChange), 1.6));
      }
    };

    pane.addEventListener('wheel', handleWheel, { passive: false });
    return () => pane.removeEventListener('wheel', handleWheel);
  }, [setPreviewZoom, minZoom]);

  async function downloadFinal() {
    if (!session.image) return;
    const offscreen = document.createElement('canvas');
    offscreen.width = exportWidth;
    offscreen.height = exportHeight;
    const ctx = offscreen.getContext('2d');

    ctx.clearRect(0, 0, exportWidth, exportHeight);
    if (format === 'jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bleedPixels, bleedPixels, imageWidth, imageHeight);
    }
    
    if (includeBleed && bleedPixels > 0) {
      ctx.fillStyle = previewBleedColor || '#ffffff';
      ctx.fillRect(0, 0, exportWidth, bleedPixels);
      ctx.fillRect(0, exportHeight - bleedPixels, exportWidth, bleedPixels);
      ctx.fillRect(0, bleedPixels, bleedPixels, exportHeight - 2 * bleedPixels);
      ctx.fillRect(exportWidth - bleedPixels, bleedPixels, bleedPixels, exportHeight - 2 * bleedPixels);
    }
    
    logTemplateEvent(template.id, 'export', { format, resolution: ppi, colorMode });

    const img = new Image();
    img.onload = async () => {
      ctx.drawImage(img, bleedPixels, bleedPixels, imageWidth, imageHeight);
      const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';

      // If CMYK mode, convert colours to CMYK gamut
      if (colorMode === 'cmyk') {
        if (isElectron()) {
          // Electron: use sharp for accurate CMYK conversion
          try {
            const dataUrl = offscreen.toDataURL(mimeType, 1.0);
            const cmykDataUrl = await window.electronAPI.print.convertToCmyk(dataUrl);
            const link = document.createElement('a');
            link.href = cmykDataUrl;
            link.download = `${filename || 'photobooth'}.${format}`;
            link.click();
            return;
          } catch (err) {
            console.error('CMYK conversion failed, falling back to canvas conversion:', err);
          }
        }

        // Browser / fallback: RGB→CMYK→RGB round-trip via canvas pixels
        const imageData = ctx.getImageData(0, 0, offscreen.width, offscreen.height);
        const pixels = imageData.data;
        for (let i = 0; i < pixels.length; i += 4) {
          const r = pixels[i] / 255;
          const g = pixels[i + 1] / 255;
          const b = pixels[i + 2] / 255;
          const k = 1 - Math.max(r, g, b);
          if (k >= 1) {
            pixels[i] = pixels[i + 1] = pixels[i + 2] = 0;
          } else {
            const c = (1 - r - k) / (1 - k);
            const m = (1 - g - k) / (1 - k);
            const y = (1 - b - k) / (1 - k);
            pixels[i]     = Math.round(255 * (1 - c) * (1 - k));
            pixels[i + 1] = Math.round(255 * (1 - m) * (1 - k));
            pixels[i + 2] = Math.round(255 * (1 - y) * (1 - k));
          }
        }
        ctx.putImageData(imageData, 0, 0);
      }

      offscreen.toBlob((blob) => {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `${filename || 'photobooth'}.${format}`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      }, mimeType, 1.0);
    };
    img.src = session.image;
  }

  function printFinal() {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // For CMYK mode, create a converted copy of the canvas
    let printCanvas = canvas;
    if (colorMode === 'cmyk') {
      printCanvas = document.createElement('canvas');
      printCanvas.width = canvas.width;
      printCanvas.height = canvas.height;
      const pCtx = printCanvas.getContext('2d');
      pCtx.drawImage(canvas, 0, 0);
      const imageData = pCtx.getImageData(0, 0, printCanvas.width, printCanvas.height);
      const pixels = imageData.data;
      for (let i = 0; i < pixels.length; i += 4) {
        const r = pixels[i] / 255;
        const g = pixels[i + 1] / 255;
        const b = pixels[i + 2] / 255;
        const k = 1 - Math.max(r, g, b);
        if (k >= 1) {
          pixels[i] = pixels[i + 1] = pixels[i + 2] = 0;
        } else {
          const c = (1 - r - k) / (1 - k);
          const m = (1 - g - k) / (1 - k);
          const y = (1 - b - k) / (1 - k);
          pixels[i]     = Math.round(255 * (1 - c) * (1 - k));
          pixels[i + 1] = Math.round(255 * (1 - m) * (1 - k));
          pixels[i + 2] = Math.round(255 * (1 - y) * (1 - k));
        }
      }
      pCtx.putImageData(imageData, 0, 0);
    }

    // Perform strip doubling side-by-side on 4x6 sheet if this is a 2x6 strip preset (height/width ratio > 2.2)
    const isStrip = output.width > 0 && (output.height / output.width) > 2.2;
    let finalCanvas = printCanvas;

    if (isStrip) {
      const doubleCanvas = document.createElement('canvas');
      doubleCanvas.width = printCanvas.width * 2;
      doubleCanvas.height = printCanvas.height;
      const dCtx = doubleCanvas.getContext('2d');
      dCtx.drawImage(printCanvas, 0, 0);
      dCtx.drawImage(printCanvas, printCanvas.width, 0);
      finalCanvas = doubleCanvas;
    }
    
    const ps = useStore.getState().printerSettings;
    logTemplateEvent(template.id, 'print', { 
      copies: ps.enabled ? (ps.copies || 1) : 1, 
      colorMode 
    });

    const rawCopies = Math.max(1, printCopies || 1);
    const targetCopies = isStrip ? Math.ceil(rawCopies / 2) : rawCopies;

    if (isElectron()) {
      const ps = useStore.getState().printerSettings;
      const showToast = useStore.getState().showToast;
      showToast('Sending to printer...', 'info');

      window.electronAPI.print.printImage({
        imagePath: finalCanvas.toDataURL('image/png'),
        silent: ps.enabled && !!ps.deviceName,
        deviceName: ps.enabled ? ps.deviceName : '',
        copies: targetCopies,
        printerOptions: ps.enabled && ps.deviceName ? (ps.optionsByPrinter?.[ps.deviceName] || {}) : {}
      })
      .then(() => {
        showToast('Printed successfully!', 'success');
      })
      .catch(err => {
        console.error('Print failed:', err);
        showToast(`Print failed: ${err.message || err}`, 'danger');
      });
      return;
    }

    const win = window.open('', '_blank', 'width=900,height=1200');
    if (!win) return;
    const dataUrl = finalCanvas.toDataURL('image/png');
    const pagesHtml = Array.from({ length: targetCopies }, () => `<div class="print-page"><img src="${dataUrl}" /></div>`).join('');
    win.document.write(`
      <html>
        <head>
          <title>Print Photobooth Strip</title>
          <style>
            @page { margin: 0; }
            html, body { margin: 0; padding: 0; width: 100%; font-size: 0; line-height: 0; }
            .print-page { width: 100vw; height: 100vh; overflow: hidden; page-break-after: always; break-after: page; page-break-inside: avoid; break-inside: avoid; }
            .print-page:last-child { page-break-after: auto; break-after: auto; }
            .print-page img { width: 100%; height: 100%; display: block; object-fit: fill; }
          </style>
        </head>
        <body>${pagesHtml}</body>
      </html>
    `);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  }

  return (
    <AppShell
      title="Preview"
      hideAuthButton={true}
      onBack={() => navigate(`/booth/${template.id}`, { state: { returnTo } })}
      onNavigateAttempt={(action) => {
        setShowExitDialog(true);
      }}
    >
      <main className="preview-layout preview-touch-layout">
        <motion.section
          ref={paneRef}
          className="final-pane preview-touch-stage"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
        >
          <div className="preview-stage-viewport">
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.35, type: 'spring' }}
              style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}
            >
              {session.image ? (
                <canvas
                  ref={canvasRef}
                  className="preview-canvas"
                  width={exportWidth}
                  height={exportHeight}
                  style={{
                    width: exportWidth * previewZoom,
                    height: exportHeight * previewZoom
                  }}
                />
              ) : (
                <TemplateCanvas className="preview-canvas" template={template} style={{ width: output.width * previewZoom, height: output.height * previewZoom }} />
              )}
            </motion.div>
          </div>
          <div className="zoom-hud touch-zoom-hud">
            <button type="button" className="touch-zoom-btn" title="Zoom out" aria-label="Zoom out" onClick={() => setPreviewZoom(Math.max(minZoom, previewZoom / 1.15))}>
              <ZoomOut size={18} />
            </button>
            <button type="button" className="touch-zoom-btn touch-zoom-label" title="Fit to screen" onClick={() => setPreviewZoom(fitZoom)}>
              <Maximize size={16} />
              <span>Fit</span>
            </button>
            <button type="button" className="touch-zoom-btn touch-zoom-label" title="100%" onClick={() => setPreviewZoom(1)}>
              <span>{Math.round(previewZoom * 100)}%</span>
            </button>
            <button type="button" className="touch-zoom-btn" title="Zoom in" aria-label="Zoom in" onClick={() => setPreviewZoom(Math.min(1.6, previewZoom * 1.15))}>
              <ZoomIn size={18} />
            </button>
          </div>
        </motion.section>

        <aside className="export-pane preview-touch-sidebar">
          <div className="preview-touch-header">
            <h1 className="preview-touch-title">Your Photo is Ready</h1>
            <p className="preview-touch-subtitle">
              {exportWidth} × {exportHeight} px · {formatMm(output.mmWidth + (includeBleed ? previewBleed * 2 : 0))} × {formatMm(output.mmHeight + (includeBleed ? previewBleed * 2 : 0))} mm · {ppi} DPI
            </p>
          </div>

          {/* Primary Touch Actions */}
          <div className="preview-touch-primary-actions">
            <div className="touch-copies-control">
              <span className="touch-copies-label">Print Copies</span>
              <div className="touch-copies-stepper">
                <button
                  type="button"
                  className="touch-copies-btn"
                  aria-label="Decrease copies"
                  disabled={printCopies <= 1}
                  onClick={() => setPrintCopies((c) => Math.max(1, c - 1))}
                >
                  <Minus size={18} />
                </button>
                <span className="touch-copies-value" aria-live="polite">{printCopies}</span>
                <button
                  type="button"
                  className="touch-copies-btn"
                  aria-label="Increase copies"
                  disabled={printCopies >= 99}
                  onClick={() => setPrintCopies((c) => Math.min(99, c + 1))}
                >
                  <Plus size={18} />
                </button>
              </div>
            </div>
            <button type="button" className="primary touch-action-btn touch-action-hero" onClick={printFinal}>
              <Printer size={22} />
              <span>{printCopies > 1 ? `Print ${printCopies} Copies` : 'Print Photo'}</span>
            </button>
            <button type="button" className="touch-action-btn touch-action-secondary" onClick={downloadFinal}>
              <Download size={20} />
              <span>Download {format.toUpperCase()}</span>
            </button>
          </div>

          {/* Collapsible Export Settings */}
          <div className="touch-settings-card">
            <button
              type="button"
              className="touch-settings-trigger"
              onClick={() => setShowExportSettings((prev) => !prev)}
              aria-expanded={showExportSettings}
            >
              <span className="touch-settings-trigger-left">
                <SlidersHorizontal size={18} />
                <span>Export Settings</span>
              </span>
              <ChevronDown
                size={18}
                style={{
                  transform: showExportSettings ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 150ms ease'
                }}
              />
            </button>

            <AnimatePresence initial={false}>
              {showExportSettings && (
                <motion.div
                  className="touch-settings-body"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  style={{ overflow: 'hidden' }}
                >
                  <div className="touch-settings-fields">
                    <label className="touch-field">
                      <span>File Name</span>
                      <input className="touch-input" value={filename} onChange={e => setFilename(e.target.value)} />
                    </label>

                    <div className="touch-field">
                      <span>Format</span>
                      <div className="touch-segmented">
                        {['png', 'jpeg'].map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            className={`touch-seg-btn ${format === opt ? 'active' : ''}`}
                            onClick={() => setFormat(opt)}
                          >
                            {opt.toUpperCase()}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="touch-field">
                      <span>Quality (PPI)</span>
                      <div className="touch-segmented">
                        {[150, 300, 600].map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            className={`touch-seg-btn ${ppi === opt ? 'active' : ''}`}
                            onClick={() => setPpi(opt)}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="touch-field">
                      <span>Color Mode</span>
                      <div className="touch-segmented">
                        {[
                          { id: 'rgb', label: 'RGB (Digital)' },
                          { id: 'cmyk', label: 'CMYK (Print)' }
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            className={`touch-seg-btn ${colorMode === opt.id ? 'active' : ''}`}
                            onClick={() => setColorMode(opt.id)}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      className={`touch-toggle-row ${includeBleed ? 'active' : ''}`}
                      onClick={() => setIncludeBleed(!includeBleed)}
                      aria-pressed={includeBleed}
                    >
                      <span>Include Print Bleed</span>
                      <span className={`touch-switch ${includeBleed ? 'on' : ''}`}>
                        <span className="touch-switch-knob" />
                      </span>
                    </button>

                    {includeBleed && (
                      <>
                        <div className="form-grid">
                          <label className="touch-field">
                            <span>Bleed (mm)</span>
                            <input
                              className="touch-input"
                              type="number"
                              min="0"
                              step="0.5"
                              value={previewBleed ?? 2}
                              onChange={(event) => setPreviewBleed(Math.max(0, Number(event.target.value) || 0))}
                            />
                          </label>
                          <label className="touch-field">
                            <span>Bleed Color</span>
                            <input
                              className="touch-input"
                              type="color"
                              value={previewBleedColor || '#ffffff'}
                              onChange={(event) => setPreviewBleedColor(event.target.value)}
                              style={{ padding: '4px' }}
                            />
                          </label>
                        </div>
                        <p style={{ margin: 0, fontSize: '12px', lineHeight: 1.45, color: 'var(--muted)' }}>
                          Compensates for borderless printer overscan/cropping (~3–5 mm per edge) so your original photo isn&apos;t cut off when printing.
                        </p>
                      </>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="preview-touch-spacer" />

          {/* Secondary Navigation Touch Actions */}
          <div className="preview-touch-footer-actions">
            <button
              type="button"
              className="touch-action-btn touch-action-subtle"
              onClick={() => navigate(`/booth/${template.id}`, { state: { returnTo } })}
            >
              <ArrowLeft size={18} />
              <span>Back to Booth</span>
            </button>
            <div className="preview-touch-footer-row">
              <button
                type="button"
                className="touch-action-btn touch-action-subtle"
                onClick={() => setShowNewSessionDialog(true)}
              >
                <RotateCcw size={18} />
                <span>New Session</span>
              </button>
              <button
                type="button"
                className="touch-action-btn touch-action-danger"
                onClick={() => setShowExitDialog(true)}
              >
                <LogOut size={18} />
                <span>Exit</span>
              </button>
            </div>
          </div>
        </aside>
      </main>

      <Dialog
        isOpen={showNewSessionDialog}
        onClose={() => setShowNewSessionDialog(false)}
        title="Start New Session?"
        size="sm"
        footer={
          <>
            <Button onClick={() => setShowNewSessionDialog(false)}>Cancel</Button>
            <Button variant="warning" onClick={() => {
              setShowNewSessionDialog(false);
              setBooth(null);
              navigate(`/booth/${template.id}`, { state: { returnTo } });
            }}>New Session</Button>
          </>
        }
      >
        Are you sure you want to start a new session? Your current photos will be discarded.
      </Dialog>

      <Dialog
        isOpen={showExitDialog}
        onClose={() => setShowExitDialog(false)}
        title="Discard Photos & Exit?"
        size="sm"
        footer={
          <>
            <Button onClick={() => setShowExitDialog(false)}>Cancel</Button>
            <Button variant="danger" onClick={() => {
              setShowExitDialog(false);
              setBooth(null);
              navigate(returnTo);
            }}>Exit</Button>
          </>
        }
      >
        Are you sure you want to exit? Your current photos will be discarded.
      </Dialog>
    </AppShell>
  );
}

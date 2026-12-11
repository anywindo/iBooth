import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useStore, loadFinalSession } from '../core/useStore.js';
import { formatMm, getTemplatePreset } from '../core/constants.js';
import { AppShell } from '../components/AppShell.jsx';
import { Button } from '../components/Button.jsx';
import TemplateCanvas from '../components/TemplateCanvas.jsx';
import Dialog from '../components/Dialog.jsx';
import { motion } from 'framer-motion';
import { isElectron } from '../core/platform.js';
import GIF from 'gif.js';
import gifWorkerUrl from 'gif.js/dist/gif.worker.js?url';
import { drawTemplateToCanvas } from '../components/TemplateCanvas.jsx';

function slug(value) {
  return String(value || 'photobooth-strip')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'photobooth-strip';
}

const DraggableContainer = ({ children, delay }) => {
  const containerRef = useRef(null);
  const isDragging = useRef(false);
  const startPos = useRef({ x: 0, y: 0 });
  const scrollPos = useRef({ left: 0, top: 0 });

  const handleMouseDown = (e) => {
    isDragging.current = true;
    startPos.current = { x: e.clientX, y: e.clientY };
    if (containerRef.current) {
      scrollPos.current = { left: containerRef.current.scrollLeft, top: containerRef.current.scrollTop };
      containerRef.current.style.cursor = 'grabbing';
    }
  };

  const handleMouseMove = (e) => {
    if (!isDragging.current || !containerRef.current) return;
    e.preventDefault();
    const dx = e.clientX - startPos.current.x;
    const dy = e.clientY - startPos.current.y;
    containerRef.current.scrollLeft = scrollPos.current.left - dx;
    containerRef.current.scrollTop = scrollPos.current.top - dy;
  };

  const handleMouseUp = () => {
    isDragging.current = false;
    if (containerRef.current) containerRef.current.style.cursor = 'grab';
  };

  return (
    <motion.div
      ref={containerRef}
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.5, type: 'spring', delay: delay || 0 }}
      style={{ display: 'grid', placeItems: 'center', flex: 1, width: '100%', height: '100%', overflow: 'auto', cursor: 'grab' }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onDragStart={(e) => e.preventDefault()}
    >
      {children}
    </motion.div>
  );
};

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

  const [filename, setFilename] = useState(slug(session.templateName || template.name));
  const [format, setFormat] = useState('png');
  const [ppi, setPpi] = useState(output.dpi);
  const [colorMode, setColorMode] = useState('rgb');
  const [includeBleed, setIncludeBleed] = useState(output.enableBleed);
  const [previewBleed, setPreviewBleed] = useState(output.bleed);
  const [previewBleedColor, setPreviewBleedColor] = useState(output.bleedColor);
  const [showExitDialog, setShowExitDialog] = useState(false);
  const [showNewSessionDialog, setShowNewSessionDialog] = useState(false);
  const booth = useStore((store) => store.booth);
  const boothCaptures = (booth && booth.id === session.id) ? booth.captures : null;
  const canGenerateGif = boothCaptures && Array.isArray(boothCaptures[0]) && boothCaptures[0].length > 1;
  const [selectedFrameIndex, setSelectedFrameIndex] = useState(0);
  const [currentStaticImage, setCurrentStaticImage] = useState(session.image);
  const [gifDataUrl, setGifDataUrl] = useState(null);
  const [isGeneratingGif, setIsGeneratingGif] = useState(false);

  useEffect(() => {
    const node = paneRef.current;
    if (!node) return;
    const resize = () => {
      const availableWidth = Math.max(160, node.clientWidth - 72);
      const availableHeight = Math.max(160, node.clientHeight - 72);
      const nextFitZoom = Math.min(availableWidth / output.width, availableHeight / output.height, 1);
      setFitZoom(nextFitZoom);
      setPreviewZoom(nextFitZoom);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    return () => observer.disconnect();
  }, [output.width, output.height, setPreviewZoom]);

  // Update static image when selectedFrameIndex changes
  useEffect(() => {
    if (!canGenerateGif || !boothCaptures) return;
    let isCancelled = false;

    async function updateStaticImage() {
      const canvas = document.createElement('canvas');
      canvas.width = template.width;
      canvas.height = template.height;
      await drawTemplateToCanvas(template, canvas, boothCaptures, -1, selectedFrameIndex);

      if (!isCancelled) {
        canvas.toBlob((blob) => {
          if (!isCancelled) {
            const newImage = URL.createObjectURL(blob);
            setCurrentStaticImage(newImage);
          }
        }, 'image/png');
      }
    }
    updateStaticImage();

    return () => { isCancelled = true; };
  }, [selectedFrameIndex, canGenerateGif, boothCaptures, template]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !currentStaticImage) return;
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
    image.src = currentStaticImage;
  }, [currentStaticImage, includeBleed, previewBleed, previewBleedColor, output.dpi, format, ppi]);

  useEffect(() => {
    if (canGenerateGif && !gifDataUrl && !isGeneratingGif) {
      generateGif();
    }
  }, [canGenerateGif, gifDataUrl, isGeneratingGif]);

  async function generateGif() {
    setIsGeneratingGif(true);

    // The number of frames is the length of the first slot's captures array
    const numFrames = boothCaptures[0].length;
    const gifWidth = exportWidth; // Use export dimensions, but GIF shouldn't have CMYK
    const gifHeight = exportHeight;

    const gif = new GIF({
      workers: 2,
      quality: 10,
      width: gifWidth,
      height: gifHeight,
      workerScript: gifWorkerUrl
    });

    for (let frameIndex = 0; frameIndex < numFrames; frameIndex++) {
      const offscreen = document.createElement('canvas');
      offscreen.width = gifWidth;
      offscreen.height = gifHeight;

      // 1. Draw template into offscreen using frameIndex
      await drawTemplateToCanvas(template, offscreen, boothCaptures, -1, frameIndex);

      // 2. Add to GIF
      gif.addFrame(offscreen, { delay: 500, copy: true });
    }

    gif.on('finished', function (blob) {
      const url = URL.createObjectURL(blob);
      setGifDataUrl(url);
      setIsGeneratingGif(false);
    });

    gif.render();
  }

  useEffect(() => {
    const pane = paneRef.current;
    if (!pane) return;

    const handleWheel = (e) => {
      if (e.ctrlKey) {
        e.preventDefault();
        const zoomSensitivity = 0.005;
        const zoomChange = e.deltaY * -zoomSensitivity;
        setPreviewZoom((prev) => Math.min(Math.max(0.18, prev + zoomChange), 1.6));
      }
    };

    pane.addEventListener('wheel', handleWheel, { passive: false });
    return () => pane.removeEventListener('wheel', handleWheel);
  }, [setPreviewZoom]);

  const scale = ppi / output.dpi;
  const imageWidth = Math.round(output.width * scale);
  const imageHeight = Math.round(output.height * scale);
  const bleedPixels = includeBleed ? Math.round(previewBleed / 25.4 * ppi) : 0;
  const exportWidth = imageWidth + 2 * bleedPixels;
  const exportHeight = imageHeight + 2 * bleedPixels;

  async function downloadFinal() {
    if (!currentStaticImage) return;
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

    if (canGenerateGif && gifDataUrl) {
      const link = document.createElement('a');
      link.href = gifDataUrl;
      link.download = `${filename || 'photobooth'}.gif`;
      link.click();
      // Notice: Do NOT return here, so that we also download the static image!
    }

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
            pixels[i] = Math.round(255 * (1 - c) * (1 - k));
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
    img.src = currentStaticImage;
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
          pixels[i] = Math.round(255 * (1 - c) * (1 - k));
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

    if (isElectron()) {
      const ps = useStore.getState().printerSettings;
      const showToast = useStore.getState().showToast;
      showToast('Sending to printer...', 'info');

      // Double strip prints 2 per sheet. Calculate physical sheets to print.
      const rawCopies = ps.enabled ? (ps.copies || 1) : 1;
      const targetCopies = isStrip ? Math.ceil(rawCopies / 2) : rawCopies;

      window.electronAPI.print.printImage({
        imagePath: finalCanvas.toDataURL('image/png'),
        silent: ps.enabled && !!ps.deviceName,
        deviceName: ps.enabled ? ps.deviceName : '',
        copies: targetCopies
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
    win.document.write(`
      <html>
        <head>
          <title>Print Photobooth Strip</title>
          <style>
            @page { margin: 0; }
            body, html { margin: 0; padding: 0; width: 100%; height: 100%; }
            img { width: 100%; height: 100%; display: block; object-fit: fill; }
          </style>
        </head>
        <body><img src="${finalCanvas.toDataURL('image/png')}" /></body>
      </html>
    `);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  }

  const actions = (
    <>
      <Button variant="warning" onClick={() => setShowNewSessionDialog(true)}>New Session</Button>
    </>
  );

  return (
    <AppShell title="Preview" actions={actions}>
      <main className="preview-layout" style={{ display: 'flex', flexDirection: 'column', height: '100%', boxSizing: 'border-box' }}>
        <div style={{ display: 'grid', gridTemplateColumns: canGenerateGif ? '1fr 1fr 340px' : 'minmax(620px, 1fr) 340px', gap: '24px', flex: 1, overflow: 'hidden' }}>

          {canGenerateGif && (
            <motion.section
              className="final-pane gif-pane"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <DraggableContainer>
                {gifDataUrl ? (
                  <img
                    src={gifDataUrl}
                    alt="GIF Preview"
                    className="preview-canvas"
                    style={{
                      width: exportWidth * previewZoom,
                      height: exportHeight * previewZoom,
                      margin: 'auto',
                      flexShrink: 0,
                      boxShadow: '0 4px 20px rgba(0,0,0,0.1)'
                    }}
                  />
                ) : (
                  <div style={{ width: exportWidth * previewZoom, height: exportHeight * previewZoom, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#e5e7eb', borderRadius: 8 }}>
                    <span style={{ fontSize: 20, color: '#4b5563' }}>Generating GIF...</span>
                  </div>
                )}
              </DraggableContainer>
            </motion.section>
          )}

          <motion.section
            ref={paneRef}
            className="final-pane"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            <DraggableContainer delay={0.1}>
              {currentStaticImage ? (
                <canvas
                  ref={canvasRef}
                  className="preview-canvas"
                  width={exportWidth}
                  height={exportHeight}
                  style={{
                    width: exportWidth * previewZoom,
                    height: exportHeight * previewZoom,
                    margin: 'auto',
                    flexShrink: 0,
                    boxShadow: '0 4px 20px rgba(0,0,0,0.1)'
                  }}
                />
              ) : (
                <TemplateCanvas className="preview-canvas" template={template} style={{ width: output.width * previewZoom, height: output.height * previewZoom, margin: 'auto', flexShrink: 0 }} />
              )}
            </DraggableContainer>

            <div className="zoom-hud">
              {canGenerateGif && (
                <>
                  <span style={{ fontWeight: 600, color: '#4b5563', marginRight: '4px', fontSize: '13px' }}></span>
                  {[0, 1, 2].map(idx => (
                    <Button
                      key={idx}
                      variant={selectedFrameIndex === idx ? 'primary' : 'secondary'}
                      onClick={() => setSelectedFrameIndex(idx)}
                      size="sm"
                      style={{ borderRadius: '20px' }}
                    >
                      Frame {idx + 1}
                    </Button>
                  ))}
                  <div style={{ width: '1px', height: '24px', background: '#e5e7eb', margin: '0 8px' }} />
                </>
              )}
              <Button variant="icon" title="Zoom out" onClick={() => setPreviewZoom(Math.max(0.18, previewZoom / 1.15))}>-</Button>
              <Button title="Fit to screen" onClick={() => setPreviewZoom(fitZoom)}>Fit</Button>
              <Button title="100%" onClick={() => setPreviewZoom(1)}>100%</Button>
              <Button variant="icon" title="Zoom in" onClick={() => setPreviewZoom(Math.min(1.6, previewZoom * 1.15))}>+</Button>
              <span className="zoom-value">{Math.round(previewZoom * 100)}%</span>
            </div>
          </motion.section>
          <aside className="export-pane">
            <h2 className="panel-title">Export Settings</h2>
            <label>File name<input value={filename} onChange={e => setFilename(e.target.value)} /></label>

            <label style={{ marginTop: '8px' }}>Format
              <select value={format} onChange={e => setFormat(e.target.value)}>
                <option value="png">PNG</option>
                <option value="jpeg">JPEG</option>
              </select>
            </label>
            <label>PPI
              <select value={ppi} onChange={e => setPpi(Number(e.target.value))}>
                <option value="150">150</option>
                <option value="300">300</option>
                <option value="600">600</option>
              </select>
            </label>
            <label>Color Mode
              <select value={colorMode} onChange={e => setColorMode(e.target.value)}>
                <option value="rgb">RGB (Digital)</option>
                <option value="cmyk">CMYK (Print)</option>
              </select>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', marginTop: '8px', marginBottom: '8px' }}>
              <input type="checkbox" style={{ width: 'auto', margin: 0 }} checked={includeBleed} onChange={e => setIncludeBleed(e.target.checked)} />
              <span style={{ fontWeight: 'normal' }}>Include Bleed</span>
            </label>

            {includeBleed && (
              <div className="form-grid" style={{ marginBottom: '16px' }}>
                <label>Bleed amount (mm)
                  <input type="number" min="0" step="1" value={previewBleed || 2} onChange={(event) => setPreviewBleed(Number(event.target.value))} />
                </label>
                <label>Bleed Color
                  <input type="color" value={previewBleedColor || '#ffffff'} onChange={(event) => setPreviewBleedColor(event.target.value)} />
                </label>
              </div>
            )}

            <div className="info-grid" style={{ marginTop: '16px' }}>
              <div className="info-row"><span>Pixels</span><strong>{exportWidth} x {exportHeight}</strong></div>
              <div className="info-row"><span>Print size</span><strong>{formatMm(output.mmWidth + (includeBleed ? previewBleed * 2 : 0))} mm x {formatMm(output.mmHeight + (includeBleed ? previewBleed * 2 : 0))} mm</strong></div>
              <div className="info-row"><span>Resolution</span><strong>{ppi} DPI</strong></div>
              <div className="info-row"><span>Color</span><strong>{colorMode.toUpperCase()}</strong></div>
            </div>
          </aside>
        </div>

        {/* Bottom Bar */}
        <motion.section
          style={{ display: 'grid', gridTemplateColumns: 'minmax(620px, 1fr) 340px', gap: '24px', width: '100%', marginTop: '24px', flexShrink: 0 }}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
        >
          {/* Left Panel Controls */}
          <div className="booth-controls" style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start' }}>
            <Button variant="secondary" onClick={() => navigate(`/booth/${template.id}`, { state: { returnTo } })}>Back to Booth</Button>
            <Button variant="danger" style={{ marginLeft: '12px' }} onClick={() => setShowExitDialog(true)}>Exit</Button>
          </div>

          {/* Right Panel Controls */}
          <div className="button-row" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <Button variant="primary" style={{ width: '100%' }} onClick={downloadFinal}>Download</Button>
            <Button style={{ width: '100%' }} onClick={printFinal}>Print</Button>
          </div>
        </motion.section>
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

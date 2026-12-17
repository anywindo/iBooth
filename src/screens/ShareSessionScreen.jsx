import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Download, Clock, Film, Image as ImageIcon, Images, Loader2, AlertCircle, Clapperboard } from 'lucide-react';
import { getR2PublicUrl } from '../core/shareService.js';
import logoLight from '../assets/ibootlogo-cb.png';
import logoDark from '../assets/ibootlogo-cw.png';
import { useStore } from '../core/useStore.js';

function formatTimeRemaining(expiresAt) {
  if (!expiresAt) return 'Available for 24h';
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) return 'Expired';
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  if (hours > 0) return `Expires in ${hours}h ${mins}m`;
  return `Expires in ${mins}m`;
}

export default function ShareSessionScreen() {
  const { sessionId } = useParams();
  const theme = useStore((s) => s.theme);
  const [status, setStatus] = useState('loading'); // 'loading' | 'ready' | 'expired'
  const [manifest, setManifest] = useState(null);
  const [downloadingKey, setDownloadingKey] = useState(null);

  useEffect(() => {
    document.body.classList.add('mobile-page-allowed');
    return () => {
      document.body.classList.remove('mobile-page-allowed');
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadManifest() {
      setStatus('loading');
      try {
        const base = getR2PublicUrl();
        const safeId = String(sessionId || '').replace(/[^a-zA-Z0-9_-]/g, '');
        const res = await fetch(`${base}/sessions/${safeId}/manifest.json`, { cache: 'no-store' });
        if (!res.ok) {
          if (!cancelled) setStatus('expired');
          return;
        }
        const data = await res.json();
        if (data?.expiresAt && new Date(data.expiresAt).getTime() < Date.now()) {
          if (!cancelled) setStatus('expired');
          return;
        }
        if (!cancelled) {
          setManifest(data);
          setStatus('ready');
        }
      } catch {
        if (!cancelled) setStatus('expired');
      }
    }
    loadManifest();
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  async function downloadAsset(url, filename, key) {
    if (!url) return;
    setDownloadingKey(key);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error('Fetch failed');
      const blob = await res.blob();

      // Use native Web Share API on mobile touch devices when file sharing is supported (great for iOS Save to Photos)
      const isTouch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
      if (isTouch && typeof navigator !== 'undefined' && navigator.canShare && navigator.share) {
        const file = new File([blob], filename, { type: blob.type || 'application/octet-stream' });
        if (navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({ files: [file], title: manifest?.templateName || 'iBooth' });
            return;
          } catch (shareErr) {
            if (shareErr?.name === 'AbortError') return;
          }
        }
      }

      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
    } catch {
      window.open(url, '_blank', 'noopener,noreferrer');
    } finally {
      setDownloadingKey(null);
    }
  }

  const slugName = (manifest?.templateName || 'ibooth')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'ibooth';

  return (
    <div className="guest-share-page">
      <header className="guest-share-header">
        <img
          src={theme === 'dark' ? logoDark : logoLight}
          alt="iBooth"
          className="guest-share-logo"
        />
        {status === 'ready' && manifest && (
          <div className="guest-share-expiry">
            <Clock size={14} />
            <span>{formatTimeRemaining(manifest.expiresAt)}</span>
          </div>
        )}
      </header>

      <main className="guest-share-main">
        {status === 'loading' && (
          <div className="guest-share-state">
            <Loader2 size={32} className="spin" />
            <p>Loading your photos...</p>
          </div>
        )}

        {status === 'expired' && (
          <div className="guest-share-state">
            <AlertCircle size={36} />
            <h1>Session Expired or Not Found</h1>
            <p>Photos and Live Videos are automatically deleted 24 hours after capture.</p>
          </div>
        )}

        {status === 'ready' && manifest && (
          <>
            <div className="guest-share-intro">
              <h1>{manifest.templateName || 'Your iBooth Memories'}</h1>
              <p>Tap Save on any item below to download to your device.</p>
            </div>

            <div className="guest-share-grid">
              {manifest.files?.liveVideo && (
                <section className="guest-share-card">
                  <div className="guest-share-card-head">
                    <span className="guest-share-card-title">
                      <Film size={18} />
                      <span>Live Photostrip</span>
                    </span>
                    <button
                      type="button"
                      className="primary guest-save-btn"
                      disabled={downloadingKey === 'live'}
                      onClick={() => downloadAsset(
                        manifest.files.liveVideo,
                        `${slugName}-live-strip.${manifest.files.liveVideo.endsWith('.webm') ? 'webm' : 'mp4'}`,
                        'live'
                      )}
                    >
                      {downloadingKey === 'live' ? <Loader2 size={16} className="spin" /> : <Download size={16} />}
                      <span>Save Strip Video</span>
                    </button>
                  </div>
                  <div className="guest-share-media-box">
                    <video
                      src={manifest.files.liveVideo}
                      autoPlay
                      loop
                      muted
                      playsInline
                      webkit-playsinline="true"
                      preload="metadata"
                      controls
                      controlsList="nodownload noplaybackrate"
                      disablePictureInPicture
                      className="guest-share-media"
                    />
                  </div>
                </section>
              )}

              {manifest.files?.liveReel && (
                <section className="guest-share-card">
                  <div className="guest-share-card-head">
                    <span className="guest-share-card-title">
                      <Clapperboard size={18} />
                      <span>Live Photo Video</span>
                    </span>
                    <button
                      type="button"
                      className="primary guest-save-btn"
                      disabled={downloadingKey === 'reel'}
                      onClick={() => downloadAsset(
                        manifest.files.liveReel,
                        `${slugName}-live-photo.${manifest.files.liveReel.endsWith('.webm') ? 'webm' : 'mp4'}`,
                        'reel'
                      )}
                    >
                      {downloadingKey === 'reel' ? <Loader2 size={16} className="spin" /> : <Download size={16} />}
                      <span>Save Video</span>
                    </button>
                  </div>
                  <div className="guest-share-media-box">
                    <video
                      src={manifest.files.liveReel}
                      autoPlay
                      loop
                      muted
                      playsInline
                      webkit-playsinline="true"
                      preload="metadata"
                      controls
                      controlsList="nodownload noplaybackrate"
                      disablePictureInPicture
                      className="guest-share-media"
                    />
                  </div>
                </section>
              )}

              {manifest.files?.strip && (
                <section className="guest-share-card">
                  <div className="guest-share-card-head">
                    <span className="guest-share-card-title">
                      <ImageIcon size={18} />
                      <span>Photo Strip</span>
                    </span>
                    <button
                      type="button"
                      className="primary guest-save-btn"
                      disabled={downloadingKey === 'strip'}
                      onClick={() => downloadAsset(manifest.files.strip, `${slugName}-strip.png`, 'strip')}
                    >
                      {downloadingKey === 'strip' ? <Loader2 size={16} className="spin" /> : <Download size={16} />}
                      <span>Save Photo</span>
                    </button>
                  </div>
                  <div className="guest-share-media-box">
                    <img
                      src={manifest.files.strip}
                      alt="Photo Strip"
                      className="guest-share-media"
                    />
                  </div>
                </section>
              )}

              {manifest.files?.loopGif && (
                <section className="guest-share-card">
                  <div className="guest-share-card-head">
                    <span className="guest-share-card-title">
                      <Images size={18} />
                      <span>Photo Loop GIF</span>
                    </span>
                    <button
                      type="button"
                      className="primary guest-save-btn"
                      disabled={downloadingKey === 'gif'}
                      onClick={() => downloadAsset(manifest.files.loopGif, `${slugName}-loop.gif`, 'gif')}
                    >
                      {downloadingKey === 'gif' ? <Loader2 size={16} className="spin" /> : <Download size={16} />}
                      <span>Save GIF</span>
                    </button>
                  </div>
                  <div className="guest-share-media-box">
                    <img
                      src={manifest.files.loopGif}
                      alt="Photo Loop GIF"
                      className="guest-share-media"
                    />
                  </div>
                </section>
              )}

              {Array.isArray(manifest.files?.photos) && manifest.files.photos.length > 0 && (
                <section className="guest-share-card">
                  <div className="guest-share-card-head">
                    <span className="guest-share-card-title">
                      <ImageIcon size={18} />
                      <span>Individual Photos ({manifest.files.photos.length})</span>
                    </span>
                  </div>
                  <div className="guest-singles-grid">
                    {manifest.files.photos.map((photoUrl, idx) => (
                      <div key={photoUrl} className="guest-single-item">
                        <img
                          src={photoUrl}
                          alt={`Photo ${idx + 1}`}
                          className="guest-single-img"
                        />
                        <button
                          type="button"
                          className="primary guest-save-btn guest-single-save-btn"
                          disabled={downloadingKey === `photo-${idx}`}
                          onClick={() => downloadAsset(photoUrl, `${slugName}-photo-${idx + 1}.jpg`, `photo-${idx}`)}
                        >
                          {downloadingKey === `photo-${idx}` ? <Loader2 size={15} className="spin" /> : <Download size={15} />}
                          <span>Save #{idx + 1}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

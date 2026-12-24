import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { ExternalLink, RefreshCw, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../utils/supabase.js';
import iboothIcon from '../assets/favicon.png';

export function CreditsSandbox({ templates = [], showSidebar = false }) {
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const containerRef = useRef(null);
  const linesCanvasRef = useRef(null);
  const bubblesRef = useRef([]);
  const mouseRef = useRef({ x: -1000, y: -1000, active: false });
  const dragRef = useRef({
    id: null,
    startX: 0,
    startY: 0,
    offsetX: 0,
    offsetY: 0,
    moved: false,
    lastX: 0,
    lastY: 0,
    lastTime: 0,
  });
  const suppressClickRef = useRef(false);
  const [bubbles, setBubbles] = useState([]);
  const [contributors, setContributors] = useState([]);
  const [selectedBubble, setSelectedBubble] = useState(null);
  const [dimensions, setDimensions] = useState({ width: 400, height: 400 });
  const [loading, setLoading] = useState(true);

  // 1. Fetch contributors from GitHub, with a one-day Supabase cache.
  useEffect(() => {
    let cancelled = false;

    async function fetchContributors() {
      setLoading(true);
      const oneDayMs = 24 * 60 * 60 * 1000;
      let cachedRow = null;

      try {
        const { data } = await supabase
          .from('github_cache')
          .select('data, updated_at')
          .eq('key', 'contributors')
          .maybeSingle();

        if (data) {
          cachedRow = data;
          const now = new Date();
          const lastUpdated = new Date(data.updated_at);

          if (now - lastUpdated < oneDayMs && Array.isArray(data.data)) {
            if (!cancelled) {
              setContributors(data.data);
              setLoading(false);
            }
            return;
          }
        }
      } catch (err) {
        console.warn('Error reading from github_cache database table:', err);
      }

      try {
        const res = await fetch('https://api.github.com/repos/anywindo/iBooth/contributors?per_page=100');
        if (!res.ok) throw new Error(`GitHub returned status ${res.status}`);

        const freshData = await res.json();
        if (freshData && Array.isArray(freshData)) {
          if (!cancelled) {
            setContributors(freshData);
            setLoading(false);
          }

          try {
            await supabase
              .from('github_cache')
              .upsert({
                key: 'contributors',
                data: freshData,
                updated_at: new Date().toISOString(),
              });
          } catch (dbErr) {
            console.error('Failed to write to github_cache table:', dbErr);
          }
          return;
        }
      } catch (githubErr) {
        console.warn('Failed to fetch from GitHub API (rate-limited), falling back to cache:', githubErr);
      }

      if (!cancelled) {
        if (cachedRow && Array.isArray(cachedRow.data)) {
          setContributors(cachedRow.data);
        } else {
          setContributors([
            { id: 1, login: 'anywindo', contributions: 10, avatar_url: 'https://github.com/anywindo.png', html_url: 'https://github.com/anywindo' },
          ]);
        }
        setLoading(false);
      }
    }

    fetchContributors();
    return () => {
      cancelled = true;
    };
  }, []);

  // 2. Top 50 template creators.
  const uniqueCreators = useMemo(() => {
    if (!Array.isArray(templates)) return [];
    const map = new Map();
    templates.forEach((tpl) => {
      const ownerId = tpl.owner_id || tpl.ownerId;
      const name = tpl.creator_name || tpl.creatorName || 'Anonymous';
      if (ownerId && name !== 'Unknown User') {
        map.set(ownerId, {
          id: ownerId,
          name,
          count: (map.get(ownerId)?.count || 0) + 1,
        });
      }
    });
    return Array.from(map.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 50);
  }, [templates]);

  // 3. Monitor container size.
  useEffect(() => {
    if (!containerRef.current) return undefined;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        setDimensions({ width: width || 400, height: height || 400 });
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  // 4. One shared pool: contributors and template creators together.
  const combinedItems = useMemo(() => {
    const list = [];

    contributors.forEach((c) => {
      list.push({
        id: `contributor-${c.id || c.login}`,
        name: c.login,
        type: 'contributor',
        avatarUrl: c.avatar_url,
        htmlUrl: c.html_url || `https://github.com/${c.login}`,
        count: c.contributions || 1,
        initials: c.login.substring(0, 2).toUpperCase(),
      });
    });

    uniqueCreators.forEach((c) => {
      list.push({
        id: `creator-${c.id}`,
        name: c.name,
        type: 'creator',
        avatarUrl: null,
        htmlUrl: null,
        count: c.count || 1,
        initials:
          c.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'CR',
      });
    });

    list.push({
      id: 'hub-ibooth',
      name: 'iBooth',
      type: 'hub',
      avatarUrl: iboothIcon,
      htmlUrl: 'https://github.com/anywindo/iBooth',
      count: 0,
      initials: 'iB',
    });

    return list;
  }, [contributors, uniqueCreators]);

  // 5. Initialize bubbles.
  useEffect(() => {
    if (combinedItems.length === 0) return;

    const currentMap = new Map(bubblesRef.current.map((b) => [b.id, b]));
    const maxCount = Math.max(...combinedItems.map((item) => item.count), 1);

    const initialized = combinedItems.map((item) => {
      const existing = currentMap.get(item.id);
      const isHub = item.type === 'hub';
      const weight = Math.sqrt(item.count) / Math.sqrt(maxCount);
      const baseRadius = isHub ? 42 : 26 + weight * 26; // Radius ranges from 26px to 52px; hub is 42px.

      if (existing) {
        return {
          ...existing,
          ...item,
          baseRadius,
          color: existing.color || `hsla(${Math.floor(Math.random() * 360)}, 85%, 40%, 0.85)`,
        };
      }

      if (isHub) {
        return {
          ...item,
          x: dimensions.width * 0.5,
          y: dimensions.height * 0.5,
          vx: 0,
          vy: 0,
          baseRadius,
          targetRadius: baseRadius,
          displayRadius: baseRadius,
          isClicked: false,
          color: 'var(--bg)',
        };
      }

      const isPortrait = dimensions.height > dimensions.width * 1.15;
      const isContributor = item.type === 'contributor';
      const anchorX = isPortrait ? dimensions.width * 0.5 : dimensions.width * (isContributor ? 0.3 : 0.7);
      const anchorY = isPortrait ? dimensions.height * (isContributor ? 0.3 : 0.7) : dimensions.height * 0.5;
      const spreadX = isPortrait ? dimensions.width * 0.3 : dimensions.width * 0.16;
      const spreadY = isPortrait ? dimensions.height * 0.14 : dimensions.height * 0.25;

      const minX = Math.max(baseRadius + 20, anchorX - spreadX);
      const maxX = Math.min(Math.max(dimensions.width - baseRadius - 20, minX), anchorX + spreadX);
      const minY = Math.max(baseRadius + 20, anchorY - spreadY);
      const maxY = Math.min(Math.max(dimensions.height - baseRadius - 20, minY), anchorY + spreadY);

      const hue = Math.floor(Math.random() * 360);

      return {
        ...item,
        x: Math.random() * Math.max(0, maxX - minX) + minX,
        y: Math.random() * Math.max(0, maxY - minY) + minY,
        vx: 0,
        vy: 0,
        baseRadius,
        targetRadius: baseRadius,
        displayRadius: baseRadius,
        isClicked: false,
        color: `hsla(${hue}, 85%, 40%, 0.85)`,
      };
    });

    bubblesRef.current = initialized;
    setBubbles(initialized);
  }, [combinedItems, dimensions.width, dimensions.height]);

  // 6. Viscous fluid physics simulation.
  useEffect(() => {
    let animationFrameId;

    const tick = () => {
      const bubbles = bubblesRef.current;
      const { width, height } = dimensions;
      const mouse = mouseRef.current;
      const time = Date.now() * 0.0012;

      // Compute live midpoint between the dev cluster and creator cluster for the iBooth hub.
      let devSumX = 0;
      let devSumY = 0;
      let devCount = 0;
      let creatorSumX = 0;
      let creatorSumY = 0;
      let creatorCount = 0;

      for (let i = 0; i < bubbles.length; i += 1) {
        const item = bubbles[i];
        if (item.type === 'contributor') {
          devSumX += item.x;
          devSumY += item.y;
          devCount += 1;
        } else if (item.type === 'creator') {
          creatorSumX += item.x;
          creatorSumY += item.y;
          creatorCount += 1;
        }
      }

      const hubTargetX =
        devCount > 0 && creatorCount > 0
          ? (devSumX / devCount + creatorSumX / creatorCount) * 0.5
          : width * 0.5;
      const hubTargetY =
        devCount > 0 && creatorCount > 0
          ? (devSumY / devCount + creatorSumY / creatorCount) * 0.5
          : height * 0.5;

      const nodes = bubbles.map((b) => document.getElementById(`bubble-${b.id}`));
      for (let i = 0; i < bubbles.length; i += 1) {
        const b = bubbles[i];

        const isDragged = dragRef.current.id === b.id;
        const isPortrait = height > width * 1.15;
        const isHub = b.type === 'hub';
        const isContributor = b.type === 'contributor';
        const targetX = isHub
          ? hubTargetX
          : isPortrait
            ? width * 0.5
            : width * (isContributor ? 0.27 : 0.73);
        const targetY = isHub
          ? hubTargetY
          : isPortrait
            ? height * (isContributor ? 0.27 : 0.73)
            : height * 0.5;
        const pull = isHub ? 0.008 : 0.0005;

        if (!reduceMotion && !isDragged) {
          b.x += b.vx;
          b.y += b.vy;

          // Heavy viscosity: dampens velocity quickly (water/glycerin feel, no bounce).
          b.vx *= 0.8;
          b.vy *= 0.8;

          // Overdamped spring centering toward group cluster (devs vs creators) or center hub.
          b.vx += (targetX - b.x) * pull;
          b.vy += (targetY - b.y) * pull;

          // Ambient orbital sine drift.
          if (!isHub) {
            b.vx += Math.sin(time + i * 2) * 0.008;
            b.vy += Math.cos(time + i * 2) * 0.008;
          }
        }

        // Hover magnification check.
        let isHoveredByMouse = false;
        if (mouse.active && !reduceMotion && !isDragged) {
          const dx = b.x - mouse.x;
          const dy = b.y - mouse.y;
          const distToMouse = Math.sqrt(dx * dx + dy * dy);

          if (distToMouse < b.baseRadius + 60 && distToMouse > 0) {
            isHoveredByMouse = true;
          }
        }

        let targetRadius = b.baseRadius;
        if (b.isClicked) {
          targetRadius = b.baseRadius * 1.6;
        } else if (isHoveredByMouse || isDragged) {
          targetRadius = b.baseRadius * 1.35;
        }
        b.targetRadius = targetRadius;

        b.displayRadius += (b.targetRadius - b.displayRadius) * 0.12;

        // Strict boundary clamp.
        if (b.x - b.displayRadius < 10) {
          b.x = b.displayRadius + 10;
          b.vx = 0;
        } else if (b.x + b.displayRadius > width - 10) {
          b.x = width - b.displayRadius - 10;
          b.vx = 0;
        }

        if (b.y - b.displayRadius < 10) {
          b.y = b.displayRadius + 10;
          b.vy = 0;
        } else if (b.y + b.displayRadius > height - 10) {
          b.y = height - b.displayRadius - 10;
          b.vy = 0;
        }

        // Collision: bubble to bubble (sliding inelastic resolution).
        if (!reduceMotion && !isDragged) {
          for (let j = i + 1; j < bubbles.length; j += 1) {
            const other = bubbles[j];
            const dx = other.x - b.x;
            const dy = other.y - b.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            const minDist = b.displayRadius + other.displayRadius + 4;

            if (dist < minDist && dist > 0) {
              const overlap = minDist - dist;
              const pushX = (dx / dist) * overlap * 0.15;
              const pushY = (dy / dist) * overlap * 0.15;

              b.x -= pushX;
              b.y -= pushY;
              other.x += pushX;
              other.y += pushY;

              const nx = dx / dist;
              const ny = dy / dist;
              const rvx = other.vx - b.vx;
              const rvy = other.vy - b.vy;
              const velAlongNormal = rvx * nx + rvy * ny;

              if (velAlongNormal < 0) {
                const impulse = velAlongNormal * 0.5;
                b.vx += impulse * nx;
                b.vy += impulse * ny;
                other.vx -= impulse * nx;
                other.vy -= impulse * ny;
              }

              b.vx *= 0.5;
              b.vy *= 0.5;
              other.vx *= 0.5;
              other.vy *= 0.5;
            }
          }
        }

        const node = nodes[i];
        if (node) {
          const size = b.displayRadius * 2;
          node.style.transform = `translate3d(${b.x - b.displayRadius}px, ${b.y - b.displayRadius}px, 0)`;
          node.style.width = `${size}px`;
          node.style.height = `${size}px`;
        }
      }

      // Draw interactive connected lines behind bubbles.
      const canvas = linesCanvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.max(1, Math.floor(width * dpr));
        const targetH = Math.max(1, Math.floor(height * dpr));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, width, height);

          const isDark =
            document.documentElement.dataset.theme === 'dark' ||
            (!document.documentElement.dataset.theme &&
              typeof window.matchMedia === 'function' &&
              window.matchMedia('(prefers-color-scheme: dark)').matches);

          const baseLineRgb = isDark ? '180, 180, 215' : '90, 90, 120';
          const devAccentRgb = isDark ? '157, 107, 255' : '96, 0, 255';
          const creatorAccentRgb = isDark ? '56, 189, 248' : '14, 165, 233';
          const maxDist = Math.min(220, Math.max(140, Math.min(width, height) * 0.42));

          for (let i = 0; i < bubbles.length; i += 1) {
            const a = bubbles[i];
            const aActive =
              a.isClicked ||
              dragRef.current.id === a.id ||
              (mouse.active &&
                Math.hypot(a.x - mouse.x, a.y - mouse.y) < a.baseRadius + 60);

            for (let j = i + 1; j < bubbles.length; j += 1) {
              const b = bubbles[j];
              const isHubLink = a.type === 'hub' || b.type === 'hub';
              // Only connect same-group bubbles, or connect any bubble to the central iBooth hub.
              if (!isHubLink && a.type !== b.type) continue;

              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const dist = Math.hypot(dx, dy);
              const bActive =
                b.isClicked ||
                dragRef.current.id === b.id ||
                (mouse.active &&
                  Math.hypot(b.x - mouse.x, b.y - mouse.y) < b.baseRadius + 60);
              const active = aActive || bActive;
              const threshold = isHubLink ? Infinity : active ? maxDist * 1.35 : maxDist;

              if (dist >= threshold || dist <= 0) continue;

              const otherType = a.type === 'hub' ? b.type : a.type;
              const rgb = otherType === 'contributor' ? devAccentRgb : creatorAccentRgb;

              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              if (isHubLink) {
                ctx.strokeStyle = `rgba(${rgb}, ${active ? 0.5 : 0.22})`;
                ctx.lineWidth = active ? 1.8 : 1.2;
              } else {
                const t = 1 - dist / threshold;
                if (active) {
                  ctx.strokeStyle = `rgba(${rgb}, ${(0.18 + t * 0.48).toFixed(3)})`;
                  ctx.lineWidth = 1.1 + t * 1.1;
                } else {
                  ctx.strokeStyle = `rgba(${baseLineRgb}, ${(0.06 + t * 0.2).toFixed(3)})`;
                  ctx.lineWidth = 1;
                }
              }
              ctx.stroke();
            }
          }
        }
      }

      animationFrameId = requestAnimationFrame(tick);
    };

    animationFrameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animationFrameId);
  }, [dimensions, reduceMotion]);

  const handleMouseMove = (event) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    mouseRef.current = { x, y, active: true };

    const drag = dragRef.current;
    if (!drag.id) return;

    const bubble = bubblesRef.current.find((b) => b.id === drag.id);
    if (!bubble) return;

    const dist = Math.hypot(x - drag.startX, y - drag.startY);
    if (dist > 5) drag.moved = true;

    const now = performance.now();
    const dt = Math.max(now - drag.lastTime, 8);
    bubble.vx = Math.max(-18, Math.min(18, ((x - drag.lastX) / dt) * 16));
    bubble.vy = Math.max(-18, Math.min(18, ((y - drag.lastY) / dt) * 16));
    bubble.x = x + drag.offsetX;
    bubble.y = y + drag.offsetY;

    drag.lastX = x;
    drag.lastY = y;
    drag.lastTime = now;
  };

  const handleMouseLeave = () => {
    mouseRef.current = { x: -1000, y: -1000, active: false };
  };

  const handleBubblePointerDown = (event, item) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (!containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const bubble = bubblesRef.current.find((b) => b.id === item.id);
    if (!bubble) return;

    event.currentTarget.setPointerCapture?.(event.pointerId);
    suppressClickRef.current = false;
    dragRef.current = {
      id: item.id,
      startX: x,
      startY: y,
      offsetX: bubble.x - x,
      offsetY: bubble.y - y,
      moved: false,
      lastX: x,
      lastY: y,
      lastTime: performance.now(),
    };
  };

  const handlePointerUp = () => {
    if (!dragRef.current.id) return;
    if (dragRef.current.moved) {
      suppressClickRef.current = true;
    }
    dragRef.current.id = null;
  };

  const handleBubbleClick = (clickedItem) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }

    const bubbles = bubblesRef.current;
    const bubble = bubbles.find((b) => b.id === clickedItem.id);

    if (!bubble) return;

    if (bubble.isClicked) {
      bubble.isClicked = false;
      setSelectedBubble(null);
    } else {
      bubbles.forEach((b) => {
        b.isClicked = false;
      });

      bubble.isClicked = true;
      setSelectedBubble({ ...bubble });
    }
  };

  const closeDetails = useCallback(() => {
    bubblesRef.current.forEach((b) => {
      b.isClicked = false;
    });
    setSelectedBubble(null);
  }, []);

  useEffect(() => {
    if (!selectedBubble) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') closeDetails();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedBubble, closeDetails]);

  function countLabel(item) {
    if (item.type === 'hub') {
      return `${contributorBubbles.length} dev · ${creatorBubbles.length} creator`;
    }
    if (item.type === 'contributor') {
      return item.count === 1
        ? t('info.commitOne', { count: item.count })
        : t('info.commitMany', { count: item.count });
    }
    return item.count === 1
      ? t('info.templateOne', { count: item.count })
      : t('info.templateMany', { count: item.count });
  }

  const contributorBubbles = useMemo(
    () => bubbles.filter((b) => b.type === 'contributor'),
    [bubbles]
  );

  const creatorBubbles = useMemo(
    () => bubbles.filter((b) => b.type === 'creator'),
    [bubbles]
  );

  return (
    <div className={`credits-layout${showSidebar ? ' has-sidebar' : ''}`}>
      {showSidebar && (
        <aside className="credits-sidebar" aria-label={t('info.contributorsTitle')}>
          {loading ? (
            <div className="credits-sidebar-empty">{t('info.contributorsLoading')}</div>
          ) : (
            <>
              <section className="credits-sidebar-section" aria-labelledby="credits-sidebar-gh-title">
                <div className="credits-sidebar-head">
                  <h3 id="credits-sidebar-gh-title">{t('info.githubContributorsTitle')}</h3>
                  <span className="credits-sidebar-count">{contributorBubbles.length}</span>
                </div>
                <div className="credits-sidebar-list">
                  {contributorBubbles.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleBubbleClick(item)}
                      aria-pressed={selectedBubble?.id === item.id}
                      className={`credits-sidebar-item${selectedBubble?.id === item.id ? ' is-selected' : ''}`}
                    >
                      <span className="credits-sidebar-avatar">
                        {item.avatarUrl ? (
                          <img src={item.avatarUrl} alt="" draggable="false" />
                        ) : (
                          item.initials
                        )}
                      </span>
                      <span className="credits-sidebar-copy">
                        <span className="credits-sidebar-name">{item.name}</span>
                        <span className="credits-sidebar-meta">{countLabel(item)}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </section>

              <section className="credits-sidebar-section" aria-labelledby="credits-sidebar-cr-title">
                <div className="credits-sidebar-head">
                  <h3 id="credits-sidebar-cr-title">{t('info.topCreatorsTitle')}</h3>
                  <span className="credits-sidebar-count">{creatorBubbles.length}</span>
                </div>
                {creatorBubbles.length === 0 ? (
                  <p className="credits-sidebar-empty">{t('info.noCreatorsYet')}</p>
                ) : (
                  <div className="credits-sidebar-list">
                    {creatorBubbles.map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleBubbleClick(item)}
                        aria-pressed={selectedBubble?.id === item.id}
                        className={`credits-sidebar-item${selectedBubble?.id === item.id ? ' is-selected' : ''}`}
                      >
                        <span className={`credits-sidebar-rank${idx < 3 ? ' is-top' : ''}`}>
                          #{idx + 1}
                        </span>
                        <span
                          className="credits-sidebar-avatar"
                          style={{ background: item.color }}
                        >
                          {item.initials}
                        </span>
                        <span className="credits-sidebar-copy">
                          <span className="credits-sidebar-name">{item.name}</span>
                          <span className="credits-sidebar-meta">{countLabel(item)}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </aside>
      )}

      <div
        ref={containerRef}
        className="credits-sandbox"
        onPointerMove={handleMouseMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handleMouseLeave}
      >
        <canvas ref={linesCanvasRef} className="credits-lines-canvas" aria-hidden="true" />
      {loading ? (
        <div className="credits-sandbox-loading" role="status">
          <RefreshCw size={24} className="animate-spin" aria-hidden="true" />
          <span>{t('info.contributorsLoading')}</span>
        </div>
      ) : (
        bubbles.map((b) => {
          const isHub = b.type === 'hub';
          const isContributor = b.type === 'contributor';
          const size = b.displayRadius * 2;

          return (
            <button
              key={b.id}
              id={`bubble-${b.id}`}
              type="button"
              onPointerDown={(e) => handleBubblePointerDown(e, b)}
              onClick={() => handleBubbleClick(b)}
              aria-pressed={b.isClicked}
              aria-label={isHub ? 'iBooth' : `${b.name}, ${countLabel(b)}`}
              className={`credits-bubble${isHub ? ' is-hub' : isContributor ? ' is-contributor' : ' is-creator'}${b.isClicked ? ' is-selected' : ''}`}
              style={{
                width: `${size}px`,
                height: `${size}px`,
                background: isHub ? 'var(--bg)' : isContributor ? 'var(--code-bg)' : b.color,
                zIndex: b.isClicked ? 10 : isHub ? 5 : 2,
              }}
            >
              {(isContributor || isHub) && b.avatarUrl ? (
                <img src={b.avatarUrl} alt="" draggable="false" />
              ) : (
                <span className="credits-bubble-text">{isContributor ? b.name : b.initials}</span>
              )}
            </button>
          );
        })
      )}

      <AnimatePresence>
        {selectedBubble && (
          <motion.aside
            key={selectedBubble.id}
            className="credits-inspector"
            aria-live="polite"
            initial={reduceMotion ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 20 }}
            transition={{ duration: 0.2 }}
          >
            <div className="credits-inspector-id">
              {selectedBubble.avatarUrl ? (
                <span className="credits-inspector-avatar">
                  <img src={selectedBubble.avatarUrl} alt="" draggable="false" />
                </span>
              ) : (
                <span
                  className="credits-inspector-avatar"
                  style={{ background: selectedBubble.color }}
                >
                  {selectedBubble.initials}
                </span>
              )}

              <div className="credits-inspector-text">
                <p className="credits-inspector-name">{selectedBubble.name}</p>
                <p className="credits-inspector-role">
                  {selectedBubble.type === 'hub'
                    ? 'iBooth'
                    : selectedBubble.type === 'contributor'
                      ? t('info.roleContributor')
                      : t('info.roleCreator')}
                  {' · '}
                  {countLabel(selectedBubble)}
                </p>
              </div>
            </div>

            <div className="credits-inspector-actions">
              {selectedBubble.htmlUrl && (
                <a
                  className="credits-link"
                  href={selectedBubble.htmlUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t('info.viewProfile')}
                  <ExternalLink size={14} aria-hidden="true" />
                </a>
              )}
              <button
                type="button"
                className="credits-close"
                onClick={closeDetails}
                aria-label={t('info.closeDetails')}
                title={t('info.closeDetails')}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
      </div>
    </div>
  );
}

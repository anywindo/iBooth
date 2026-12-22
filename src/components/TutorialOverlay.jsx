import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react';
import { TUTORIAL_STEPS } from '../data/tutorialSteps.js';
import { getTutorialStageForPath, useTutorialStore } from '../store/tutorialStore.js';
import { useStore } from '../core/useStore.js';

const VIEWPORT_MARGIN = 20;
const TOOLTIP_GAP = 18;
const DEFAULT_TOOLTIP_WIDTH = 460;
const DEFAULT_TOOLTIP_HEIGHT = 280;

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function getPlacementOrder(preferred) {
  switch (preferred) {
    case 'right':
      return ['right', 'left', 'bottom', 'top'];
    case 'left':
      return ['left', 'right', 'bottom', 'top'];
    case 'top':
      return ['top', 'bottom', 'right', 'left'];
    case 'bottom':
    default:
      return ['bottom', 'top', 'right', 'left'];
  }
}

function computeTooltipPosition(spotRect, preferredPlacement, tooltipWidth, tooltipHeight) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(tooltipWidth || DEFAULT_TOOLTIP_WIDTH, vw - VIEWPORT_MARGIN * 2);
  const height = tooltipHeight || DEFAULT_TOOLTIP_HEIGHT;

  if (!spotRect || preferredPlacement === 'center') {
    return {
      left: Math.round((vw - width) / 2),
      top: Math.round(clamp((vh - height) / 2, VIEWPORT_MARGIN, vh - height - VIEWPORT_MARGIN)),
    };
  }

  const order = getPlacementOrder(preferredPlacement);

  for (const side of order) {
    if (side === 'right' && spotRect.right + TOOLTIP_GAP + width <= vw - VIEWPORT_MARGIN) {
      return {
        left: Math.round(spotRect.right + TOOLTIP_GAP),
        top: Math.round(
          clamp(
            spotRect.top + spotRect.height / 2 - height / 2,
            VIEWPORT_MARGIN,
            vh - height - VIEWPORT_MARGIN
          )
        ),
      };
    }
    if (side === 'left' && spotRect.left - TOOLTIP_GAP - width >= VIEWPORT_MARGIN) {
      return {
        left: Math.round(spotRect.left - TOOLTIP_GAP - width),
        top: Math.round(
          clamp(
            spotRect.top + spotRect.height / 2 - height / 2,
            VIEWPORT_MARGIN,
            vh - height - VIEWPORT_MARGIN
          )
        ),
      };
    }
    if (side === 'bottom' && spotRect.bottom + TOOLTIP_GAP + height <= vh - VIEWPORT_MARGIN) {
      return {
        left: Math.round(
          clamp(
            spotRect.left + spotRect.width / 2 - width / 2,
            VIEWPORT_MARGIN,
            vw - width - VIEWPORT_MARGIN
          )
        ),
        top: Math.round(spotRect.bottom + TOOLTIP_GAP),
      };
    }
    if (side === 'top' && spotRect.top - TOOLTIP_GAP - height >= VIEWPORT_MARGIN) {
      return {
        left: Math.round(
          clamp(
            spotRect.left + spotRect.width / 2 - width / 2,
            VIEWPORT_MARGIN,
            vw - width - VIEWPORT_MARGIN
          )
        ),
        top: Math.round(spotRect.top - TOOLTIP_GAP - height),
      };
    }
  }

  return {
    left: Math.round((vw - width) / 2),
    top: Math.round(clamp((vh - height) / 2, VIEWPORT_MARGIN, vh - height - VIEWPORT_MARGIN)),
  };
}

export function TutorialOverlay() {
  const { t } = useTranslation();
  const location = useLocation();
  const tooltipRef = useRef(null);

  const activeStage = useTutorialStore((s) => s.activeStage);
  const stepIndex = useTutorialStore((s) => s.stepIndex);
  const setStepIndex = useTutorialStore((s) => s.setStepIndex);
  const nextStep = useTutorialStore((s) => s.nextStep);
  const prevStep = useTutorialStore((s) => s.prevStep);
  const completeCurrentStage = useTutorialStore((s) => s.completeCurrentStage);
  const skipAllTutorials = useTutorialStore((s) => s.skipAllTutorials);
  const closeActiveTutorial = useTutorialStore((s) => s.closeActiveTutorial);

  const [spotRect, setSpotRect] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ left: 0, top: 0 });
  const [viewportBlocked, setViewportBlocked] = useState(false);
  const [domTick, setDomTick] = useState(0);

  const isKioskActive = useStore((s) => s.isKioskActive);
  const kioskSettings = useStore((s) => s.kioskSettings);

  useEffect(() => {
    if (!activeStage) return;
    const id = setTimeout(() => setDomTick((t) => t + 1), 60);
    return () => clearTimeout(id);
  }, [activeStage, location.pathname]);

  const steps = useMemo(() => {
    const rawSteps = activeStage ? TUTORIAL_STEPS[activeStage] || [] : [];
    if (typeof document === 'undefined') return rawSteps;
    return rawSteps.filter((step) => {
      if (typeof step.isAvailable === 'function' && !step.isAvailable({ isKioskActive, kioskSettings })) {
        return false;
      }
      if (step.target) {
        let el = document.querySelector(step.target);
        if (!el && step.fallbackTarget) {
          el = document.querySelector(step.fallbackTarget);
        }
        if (!el) return false;
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return false;
        if (step.id === 'preview-actions' && el.children.length === 0) return false;
      }
      return true;
    });
  }, [activeStage, isKioskActive, kioskSettings, domTick]);

  useEffect(() => {
    if (!activeStage) return;
    if (steps.length === 0) {
      completeCurrentStage();
    } else if (stepIndex >= steps.length) {
      setStepIndex(steps.length - 1);
    }
  }, [activeStage, steps.length, stepIndex, completeCurrentStage, setStepIndex]);

  const currentStep = steps[stepIndex] || null;

  // Close active tutorial if user navigates to a different stage/route
  useEffect(() => {
    if (!activeStage) return;
    const routeStage = getTutorialStageForPath(location.pathname);
    if (routeStage !== activeStage) {
      closeActiveTutorial();
    }
  }, [activeStage, location.pathname, closeActiveTutorial]);

  // Watch ViewportGuard state
  useEffect(() => {
    const checkBlocked = () => {
      setViewportBlocked(document.body.classList.contains('viewport-blocked'));
    };
    checkBlocked();
    const observer = new MutationObserver(checkBlocked);
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  const measureTarget = useCallback(() => {
    if (!currentStep) {
      setSpotRect(null);
      return;
    }

    let el = currentStep.target ? document.querySelector(currentStep.target) : null;
    if (!el && currentStep.fallbackTarget) {
      el = document.querySelector(currentStep.fallbackTarget);
    }

    if (!el) {
      setSpotRect(null);
      return;
    }

    const raw = el.getBoundingClientRect();
    if (raw.width <= 0 || raw.height <= 0) {
      setSpotRect(null);
      return;
    }

    const pad = currentStep.padding ?? 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const left = clamp(raw.left - pad, 4, vw - 8);
    const top = clamp(raw.top - pad, 4, vh - 8);
    const right = clamp(raw.right + pad, left + 8, vw - 4);
    const bottom = clamp(raw.bottom + pad, top + 8, vh - 4);

    setSpotRect({
      left,
      top,
      right,
      bottom,
      width: right - left,
      height: bottom - top,
      radius: currentStep.radius ?? 12,
    });
  }, [currentStep]);

  // Scroll target into view when step changes & track resize/scroll
  useEffect(() => {
    if (!activeStage || !currentStep || viewportBlocked) {
      setSpotRect(null);
      return;
    }

    let el = currentStep.target ? document.querySelector(currentStep.target) : null;
    if (!el && currentStep.fallbackTarget) {
      el = document.querySelector(currentStep.fallbackTarget);
    }

    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    }

    measureTarget();
    const settleId = setTimeout(measureTarget, 180);

    let resizeObserver = null;
    if (el && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(measureTarget);
      resizeObserver.observe(el);
    }

    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);

    return () => {
      clearTimeout(settleId);
      if (resizeObserver) resizeObserver.disconnect();
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [activeStage, currentStep, viewportBlocked, measureTarget]);

  // Recompute tooltip position whenever spotlight or step changes
  useLayoutEffect(() => {
    if (!activeStage || !currentStep || viewportBlocked) return;
    const el = tooltipRef.current;
    const w = el?.offsetWidth || DEFAULT_TOOLTIP_WIDTH;
    const h = el?.offsetHeight || DEFAULT_TOOLTIP_HEIGHT;
    setTooltipPos(computeTooltipPosition(spotRect, currentStep.placement, w, h));
  }, [activeStage, currentStep, spotRect, viewportBlocked]);

  // Keyboard navigation
  useEffect(() => {
    if (!activeStage || !currentStep || viewportBlocked) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        completeCurrentStage();
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        nextStep(steps.length);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prevStep();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeStage, currentStep, viewportBlocked, steps.length, nextStep, prevStep, completeCurrentStage]);

  if (typeof document === 'undefined') return null;

  const isVisible = Boolean(activeStage && currentStep && !viewportBlocked);
  const isLastStep = stepIndex >= steps.length - 1;

  return createPortal(
    <AnimatePresence>
      {isVisible && (
        <motion.div
          key="tutorial-overlay"
          className="tutorial-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={t(currentStep.titleKey)}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          {/* SVG Spotlight Backdrop */}
          <svg
            className="tutorial-backdrop-svg"
            width="100%"
            height="100%"
            aria-hidden="true"
          >
            <defs>
              <mask id="tutorial-spotlight-mask">
                <rect x="0" y="0" width="100%" height="100%" fill="white" />
                {spotRect && (
                  <rect
                    x={spotRect.left}
                    y={spotRect.top}
                    width={spotRect.width}
                    height={spotRect.height}
                    rx={spotRect.radius}
                    ry={spotRect.radius}
                    fill="black"
                  />
                )}
              </mask>
            </defs>
            <rect
              x="0"
              y="0"
              width="100%"
              height="100%"
              fill="rgba(8, 8, 14, 0.68)"
              mask="url(#tutorial-spotlight-mask)"
            />
          </svg>

          {/* Highlight Ring */}
          {spotRect && (
            <motion.div
              className="tutorial-spotlight-ring"
              initial={false}
              animate={{
                left: spotRect.left,
                top: spotRect.top,
                width: spotRect.width,
                height: spotRect.height,
                borderRadius: spotRect.radius,
              }}
              transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            />
          )}

          {/* Floating Tooltip Card */}
          <motion.div
            ref={tooltipRef}
            key={currentStep.id}
            className="tutorial-tooltip"
            style={{ left: tooltipPos.left, top: tooltipPos.top }}
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18 }}
          >
            <div className="tutorial-header">
              <div className="tutorial-header-meta">
                <span className="tutorial-step-count">
                  {t('tutorial.stepOf', { current: stepIndex + 1, total: steps.length })}
                </span>
              </div>
              <button
                type="button"
                className="tutorial-close-btn"
                onClick={completeCurrentStage}
                aria-label={t('tutorial.close')}
                title={t('tutorial.close')}
              >
                <X size={20} />
              </button>
            </div>

            <h4 className="tutorial-title">{t(currentStep.titleKey)}</h4>
            <p className="tutorial-desc">{t(currentStep.descriptionKey)}</p>

            {steps.length > 1 && (
              <div className="tutorial-dots" role="tablist" aria-label="Tutorial steps">
                {steps.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`tutorial-dot ${idx === stepIndex ? 'active' : ''}`}
                    onClick={() => setStepIndex(idx)}
                    aria-label={t('tutorial.stepOf', { current: idx + 1, total: steps.length })}
                    aria-selected={idx === stepIndex}
                  />
                ))}
              </div>
            )}

            <div className="tutorial-footer">
              <button
                type="button"
                className="tutorial-skip-btn"
                onClick={skipAllTutorials}
              >
                {t('tutorial.skipAll')}
              </button>

              <div className="tutorial-nav-actions">
                {stepIndex > 0 && (
                  <button
                    type="button"
                    className="tutorial-back-btn"
                    onClick={prevStep}
                  >
                    <ArrowLeft size={18} />
                    <span>{t('tutorial.back')}</span>
                  </button>
                )}
                <button
                  type="button"
                  className="tutorial-next-btn"
                  onClick={() => nextStep(steps.length)}
                >
                  <span>{isLastStep ? t('tutorial.done') : t('tutorial.next')}</span>
                  {isLastStep ? <Check size={18} /> : <ArrowRight size={18} />}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

import { create } from 'zustand';
import { isElectron } from '../core/platform.js';

const STORAGE_KEY = 'ibooth-tutorial-v1';

const DEFAULT_PERSISTED = {
  dismissed: false,
  completedStages: {
    catalog: false,
    booth: false,
    preview: false,
  },
};

function loadPersistedState() {
  if (typeof window === 'undefined') {
    return {
      dismissed: DEFAULT_PERSISTED.dismissed,
      completedStages: { ...DEFAULT_PERSISTED.completedStages },
    };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        dismissed: false,
        completedStages: { ...DEFAULT_PERSISTED.completedStages },
      };
    }
    const parsed = JSON.parse(raw);
    return {
      dismissed: Boolean(parsed?.dismissed),
      completedStages: {
        catalog: Boolean(parsed?.completedStages?.catalog),
        booth: Boolean(parsed?.completedStages?.booth),
        preview: Boolean(parsed?.completedStages?.preview),
      },
    };
  } catch {
    return {
      dismissed: false,
      completedStages: { ...DEFAULT_PERSISTED.completedStages },
    };
  }
}

function savePersistedState(dismissed, completedStages) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ dismissed, completedStages })
    );
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function getTutorialStageForPath(pathname) {
  if (!pathname) return null;
  if (pathname === '/' || pathname === '/id' || pathname === '/id/' || pathname === '/catalog' || pathname.startsWith('/catalog/')) {
    return 'catalog';
  }
  if (pathname === '/booth' || pathname.startsWith('/booth/')) {
    return 'booth';
  }
  if (pathname === '/preview' || pathname.startsWith('/preview/')) {
    return 'preview';
  }
  return null;
}

export function canAutoStartTutorial() {
  if (typeof window === 'undefined') return false;
  if (isElectron()) return true;
  try {
    return Boolean(window.localStorage.getItem('ibooth-cookie-consent'));
  } catch {
    return true;
  }
}

const initialPersisted = loadPersistedState();

export const useTutorialStore = create((set, get) => ({
  activeStage: null,
  stepIndex: 0,
  isManualReplay: false,
  isKioskSessionMode: false,
  dismissed: initialPersisted.dismissed,
  completedStages: initialPersisted.completedStages,

  setKioskSessionMode: (enabled) => {
    const isEnabled = Boolean(enabled);
    if (isEnabled) {
      if (get().isKioskSessionMode) return;
      set({
        isKioskSessionMode: true,
        activeStage: null,
        stepIndex: 0,
        isManualReplay: false,
        dismissed: false,
        completedStages: { ...DEFAULT_PERSISTED.completedStages },
      });
    } else {
      if (!get().isKioskSessionMode) return;
      const persisted = loadPersistedState();
      set({
        isKioskSessionMode: false,
        activeStage: null,
        stepIndex: 0,
        isManualReplay: false,
        dismissed: persisted.dismissed,
        completedStages: persisted.completedStages,
      });
    }
  },

  resetForKioskSession: () => {
    set({
      isKioskSessionMode: true,
      activeStage: null,
      stepIndex: 0,
      isManualReplay: false,
      dismissed: false,
      completedStages: { ...DEFAULT_PERSISTED.completedStages },
    });
  },

  startStageIfFirstVisit: (stage) => {
    if (!stage) return;
    const { dismissed, completedStages, activeStage } = get();
    if (dismissed || completedStages[stage] || activeStage) return;
    set({
      activeStage: stage,
      stepIndex: 0,
      isManualReplay: false,
    });
  },

  replayStage: (stage) => {
    if (!stage) return;
    set({
      activeStage: stage,
      stepIndex: 0,
      isManualReplay: true,
    });
  },

  setStepIndex: (index) => {
    set({ stepIndex: Math.max(0, index) });
  },

  nextStep: (totalSteps) => {
    const { stepIndex, completeCurrentStage } = get();
    if (stepIndex + 1 < totalSteps) {
      set({ stepIndex: stepIndex + 1 });
    } else {
      completeCurrentStage();
    }
  },

  prevStep: () => {
    const { stepIndex } = get();
    if (stepIndex > 0) {
      set({ stepIndex: stepIndex - 1 });
    }
  },

  completeCurrentStage: () => {
    const { activeStage, isManualReplay, isKioskSessionMode, dismissed, completedStages } = get();
    if (!isManualReplay && activeStage) {
      const nextCompleted = {
        ...completedStages,
        [activeStage]: true,
      };
      if (!isKioskSessionMode) {
        savePersistedState(dismissed, nextCompleted);
      }
      set({
        activeStage: null,
        stepIndex: 0,
        isManualReplay: false,
        completedStages: nextCompleted,
      });
      return;
    }
    set({
      activeStage: null,
      stepIndex: 0,
      isManualReplay: false,
    });
  },

  skipAllTutorials: () => {
    const { isKioskSessionMode, completedStages } = get();
    if (!isKioskSessionMode) {
      savePersistedState(true, completedStages);
    }
    set({
      dismissed: true,
      activeStage: null,
      stepIndex: 0,
      isManualReplay: false,
    });
  },

  closeActiveTutorial: () => {
    set({
      activeStage: null,
      stepIndex: 0,
      isManualReplay: false,
    });
  },
}));

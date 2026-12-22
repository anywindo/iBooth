export const TUTORIAL_STEPS = {
  catalog: [
    {
      id: 'catalog-welcome',
      target: null,
      fallbackTarget: null,
      placement: 'center',
      padding: 0,
      radius: 16,
      titleKey: 'tutorial.catalog.welcomeTitle',
      descriptionKey: 'tutorial.catalog.welcomeDesc',
    },
    {
      id: 'catalog-filters',
      target: '[data-tour="catalog-filters"]',
      fallbackTarget: null,
      placement: 'right',
      padding: 8,
      radius: 12,
      titleKey: 'tutorial.catalog.filtersTitle',
      descriptionKey: 'tutorial.catalog.filtersDesc',
      isAvailable: ({ isKioskActive, kioskSettings }) =>
        !(isKioskActive && kioskSettings?.disableCatalogFilters),
    },
    {
      id: 'catalog-pick',
      target: '[data-tour="catalog-first-card"]',
      fallbackTarget: '[data-tour="catalog-grid"]',
      placement: 'bottom',
      padding: 8,
      radius: 16,
      titleKey: 'tutorial.catalog.pickTitle',
      descriptionKey: 'tutorial.catalog.pickDesc',
    },
  ],
  booth: [
    {
      id: 'booth-effects',
      target: '[data-tour="booth-effects"]',
      fallbackTarget: null,
      placement: 'right',
      padding: 6,
      radius: 14,
      titleKey: 'tutorial.booth.effectsTitle',
      descriptionKey: 'tutorial.booth.effectsDesc',
      isAvailable: ({ isKioskActive, kioskSettings }) =>
        !(isKioskActive && kioskSettings?.disableEffects),
    },
    {
      id: 'booth-controls',
      target: '[data-tour="booth-controls"]',
      fallbackTarget: null,
      placement: 'top',
      padding: 8,
      radius: 14,
      titleKey: 'tutorial.booth.controlsTitle',
      descriptionKey: 'tutorial.booth.controlsDesc',
      isAvailable: ({ isKioskActive, kioskSettings }) =>
        !(
          isKioskActive &&
          kioskSettings?.disableMirrorToggle &&
          kioskSettings?.disableTimerControl &&
          kioskSettings?.disableAutoMode
        ),
    },
    {
      id: 'booth-capture',
      target: '[data-tour="booth-capture"]',
      fallbackTarget: null,
      placement: 'top',
      padding: 8,
      radius: 999,
      titleKey: 'tutorial.booth.captureTitle',
      descriptionKey: 'tutorial.booth.captureDesc',
    },
    {
      id: 'booth-strip',
      target: '[data-tour="booth-strip"]',
      fallbackTarget: null,
      placement: 'left',
      padding: 8,
      radius: 14,
      titleKey: 'tutorial.booth.stripTitle',
      descriptionKey: 'tutorial.booth.stripDesc',
    },
    {
      id: 'booth-finish',
      target: '[data-tour="booth-finish"]',
      fallbackTarget: null,
      placement: 'left',
      padding: 8,
      radius: 14,
      titleKey: 'tutorial.booth.finishTitle',
      descriptionKey: 'tutorial.booth.finishDesc',
    },
  ],
  preview: [
    {
      id: 'preview-tabs',
      target: '[data-tour="preview-tabs"]',
      fallbackTarget: null,
      placement: 'bottom',
      padding: 6,
      radius: 12,
      titleKey: 'tutorial.preview.tabsTitle',
      descriptionKey: 'tutorial.preview.tabsDesc',
      isAvailable: ({ isKioskActive, kioskSettings }) =>
        !(isKioskActive && kioskSettings?.disableLiveOutputs),
    },
    {
      id: 'preview-actions',
      target: '[data-tour="preview-actions"]',
      fallbackTarget: null,
      placement: 'left',
      padding: 8,
      radius: 14,
      titleKey: 'tutorial.preview.actionsTitle',
      descriptionKey: 'tutorial.preview.actionsDesc',
    },
    {
      id: 'preview-export',
      target: '[data-tour="preview-export-settings"]',
      fallbackTarget: null,
      placement: 'left',
      padding: 8,
      radius: 14,
      titleKey: 'tutorial.preview.exportTitle',
      descriptionKey: 'tutorial.preview.exportDesc',
      isAvailable: ({ isKioskActive, kioskSettings }) =>
        !isKioskActive || Boolean(kioskSettings?.allowDirectDownload),
    },
  ],
};

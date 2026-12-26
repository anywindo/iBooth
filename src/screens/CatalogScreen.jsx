import React, { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Image as ImageIcon, Search, Trash2, X, ZoomIn, ZoomOut, RotateCcw, CloudOff, CloudUpload, Plus, Maximize, Edit2, Check, Download, Info, Heart, Star, Share2, SlidersHorizontal, RefreshCw } from 'lucide-react';
import { getLocalMediaUrl } from '../core/platform';
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { useStore, normalizeTemplate, clearFinalSession } from '../core/useStore.js';
import { AppShell } from '../components/AppShell.jsx';
import { Button } from '../components/Button.jsx';
import Dialog from '../components/Dialog.jsx';
import { TemplateCreationWizard } from '../components/TemplateCreationWizard.jsx';
import { useAuthStore } from '../store/authStore';
import { useKioskStore, isPaywallActive } from '../store/kioskStore';
import packageJson from '../../package.json';
import { AboutModal } from '../components/AboutModal.jsx';
import { TemplateDrawer, formatTemplateDate } from '../components/TemplateDrawer.jsx';
import { isElectron } from '../core/platform.js';
import { Sidebar, SidebarHeader } from '../components/ui/Sidebar.jsx';
import { CollapsibleSection } from '../components/ui/CollapsibleSection.jsx';
import { Select } from '../components/ui/Select.jsx';
import { CatalogCard, EmptySlotCard } from '../components/CatalogCard.jsx';
import { useTutorialStore, canAutoStartTutorial } from '../store/tutorialStore.js';
import { useIsMobilePortrait } from '../hooks/useIsMobilePortrait.js';
import { KioskVirtualKeyboard } from '../components/kiosk/KioskVirtualKeyboard.jsx';
export default function CatalogScreen({ navigate }) {
  const { t } = useTranslation();
  const kioskModeEnabled = useKioskStore((s) => s.kioskModeEnabled);
  const freeSessionCredits = useKioskStore((s) => s.freeSessionCredits);
  const isMobilePortrait = useIsMobilePortrait();
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
  const [isTabBarHidden, setIsTabBarHidden] = useState(false);
  const lastScrollTopRef = useRef(0);
  const lastToggleAtRef = useRef(0);

  useEffect(() => {
    if (!isMobilePortrait) {
      setIsTabBarHidden(false);
    }
  }, [isMobilePortrait]);

  const handleWorkspaceScroll = (e) => {
    if (!isMobilePortrait) return;
    const st = e.currentTarget.scrollTop;
    if (st <= 12) {
      setIsTabBarHidden(false);
      lastScrollTopRef.current = st;
      return;
    }
    const delta = st - lastScrollTopRef.current;
    if (Math.abs(delta) < 10) return;
    lastScrollTopRef.current = st;
    const now = Date.now();
    if (now - lastToggleAtRef.current < 280) return;

    if (delta > 0 && st > 40 && !isTabBarHidden) {
      lastToggleAtRef.current = now;
      setIsTabBarHidden(true);
    } else if (delta < 0 && isTabBarHidden) {
      lastToggleAtRef.current = now;
      setIsTabBarHidden(false);
    }
  };
  const [templates, setTemplates] = useState([]);
  const [tabCounts, setTabCounts] = useState({ local: null, cloud: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchKeyboardOpen, setSearchKeyboardOpen] = useState(false);
  const searchBlurTimerRef = useRef(null);
  const searchInputRef = useRef(null);
  const [sortOrder, setSortOrder] = useState('newest');
  const [filterFormat, setFilterFormat] = useState('all');
  const [filterSlots, setFilterSlots] = useState('all');
  const [activeTab, setActiveTab] = useState(isElectron() ? 'local' : 'all');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(8);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [templateToDelete, setTemplateToDelete] = useState(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [refreshingTemplates, setRefreshingTemplates] = useState(false);

  const MOBILE_BATCH_SIZE = 8;
  const [mobileVisibleCount, setMobileVisibleCount] = useState(MOBILE_BATCH_SIZE);
  const workspaceRef = useRef(null);
  const loadMoreSentinelRef = useRef(null);

  useEffect(() => {
    setCurrentPage(1);
    setMobileVisibleCount(MOBILE_BATCH_SIZE);
    if (isMobilePortrait && workspaceRef.current) {
      workspaceRef.current.scrollTop = 0;
    }
  }, [searchQuery, filterFormat, filterSlots, sortOrder, activeTab, isMobilePortrait]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const user = useAuthStore(state => state.user);
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);

  const setTemplate = useStore((store) => store.setTemplate);
  const kioskSettings = useStore((store) => store.kioskSettings);
  const resetTemplate = useStore((store) => store.resetTemplate);
  const setBooth = useStore((store) => store.setBooth);
  const clearSessionMedia = useStore((store) => store.clearSessionMedia);
  const setSelectedSlotId = useStore((store) => store.setSelectedSlotId);
  const showToast = useStore((store) => store.showToast);

  const fetchTemplatesMethod = useStore((store) => store.fetchTemplates);
  const fetchCloudTemplates = useStore((store) => store.fetchCloudTemplates);
  const uploadTemplateToCloud = useStore((store) => store.uploadTemplateToCloud);
  const fetchUserLikes = useStore((store) => store.fetchUserLikes);
  const fetchUserRatings = useStore((store) => store.fetchUserRatings);
  const likedTemplateIds = useStore((store) => store.likedTemplateIds);
  const toggleLike = useStore((store) => store.toggleLike);

  const [helpMenuOpen, setHelpMenuOpen] = useState(false);
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const startStageIfFirstVisit = useTutorialStore((s) => s.startStageIfFirstVisit);
  const isKioskActive = useStore((s) => s.isKioskActive);
  const kioskStep = useStore((s) => s.kioskStep);
  const deviceId = useKioskStore((s) => s.deviceId);
  const isEditingDisabled = Boolean(isKioskActive && kioskSettings?.disableEditing);
  const hideCloudTemplates = Boolean(isKioskActive && kioskSettings?.disableCloudTemplates);
  const hideCatalogFilters = Boolean(isKioskActive && kioskSettings?.disableCatalogFilters);
  const hideTemplateSocial = Boolean(isKioskActive && kioskSettings?.disableTemplateSocial);
  const isTutorialDisabled = Boolean(isKioskActive && kioskSettings?.disableTutorial);

  const openSearchKeyboard = () => {
    if (!isKioskActive) return;
    if (searchBlurTimerRef.current) {
      clearTimeout(searchBlurTimerRef.current);
      searchBlurTimerRef.current = null;
    }
    setSearchKeyboardOpen(true);
  };

  const scheduleCloseSearchKeyboard = () => {
    if (searchBlurTimerRef.current) clearTimeout(searchBlurTimerRef.current);
    searchBlurTimerRef.current = setTimeout(() => {
      if (document.activeElement !== searchInputRef.current) {
        setSearchKeyboardOpen(false);
      }
      searchBlurTimerRef.current = null;
    }, 140);
  };

  const closeSearchKeyboard = () => {
    if (searchBlurTimerRef.current) {
      clearTimeout(searchBlurTimerRef.current);
      searchBlurTimerRef.current = null;
    }
    setSearchKeyboardOpen(false);
    searchInputRef.current?.blur();
  };

  useEffect(() => {
    if (!isKioskActive) {
      setSearchKeyboardOpen(false);
      return;
    }
    if (document.activeElement === searchInputRef.current) {
      setSearchKeyboardOpen(true);
    }
  }, [isKioskActive]);

  useEffect(() => () => {
    if (searchBlurTimerRef.current) clearTimeout(searchBlurTimerRef.current);
  }, []);

  useEffect(() => {
    if (hideCloudTemplates && activeTab === 'cloud') {
      setActiveTab('local');
    }
  }, [hideCloudTemplates, activeTab]);

  useEffect(() => {
    if (loading || isTutorialDisabled || (isKioskActive && kioskStep !== 'active')) return;
    let timerId = null;

    const scheduleStart = () => {
      timerId = setTimeout(() => {
        startStageIfFirstVisit('catalog');
      }, 450);
    };

    if (canAutoStartTutorial()) {
      scheduleStart();
      return () => {
        if (timerId) clearTimeout(timerId);
      };
    }

    const handleConsentResolved = () => {
      scheduleStart();
    };
    window.addEventListener('ibooth:cookie-consent-resolved', handleConsentResolved, { once: true });
    return () => {
      if (timerId) clearTimeout(timerId);
      window.removeEventListener('ibooth:cookie-consent-resolved', handleConsentResolved);
    };
  }, [loading, isTutorialDisabled, isKioskActive, kioskStep, startStageIfFirstVisit]);

  const handleEditorClick = () => {
    if (!isAuthenticated && !isElectron()) {
      showToast(t('catalog.toastLoginEditor'), 'warning');
      return;
    }
    setIsWizardOpen(true);
  };

  const handleOpenAdvanced = (initialTemplate) => {
    if (initialTemplate) {
      setTemplate(initialTemplate);
    } else {
      resetTemplate();
    }
    navigate('/editor', { state: { returnTo: '/catalog', isExplicitEdit: true } });
  };

  const handleUpload = async (template) => {
    if (!template) return;
    try {
      showToast(t('catalog.toastUploading'), 'info');
      const res = await uploadTemplateToCloud(template);
      if (res.success) {
        showToast(t('catalog.toastUploaded'), 'success');
        const refreshResponse = await fetchTemplatesMethod(user?.id);
        if (refreshResponse.success) {
          setTemplates(refreshResponse.data);
          if (isElectron()) {
            setTabCounts((prev) => ({ ...prev, local: refreshResponse.data.length }));
            if (isOnline) {
              const cloudRes = await fetchCloudTemplates();
              if (cloudRes.success) {
                setTabCounts((prev) => ({ ...prev, cloud: cloudRes.data.length }));
              }
            }
          }
        }
        setSelectedTemplate(null);
      } else {
        showToast(res.error, 'error');
      }
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const menu = null;

  useEffect(() => {
    if (!isElectron()) return;
    let cancelled = false;
    async function loadCounts() {
      try {
        const [localRes, cloudRes] = await Promise.all([
          fetchTemplatesMethod(),
          isOnline ? fetchCloudTemplates() : Promise.resolve({ success: true, data: [] })
        ]);
        if (cancelled) return;
        setTabCounts({
          local: localRes?.success ? localRes.data.length : 0,
          cloud: cloudRes?.success ? cloudRes.data.length : 0
        });
      } catch {
        // Ignore background count fetch errors
      }
    }
    loadCounts();
    return () => { cancelled = true; };
  }, [user, fetchTemplatesMethod, fetchCloudTemplates, isOnline]);

  const loadCatalogTemplates = useCallback(async ({ showLoading = true } = {}) => {
    try {
      if (showLoading) setLoading(true);
      setError(null);
      let res;
      if (isElectron()) {
        if (activeTab === 'cloud') {
          if (!isOnline) {
            setTemplates([]);
            setTabCounts((prev) => ({ ...prev, cloud: 0 }));
            return { success: true, data: [] };
          }
          res = await fetchCloudTemplates();
        } else {
          res = await fetchTemplatesMethod();
        }
      } else {
        res = await fetchTemplatesMethod();
      }

      if (!res.success) throw new Error(res.error);
      setTemplates(res.data);
      if (isAuthenticated) {
        fetchUserLikes();
        fetchUserRatings();
      }
      if (isElectron() && (activeTab === 'local' || activeTab === 'cloud')) {
        setTabCounts((prev) => ({ ...prev, [activeTab]: res.data.length }));
      }
      return res;
    } catch (err) {
      setError(err.message);
      return { success: false, error: err.message };
    } finally {
      if (showLoading) setLoading(false);
    }
  }, [user, isAuthenticated, fetchTemplatesMethod, fetchCloudTemplates, activeTab, isOnline, fetchUserLikes, fetchUserRatings]);

  useEffect(() => {
    loadCatalogTemplates();
  }, [loadCatalogTemplates]);

  useEffect(() => {
    const handleTemplatesSynced = () => {
      loadCatalogTemplates({ showLoading: false });
    };
    window.addEventListener('ibooth:templates-synced', handleTemplatesSynced);
    return () => window.removeEventListener('ibooth:templates-synced', handleTemplatesSynced);
  }, [loadCatalogTemplates]);

  const handleRefreshTemplates = async () => {
    if (refreshingTemplates) return;
    setRefreshingTemplates(true);
    try {
      if (isElectron() && activeTab !== 'cloud') {
        if (!deviceId) {
          throw new Error('Kiosk device is not registered.');
        }
        const syncRes = await useKioskStore
          .getState()
          .syncTemplatesWithDash({ silent: true });
        if (!syncRes?.ok) {
          throw new Error(syncRes?.error || 'Template sync failed.');
        }
      }

      const res = await loadCatalogTemplates({ showLoading: false });
      if (!res?.success) throw new Error(res?.error || 'refresh failed');
      if (isElectron()) {
        const [localRes, cloudRes] = await Promise.all([
          fetchTemplatesMethod(),
          isOnline ? fetchCloudTemplates() : Promise.resolve({ success: true, data: [] }),
        ]);
        setTabCounts({
          local: localRes?.success ? localRes.data.length : 0,
          cloud: cloudRes?.success ? cloudRes.data.length : 0,
        });
      }
      showToast(t('catalog.toastTemplatesRefreshed', { count: res.data?.length || 0 }), 'success');
    } catch (err) {
      showToast(t('catalog.toastTemplatesRefreshFailed', { error: err.message }), 'error');
    } finally {
      setRefreshingTemplates(false);
    }
  };

  const handleRefreshCloudTemplates = async () => {
    if (refreshingTemplates) return;
    setRefreshingTemplates(true);
    try {
      if (!isOnline) {
        throw new Error(t('catalog.offlineCloud'));
      }
      const cloudRes = await fetchCloudTemplates();
      if (!cloudRes?.success) throw new Error(cloudRes?.error || 'refresh failed');
      setTabCounts((prev) => ({ ...prev, cloud: cloudRes.data.length }));
      if (activeTab === 'cloud') {
        setTemplates(cloudRes.data);
        setError(null);
      }
      showToast(t('catalog.toastTemplatesRefreshed', { count: cloudRes.data.length }), 'success');
    } catch (err) {
      showToast(t('catalog.toastTemplatesRefreshFailed', { error: err.message }), 'error');
    } finally {
      setRefreshingTemplates(false);
    }
  };

  const processedTemplates = useMemo(() => {
    return templates.map(t => {
      let layout = t.slots ? t : (t.layout || t);
      if (typeof layout === 'string') {
        try { layout = JSON.parse(layout); } catch (e) { }
      }
      const norm = typeof normalizeTemplate === 'function' ? normalizeTemplate(layout) : layout;
      const slotsCount = norm?.slots?.length || 0;

      let format = 'Grid';
      if (norm?.type) {
        format = norm.type.charAt(0).toUpperCase() + norm.type.slice(1);
      } else if (norm?.width && norm?.height) {
        const ratio = norm.width / norm.height;
        if (ratio < 0.5) format = 'Strip';
        else if (ratio > 1.2) format = 'Landscape';
        else format = 'Grid';
      }

      return {
        ...t,
        details: {
          slotsCount,
          format,
          normalized: { ...norm, id: t.id, frameImage: t.frame_image_url || norm?.frameImage }
        }
      };
    });
  }, [templates]);

  const activeSelectedTemplate = useMemo(() => {
    if (!selectedTemplate) return null;
    return processedTemplates.find(t => t.id === selectedTemplate.id) || selectedTemplate;
  }, [selectedTemplate, processedTemplates]);

  useEffect(() => {
    if (!loading && processedTemplates.length > 0) {
      const urlParams = new URLSearchParams(window.location.search);
      const t = urlParams.get('t');
      if (t) {
        const template = processedTemplates.find(temp => String(temp.id) === String(t));
        if (template) {
          setSelectedTemplate(template);
          // Clear the url param so refreshing doesn't keep opening it
          window.history.replaceState({}, document.title, window.location.pathname);
        }
      }
    }
  }, [loading, processedTemplates]);

  const popularKeywords = useMemo(() => {
    const counts = {};
    processedTemplates.forEach(template => {
      if (template.tags && Array.isArray(template.tags)) {
        template.tags.forEach(tag => {
          const t = tag.trim().toLowerCase();
          if (t) counts[t] = (counts[t] || 0) + 1;
        });
      }
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15)
      .map(entry => entry[0]);
  }, [processedTemplates]);

  const filteredTemplates = useMemo(() => {
    return processedTemplates
      .filter((template) => {
        const query = searchQuery.toLowerCase().trim();
        const matchesSearch = !query ||
          (template.name || '').toLowerCase().includes(query) ||
          (template.tags && Array.isArray(template.tags) && template.tags.some(tag => tag.toLowerCase().includes(query)));

        let matchesTab = true;
        if (activeTab === 'mine') {
          matchesTab = template.owner_id === user?.id;
        } else if (activeTab === 'community') {
          matchesTab = template.owner_id !== user?.id;
        }

        let matchesFormat = true;
        if (filterFormat !== 'all') {
          matchesFormat = template.details.format.toLowerCase() === filterFormat;
        }

        let matchesSlots = true;
        if (filterSlots !== 'all') {
          const slots = template.details.slotsCount;
          if (filterSlots === '5+') {
            matchesSlots = slots >= 5;
          } else {
            matchesSlots = slots === parseInt(filterSlots, 10);
          }
        }

        return matchesSearch && matchesTab && matchesFormat && matchesSlots;
      })
      .sort((a, b) => {
        if (sortOrder === 'newest') return new Date(b.created_at) - new Date(a.created_at);
        if (sortOrder === 'oldest') return new Date(a.created_at) - new Date(b.created_at);
        if (sortOrder === 'a-z') return (a.name || '').localeCompare(b.name || '');
        if (sortOrder === 'z-a') return (b.name || '').localeCompare(a.name || '');
        if (sortOrder === 'popular') return (b.like_count || 0) - (a.like_count || 0);
        if (sortOrder === 'top_rated') return (b.average_rating || 0) - (a.average_rating || 0);
        
        return 0;
      });
  }, [processedTemplates, searchQuery, activeTab, filterFormat, filterSlots, sortOrder, user]);

  const totalPages = useMemo(() => {
    return Math.max(1, Math.ceil(filteredTemplates.length / itemsPerPage));
  }, [filteredTemplates.length, itemsPerPage]);

  const paginatedTemplates = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredTemplates.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredTemplates, currentPage, itemsPerPage]);

  const displayedTemplates = useMemo(() => {
    return isMobilePortrait
      ? filteredTemplates.slice(0, mobileVisibleCount)
      : paginatedTemplates;
  }, [isMobilePortrait, filteredTemplates, mobileVisibleCount, paginatedTemplates]);

  const hasMoreMobile = isMobilePortrait && mobileVisibleCount < filteredTemplates.length;

  useEffect(() => {
    if (!isMobilePortrait || !hasMoreMobile) return;
    const sentinel = loadMoreSentinelRef.current;
    const root = workspaceRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setMobileVisibleCount((prev) =>
            Math.min(filteredTemplates.length, prev + MOBILE_BATCH_SIZE)
          );
        }
      },
      { root, rootMargin: '260px 0px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [isMobilePortrait, hasMoreMobile, filteredTemplates.length]);

  async function confirmDeleteTemplate() {
    if (!templateToDelete) return;
    try {
      const deleteMethod = useStore.getState().deleteTemplate;
      const res = await deleteMethod(templateToDelete, user?.id);
      if (!res.success) throw new Error(res.error);
      setTemplates((current) => {
        const next = current.filter((template) => template.id !== templateToDelete);
        if (isElectron() && (activeTab === 'local' || activeTab === 'cloud')) {
          setTabCounts((prev) => ({ ...prev, [activeTab]: next.length }));
        }
        return next;
      });
      showToast(t('catalog.toastDeleted'), 'success');
    } catch (err) {
      console.error(err);
      showToast(t('catalog.toastDeleteFailed', { error: err.message }), 'error');
    } finally {
      setTemplateToDelete(null);
    }
  }

  function getNormalizedTemplate(template) {
    // Template from Supabase should already be an object
    let layout = template.slots ? template : (template.layout || template);
    if (typeof layout === 'string') {
      try {
        layout = JSON.parse(layout);
      } catch {
        console.error('Failed to parse layout JSON string');
      }
    }
    const normalized = typeof normalizeTemplate === 'function' ? normalizeTemplate(layout) : layout;
    if (template.frame_image_url && !normalized.frameImage) normalized.frameImage = template.frame_image_url;
    normalized.id = template.id;
    normalized.owner_id = template.owner_id;
    return normalized;
  }

  function loadTemplateToEditor(template) {
    if (!template) return;
    const normalized = getNormalizedTemplate(template);
    setTemplate(normalized);
    setSelectedSlotId(normalized.slots?.[0]?.id || null);
    navigate('/editor', { state: { returnTo: '/', isExplicitEdit: true } });
  }

  function startBoothSession(template) {
    if (!template) return;
    const normalized = getNormalizedTemplate(template);
    setBooth(null);
    clearSessionMedia();
    clearFinalSession();
    setTemplate(normalized);
    setSelectedSlotId(normalized.slots?.[0]?.id || null);

    if (isPaywallActive()) {
      if (useKioskStore.getState().hasValidBoothPass(normalized.id)) {
        navigate(`/booth/${normalized.id}`, { state: { returnTo: '/' } });
      } else if (useKioskStore.getState().consumeFreeSessionForTemplate(normalized.id)) {
        navigate(`/booth/${normalized.id}`, { state: { returnTo: '/' } });
      } else {
        navigate(`/payment/${normalized.id}`, { state: { returnTo: '/' } });
      }
      return;
    }

    navigate(`/booth/${normalized.id}`, { state: { returnTo: '/' } });
  }

  function resetFilters() {
    setSearchQuery('');
    setSortOrder('newest');
    setFilterFormat('all');
    setFilterSlots('all');
    setActiveTab('all');
    setCurrentPage(1);
  }

  const activeFilterCount = (filterFormat !== 'all' ? 1 : 0) + (filterSlots !== 'all' ? 1 : 0) + (sortOrder !== 'newest' ? 1 : 0);

  return (
    <AppShell
      title={t('catalog.title')}
      showBackButton
      onBack={() => navigate('/')}
      statusLabel={loading ? 'Loading' : 'Clear'}
      menu={menu}
      actions={!isEditingDisabled && !isMobilePortrait && (isAuthenticated || isElectron()) && !isKioskActive ? <Button variant="primary" onClick={handleEditorClick}>{t('catalog.newTemplate')}</Button> : null}
      statusBar={<button onClick={() => setShowAboutModal(true)} style={{ background: 'transparent', border: 'none', color: 'inherit', padding: 0, cursor: 'pointer', boxShadow: 'none', minHeight: 'auto', minWidth: 'auto', fontFamily: 'inherit', fontSize: 'inherit' }}>iBooth v{packageJson.version}</button>}
      statusBarRight={<div>Part of <a href="https://arwndoprtma.space" target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'none' }}>arwndoprtma.space</a></div>}
    >
      <main
        className={`editor-layout catalog-layout${searchKeyboardOpen ? ' catalog-keyboard-open' : ''}`}
        style={hideCatalogFilters ? { gridTemplateColumns: '1fr' } : undefined}
      >
        {!hideCatalogFilters && !isMobilePortrait && (
        <Sidebar data-tour="catalog-filters">
          <SidebarHeader 
            title={t('catalog.title')} 
            subtitle={t('catalog.subtitle')} 
          />
          <CollapsibleSection title={t('catalog.filters')} note={t('catalog.filtersNote')}>
            <div className="touch-field">
              <span>{t('catalog.search')}</span>
              <div className="catalog-search">
                <Search size={16} />
                <input
                  ref={searchInputRef}
                  type="text"
                  className="touch-input"
                  placeholder={t('catalog.searchPlaceholder')}
                  value={searchQuery}
                  inputMode={isKioskActive ? 'none' : undefined}
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  onFocus={openSearchKeyboard}
                  onPointerDown={openSearchKeyboard}
                  onBlur={scheduleCloseSearchKeyboard}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  style={{ paddingRight: searchQuery ? '38px' : undefined }}
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label={t('catalog.clearSearch')}
                    onClick={() => setSearchQuery('')}
                    className="catalog-search-clear"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            </div>

            <div className="touch-field" style={{ marginTop: '14px' }}>
              <span>{t('catalog.format')}</span>
              <div className="touch-pill-grid">
                {[
                  { value: 'all', label: t('catalog.formatAll') },
                  { value: 'strip', label: t('catalog.strip') },
                  { value: 'grid', label: t('catalog.grid') },
                  { value: 'landscape', label: t('catalog.landscape') }
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`touch-filter-pill ${filterFormat === opt.value ? 'active' : ''}`}
                    onClick={() => setFilterFormat(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="touch-field" style={{ marginTop: '14px' }}>
              <span>{t('catalog.slotCount')}</span>
              <div className="touch-pill-grid touch-pill-grid-3">
                {[
                  { value: 'all', label: t('catalog.any') },
                  { value: '1', label: '1' },
                  { value: '2', label: '2' },
                  { value: '3', label: '3' },
                  { value: '4', label: '4' },
                  { value: '5+', label: '5+' }
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`touch-filter-pill ${filterSlots === opt.value ? 'active' : ''}`}
                    onClick={() => setFilterSlots(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="touch-field" style={{ marginTop: '14px' }}>
              <span>{t('catalog.sortBy')}</span>
              <div className="touch-pill-grid">
                {[
                  { value: 'newest', label: t('catalog.newest') },
                  { value: 'popular', label: t('catalog.popular') },
                  { value: 'top_rated', label: t('catalog.topRated') },
                  { value: 'oldest', label: t('catalog.oldest') },
                  { value: 'a-z', label: 'A – Z' },
                  { value: 'z-a', label: 'Z – A' }
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`touch-filter-pill ${sortOrder === opt.value ? 'active' : ''}`}
                    onClick={() => setSortOrder(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <Button
              style={{ marginTop: '16px', width: '100%', minHeight: '44px', borderRadius: '10px', fontSize: '14px', fontWeight: 600 }}
              onClick={resetFilters}
              disabled={!(searchQuery || sortOrder !== 'newest' || filterFormat !== 'all' || filterSlots !== 'all')}
            >
              {t('catalog.resetFilters')}
            </Button>
          </CollapsibleSection>

          <CollapsibleSection title={t('catalog.popularKeywords')} note={t('catalog.keywordsNote')}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {popularKeywords.map(keyword => {
                const isActive = searchQuery.toLowerCase().trim() === keyword;
                return (
                  <button
                    key={keyword}
                    type="button"
                    className={`touch-keyword-pill ${isActive ? 'active' : ''}`}
                    onClick={() => setSearchQuery(isActive ? '' : keyword)}
                  >
                    #{keyword}
                  </button>
                );
              })}
              {popularKeywords.length === 0 && (
                <div style={{ fontSize: '12px', color: 'var(--muted)', width: '100%', textAlign: 'center', padding: '12px 0' }}>{t('catalog.noTags')}</div>
              )}
            </div>
          </CollapsibleSection>
        </Sidebar>
        )}

        <div className="catalog-main-column" style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
          {isMobilePortrait && (
            <div className="catalog-mobile-toolbar">
              <div className="catalog-search catalog-mobile-search">
                <Search size={16} />
                <input
                  ref={isMobilePortrait ? searchInputRef : undefined}
                  type="text"
                  className="touch-input"
                  placeholder={t('catalog.searchPlaceholder')}
                  value={searchQuery}
                  inputMode={isKioskActive ? 'none' : undefined}
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  onFocus={openSearchKeyboard}
                  onPointerDown={openSearchKeyboard}
                  onBlur={scheduleCloseSearchKeyboard}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  style={{ paddingRight: searchQuery ? '38px' : undefined }}
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label={t('catalog.clearSearch')}
                    onClick={() => setSearchQuery('')}
                    className="catalog-search-clear"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
              <button
                type="button"
                className={`catalog-mobile-filter-btn ${activeFilterCount > 0 ? 'has-filters' : ''}`}
                onClick={() => setIsFilterSheetOpen(true)}
                aria-label={t('catalog.filterButton')}
              >
                <SlidersHorizontal size={17} />
                <span>{t('catalog.filterButton')}</span>
                {activeFilterCount > 0 && (
                  <span className="catalog-mobile-filter-badge">{activeFilterCount}</span>
                )}
              </button>
            </div>
          )}
          {/* Tabbed Navigation */}
          {(!isMobilePortrait || isAuthenticated) && (
          <div className={`catalog-tab-bar${isMobilePortrait && isTabBarHidden ? ' is-scroll-hidden' : ''}`} style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', height: '72px', padding: '0 32px', boxSizing: 'border-box', borderBottom: '1px solid var(--border)', alignItems: 'center', background: 'var(--panel)', flex: '0 0 auto' }}>
            {(!isMobilePortrait || isAuthenticated) && (
            <div style={{ display: 'flex', gap: '8px' }}>
              {(isElectron() ? [
                { id: 'local', label: t('catalog.localTemplates'), count: activeTab === 'local' ? templates.length : tabCounts.local },
                ...(!hideCloudTemplates ? [{ id: 'cloud', label: t('catalog.cloudTemplates'), count: activeTab === 'cloud' ? templates.length : tabCounts.cloud }] : [])
              ] : (isMobilePortrait
                ? [{ id: 'mine', label: t('catalog.myTemplates'), authenticatedOnly: true, count: templates.filter(t => t.owner_id === user?.id).length }]
                : [
                    { id: 'all', label: t('catalog.allTemplates'), count: templates.length },
                    { id: 'mine', label: t('catalog.myTemplates'), authenticatedOnly: true, count: templates.filter(t => t.owner_id === user?.id).length }
                  ]
              )).map(tab => {
                if (tab.authenticatedOnly && !isAuthenticated) return null;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    className={`catalog-tab ${active ? 'active' : ''}`}
                    onClick={() => {
                      if (isMobilePortrait && tab.id === 'mine') {
                        setActiveTab(activeTab === 'mine' ? 'all' : 'mine');
                      } else {
                        setActiveTab(tab.id);
                      }
                    }}
                    style={{
                      minHeight: '44px',
                      background: active ? 'var(--accent)' : 'var(--panel)',
                      border: active ? '1px solid var(--accent)' : '1px solid var(--line)',
                      borderRadius: '10px',
                      padding: '0 18px',
                      fontSize: '14px',
                      fontWeight: active ? 600 : 500,
                      color: active ? '#ffffff' : 'var(--ink)',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      boxShadow: 'none',
                      textShadow: 'none',
                      touchAction: 'manipulation'
                    }}
                  >
                    <span>{tab.label}</span>
                    {tab.count !== null && (
                      <span style={{
                        fontSize: '12px',
                        padding: '2px 8px',
                        background: active ? 'rgba(255,255,255,0.22)' : 'var(--panel-2)',
                        color: active ? '#ffffff' : 'var(--muted)',
                        borderRadius: '999px',
                        fontWeight: 600
                      }}>
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
              {isElectron() && (activeTab !== 'cloud' || !hideCloudTemplates) && (
                <button
                  type="button"
                  className="catalog-tab"
                  onClick={activeTab === 'cloud' ? handleRefreshCloudTemplates : handleRefreshTemplates}
                  disabled={refreshingTemplates}
                  aria-label={t('catalog.refreshTemplates')}
                  title={t('catalog.refreshTemplates')}
                  style={{
                    minHeight: '44px',
                    width: '44px',
                    padding: 0,
                    background: 'var(--panel)',
                    border: '1px solid var(--line)',
                    borderRadius: '10px',
                    color: 'var(--ink)',
                    cursor: refreshingTemplates ? 'default' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: 'none',
                    touchAction: 'manipulation'
                  }}
                >
                  <RefreshCw size={18} className={refreshingTemplates ? 'animate-spin' : undefined} />
                </button>
              )}
            </div>
            )}

            {/* Pagination & Navigation controls */}
            {!isMobilePortrait && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              {/* Show Limit Dropdown */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                <span style={{ color: 'var(--muted)', fontWeight: 500 }}>{t('catalog.show')}</span>
                <Select
                  value={itemsPerPage}
                  onChange={(e) => {
                    setItemsPerPage(parseInt(e.target.value, 10));
                    setCurrentPage(1);
                  }}
                  style={{
                    width: 'auto',
                    minWidth: '74px',
                    height: '44px',
                    fontWeight: 600,
                  }}
                >
                  <option value={8}>8</option>
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </Select>
              </div>

              {/* Navigation controls */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  style={{
                    minHeight: '44px',
                    minWidth: '72px',
                    padding: '0 16px',
                    fontSize: '14px',
                    borderRadius: '10px',
                    border: '1px solid var(--line-strong)',
                    background: currentPage === 1 ? 'var(--panel-2)' : 'var(--panel)',
                    color: currentPage === 1 ? 'var(--muted)' : 'var(--ink)',
                    cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
                    opacity: currentPage === 1 ? 0.5 : 1,
                    boxShadow: 'none',
                    fontWeight: 600,
                    touchAction: 'manipulation'
                  }}
                >
                  {t('catalog.prev')}
                </button>
                <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)', minWidth: '64px', textAlign: 'center' }}>
                  {t('catalog.pageOf', { current: currentPage, total: totalPages })}
                </span>
                <button
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  style={{
                    minHeight: '44px',
                    minWidth: '72px',
                    padding: '0 16px',
                    fontSize: '14px',
                    borderRadius: '10px',
                    border: '1px solid var(--line-strong)',
                    background: currentPage === totalPages ? 'var(--panel-2)' : 'var(--panel)',
                    color: currentPage === totalPages ? 'var(--muted)' : 'var(--ink)',
                    cursor: currentPage === totalPages ? 'not-allowed' : 'pointer',
                    opacity: currentPage === totalPages ? 0.5 : 1,
                    boxShadow: 'none',
                    fontWeight: 600,
                    touchAction: 'manipulation'
                  }}
                >
                  {t('catalog.next')}
                </button>
              </div>
            </div>
            )}
          </div>
          )}

          <section ref={workspaceRef} className="workspace catalog-workspace" onScroll={handleWorkspaceScroll} style={{ padding: '28px', overflowY: 'auto', position: 'relative', flex: '1 1 auto' }}>
            {isElectron() && kioskModeEnabled && isKioskActive && freeSessionCredits > 0 && (
              <div style={{ marginBottom: '16px', padding: '12px 16px', borderRadius: '12px', background: 'rgba(34, 197, 94, 0.14)', border: '1px solid rgba(34, 197, 94, 0.35)', fontSize: '14px', fontWeight: 700 }}>
                Sesi Gratis Tersedia ({freeSessionCredits}x) — Pilih template di bawah untuk langsung foto tanpa QRIS.
              </div>
            )}
            <div className="catalog-content" style={{ position: 'relative', zIndex: 1 }}>

              {/* Active Filter Chips */}
              {(searchQuery || filterFormat !== 'all' || filterSlots !== 'all') && (
                <div className="catalog-filter-chips" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '24px' }}>

                  {filterFormat !== 'all' && (
                    <span className="catalog-chip" style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', padding: '6px 12px', border: '1px solid var(--border)', borderRadius: '999px', background: 'var(--bg)', cursor: 'pointer' }} onClick={() => setFilterFormat('all')}>
                      {t('catalog.chipFormat', { value: filterFormat })} <X size={12} />
                    </span>
                  )}
                  {filterSlots !== 'all' && (
                    <span className="catalog-chip" style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', padding: '6px 12px', border: '1px solid var(--border)', borderRadius: '999px', background: 'var(--bg)', cursor: 'pointer' }} onClick={() => setFilterSlots('all')}>
                      {t('catalog.chipSlots', { value: filterSlots })} <X size={12} />
                    </span>
                  )}
                </div>
              )}

              {loading && (
                <div className="catalog-grid" aria-label={t('catalog.loadingTemplates')}>
                  {Array.from({ length: itemsPerPage }).map((_, index) => (
                    <EmptySlotCard key={`loading-slot-${index}`} shimmer />
                  ))}
                </div>
              )}
              {error && <div className="catalog-state error">{t('catalog.error', { error })}</div>}

              {!loading && !error && templates.length === 0 && activeTab === 'cloud' && !isOnline && isElectron() && (
                <div className="catalog-state catalog-empty-state">
                  <CloudOff size={30} />
                  <span>{t('catalog.offlineCloud')}</span>
                </div>
              )}
              {!loading && !error && templates.length === 0 && !(activeTab === 'cloud' && !isOnline && isElectron()) && (
                <div className="catalog-state catalog-empty-state">
                  <ImageIcon size={30} />
                  <span>{t('catalog.empty')}</span>
                  <Button variant="primary" onClick={handleRefreshTemplates} disabled={refreshingTemplates}>
                    <RefreshCw size={16} className={refreshingTemplates ? 'animate-spin' : undefined} />
                    {refreshingTemplates ? t('catalog.refreshingTemplates') : t('catalog.refreshTemplates')}
                  </Button>
                </div>
              )}

              {!loading && !error && templates.length > 0 && filteredTemplates.length === 0 && (
                <div className="catalog-state">{t('catalog.noMatch')}</div>
              )}

              {!loading && !error && filteredTemplates.length > 0 && (
                <motion.div
                  className="catalog-grid"
                  data-tour="catalog-grid"
                  initial="hidden"
                  animate="show"
                  variants={{ show: { transition: { staggerChildren: 0.04 } } }}
                >
                  {displayedTemplates.map((template, index) => {
                    const lastKnownName = localStorage.getItem('lastKnownName') || t('catalog.guest');
                    const resolvedProfileName =
                      template.creator_name && template.creator_name !== 'Unknown User'
                        ? template.creator_name
                        : template.profiles?.display_name;
                    const creatorName =
                      resolvedProfileName ||
                      (template.owner_id === user?.id ? user?.name : null) ||
                      template.creator_name ||
                      lastKnownName;
                    return (
                      <CatalogCard 
                        key={template.id}
                        template={template}
                        creatorName={creatorName}
                        isAuthenticated={isAuthenticated}
                        user={user}
                        likedTemplateIds={likedTemplateIds}
                        toggleLike={toggleLike}
                        setTemplates={setTemplates}
                        loadTemplateToEditor={loadTemplateToEditor}
                        startBoothSession={startBoothSession}
                        setSelectedTemplate={setSelectedTemplate}
                        showToast={showToast}
                        setTemplateToDelete={setTemplateToDelete}
                        disableEditing={isEditingDisabled}
                        hideSocial={hideTemplateSocial}
                        dataTour={index === 0 ? 'catalog-first-card' : undefined}
                      />
                    );
                  })}
                </motion.div>
              )}
              {hasMoreMobile && (
                <div
                  ref={loadMoreSentinelRef}
                  className="catalog-load-more-sentinel"
                  style={{ height: '32px' }}
                  aria-hidden="true"
                />
              )}
            </div>
          </section>
        </div>
      </main>

      <TemplateDrawer
        template={activeSelectedTemplate}
        user={user}
        isAuthenticated={isAuthenticated}
        hideSocial={hideTemplateSocial}
        onClose={() => setSelectedTemplate(null)}
        onStart={() => {
          startBoothSession(activeSelectedTemplate);
          setSelectedTemplate(null);
        }}
        onEdit={!isEditingDisabled ? () => {
          loadTemplateToEditor(activeSelectedTemplate);
          setSelectedTemplate(null);
        } : undefined}
        onUpload={isElectron() && !activeSelectedTemplate?.cloud_id && activeTab === 'local' ? () => handleUpload(activeSelectedTemplate) : undefined}
        onTemplateUpdate={(id, patch) => setTemplates(current => current.map(t => (t.id === id ? { ...t, ...patch } : t)))}
      />

      {showAboutModal && <AboutModal onClose={() => setShowAboutModal(false)} />}

      <TemplateCreationWizard
        isOpen={isWizardOpen}
        onClose={() => setIsWizardOpen(false)}
        onOpenAdvanced={handleOpenAdvanced}
      />

      <Dialog
        isOpen={Boolean(templateToDelete)}
        onClose={() => setTemplateToDelete(null)}
        title={t('catalog.deleteTitle')}
        size="sm"
        footer={
          <>
            <Button onClick={() => setTemplateToDelete(null)}>{t('common.cancel')}</Button>
            <Button variant="danger" onClick={confirmDeleteTemplate}>{t('common.delete')}</Button>
          </>
        }
      >
        {t('catalog.deleteMessage')}
      </Dialog>

      <AnimatePresence>
        {isMobilePortrait && isFilterSheetOpen && (
          <motion.div
            className="catalog-filter-sheet-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsFilterSheetOpen(false)}
          >
            <motion.div
              className="catalog-filter-sheet"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 260 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="catalog-filter-sheet-header">
                <h3>{t('catalog.filterButton')}</h3>
                <button
                  type="button"
                  className="dialog-close-btn"
                  onClick={() => setIsFilterSheetOpen(false)}
                  aria-label={t('common.close')}
                >
                  <X size={18} />
                </button>
              </div>
              <div className="catalog-filter-sheet-body">
                <div className="touch-field">
                  <span>{t('catalog.format')}</span>
                  <div className="touch-pill-grid">
                    {[
                      { value: 'all', label: t('catalog.formatAll') },
                      { value: 'strip', label: t('catalog.strip') },
                      { value: 'grid', label: t('catalog.grid') },
                      { value: 'landscape', label: t('catalog.landscape') }
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        className={`touch-filter-pill ${filterFormat === opt.value ? 'active' : ''}`}
                        onClick={() => setFilterFormat(opt.value)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="touch-field">
                  <span>{t('catalog.slotCount')}</span>
                  <div className="touch-pill-grid touch-pill-grid-3">
                    {[
                      { value: 'all', label: t('catalog.any') },
                      { value: '1', label: '1' },
                      { value: '2', label: '2' },
                      { value: '3', label: '3' },
                      { value: '4', label: '4' },
                      { value: '5+', label: '5+' }
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        className={`touch-filter-pill ${filterSlots === opt.value ? 'active' : ''}`}
                        onClick={() => setFilterSlots(opt.value)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="touch-field">
                  <span>{t('catalog.sortBy')}</span>
                  <div className="touch-pill-grid">
                    {[
                      { value: 'newest', label: t('catalog.newest') },
                      { value: 'popular', label: t('catalog.popular') },
                      { value: 'top_rated', label: t('catalog.topRated') },
                      { value: 'oldest', label: t('catalog.oldest') },
                      { value: 'a-z', label: 'A – Z' },
                      { value: 'z-a', label: 'Z – A' }
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        className={`touch-filter-pill ${sortOrder === opt.value ? 'active' : ''}`}
                        onClick={() => setSortOrder(opt.value)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {popularKeywords.length > 0 && (
                  <div className="touch-field">
                    <span>{t('catalog.popularKeywords')}</span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      {popularKeywords.map((keyword) => {
                        const isActive = searchQuery.toLowerCase().trim() === keyword;
                        return (
                          <button
                            key={keyword}
                            type="button"
                            className={`touch-keyword-pill ${isActive ? 'active' : ''}`}
                            onClick={() => setSearchQuery(isActive ? '' : keyword)}
                          >
                            #{keyword}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
              <div className="catalog-filter-sheet-footer">
                <Button
                  onClick={resetFilters}
                  disabled={!(searchQuery || sortOrder !== 'newest' || filterFormat !== 'all' || filterSlots !== 'all')}
                  style={{ flex: 1, minHeight: '46px' }}
                >
                  {t('catalog.resetFilters')}
                </Button>
                <Button
                  variant="primary"
                  onClick={() => setIsFilterSheetOpen(false)}
                  style={{ flex: 1.5, minHeight: '46px' }}
                >
                  {t('catalog.applyFilters')}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {isKioskActive && searchKeyboardOpen && (
        <KioskVirtualKeyboard
          value={searchQuery}
          onChange={setSearchQuery}
          onClose={closeSearchKeyboard}
          spaceLabel={t('catalog.keyboardSpace')}
          backspaceLabel={t('catalog.keyboardBackspace')}
          clearLabel={t('catalog.keyboardClear')}
          doneLabel={t('catalog.keyboardDone')}
        />
      )}
    </AppShell>
  );
}

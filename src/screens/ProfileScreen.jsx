import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { AppShell } from '../components/AppShell';
import { useAuthStore } from '../store/authStore';
import { useStore, normalizeTemplate } from '../core/useStore';
import { DEFAULT_EXPORT_SETTINGS } from '../core/constants.js';
import { User, Settings, Image as ImageIcon, Shield, Key, Search, X, ChevronLeft, ChevronRight, Filter, Edit2, Trash2, Plus, Layout, Camera, BarChart2, Printer, Lock, SlidersHorizontal, Home as HomeIcon, RefreshCw, Download, FileText } from 'lucide-react';
import { isElectron } from '../core/platform.js';
import { clearSettingsPin, getSettingsPinLength, hasSettingsPin, isValidPinFormat, recordSettingsPinLength, saveSettingsPin, verifySettingsPin } from '../core/settingsPin.js';
import { PinLockOverlay } from '../components/PinLockOverlay.jsx';
import { AboutModal } from '../components/AboutModal.jsx';
import { TemplateThumbnail, getInitials, getRandomColor } from '../components/CatalogCard.jsx';
import { TemplateDrawer } from '../components/TemplateDrawer';
import { Button } from '../components/Button';
import Dialog from '../components/Dialog';
import { TemplateCreationWizard } from '../components/TemplateCreationWizard.jsx';
import DashboardKPIs from '../components/dashboard/DashboardKPIs.jsx';
import DashboardChart from '../components/dashboard/DashboardChart.jsx';
import DashboardTemplates from '../components/dashboard/DashboardTemplates.jsx';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Label } from '../components/ui/Label';
import { Select } from '../components/ui/Select';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table';
import { Sidebar, SidebarHeader, SidebarGroup, SidebarItem } from '../components/ui/Sidebar';
import { CollapsibleSection } from '../components/ui/CollapsibleSection';
import { HigSettingsPane, HigSettingsHeader, HigSettingsSection, HigSettingsRow, HigSwitch } from '../components/ui/HigSettings.jsx';
import packageJson from '../../package.json';
import changelogText from '../../CHANGELOG.md?raw';
import { useIsMobilePortrait } from '../hooks/useIsMobilePortrait.js';
import { LEGAL_DOCS, legalPath } from '../utils/legalPaths.js';


const SETTINGS_SUB_TABS = ['hardware', 'security', 'updates', 'legal'];

function getRequestedSubTab(search) {
  if (!isElectron()) return null;
  const sub = new URLSearchParams(search).get('sub');
  return SETTINGS_SUB_TABS.includes(sub) ? sub : null;
}

function createTestPrintCanvas(printerName, exportSettings) {
  const settings = { ...DEFAULT_EXPORT_SETTINGS, ...(exportSettings || {}) };
  const ppi = [150, 300, 600].includes(Number(settings.ppi)) ? Number(settings.ppi) : 300;
  const bleedMm = settings.includeBleed ? Math.min(25, Math.max(0, Number(settings.bleed) || 0)) : 0;
  const bleedPixels = Math.round((bleedMm / 25.4) * ppi);
  const scale = ppi / 300;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(1200 * scale) + 2 * bleedPixels;
  canvas.height = Math.round(1800 * scale) + 2 * bleedPixels;
  const ctx = canvas.getContext('2d');
  if (bleedPixels > 0) {
    ctx.fillStyle = settings.bleedColor || '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.translate(bleedPixels, bleedPixels);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 1200, 1800);

  // Border frame for alignment check
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 16;
  ctx.strokeRect(24, 24, 1200 - 48, 1800 - 48);

  // Color bars
  const colors = ['#6000ff', '#2563eb', '#059669', '#d97706', '#dc2626', '#0f172a'];
  const barW = (1200 - 160) / colors.length;
  colors.forEach((c, idx) => {
    ctx.fillStyle = c;
    ctx.fillRect(80 + idx * barW, 180, barW - 8, 220);
  });

  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.font = 'bold 76px sans-serif';
  ctx.fillText('iBooth Test Print', 600, 620);

  ctx.fillStyle = '#475569';
  ctx.font = '40px sans-serif';
  ctx.fillText(`Printer: ${printerName || 'System Default'}`, 600, 720);
  ctx.fillText(new Date().toLocaleString(), 600, 790);

  const colorMode = settings.colorMode === 'cmyk' ? 'cmyk' : 'rgb';
  ctx.fillText(`${ppi} PPI · ${colorMode.toUpperCase()} · Bleed ${bleedMm} mm`, 600, 860);

  ctx.font = '32px sans-serif';
  ctx.fillText('If borders and colors look crisp, printing is ready.', 600, 960);

  return { canvas, colorMode };
}

function parseChangelog(markdown) {
  if (!markdown) return [];
  return markdown
    .split(/(?=^##\s)/m)
    .map((block) => block.trim())
    .filter((block) => block.startsWith('##'))
    .map((block) => {
      const lines = block.split('\n');
      const rawHeader = lines[0].replace(/^##\s+/, '').trim();
      const match = rawHeader.match(/^\[([^\]]+)\]\s*-\s*([^\s]+)(?:\s*-\s*(.+))?$/);
      const version = match ? match[1].trim() : rawHeader;
      const date = match ? match[2].trim() : '';
      const title = match && match[3] ? match[3].trim() : rawHeader;
      const items = lines
        .slice(1)
        .map((line) => line.trim())
        .filter((line) => line.startsWith('- '))
        .map((line) => line.replace(/^-\s+/, '').replace(/\*\*/g, '').replace(/`/g, ''));
      return {
        key: `${version}-${date}`,
        version,
        date,
        title,
        items,
        label: date ? `${version} (${date})` : version
      };
    });
}

function ProfileTabHeader({ title, subtitle, backgroundImage = 'url(/mainsite_bg.jpg)', actions }) {
  return (
    <div className="profile-tab-header" style={{
      marginBottom: '48px',
      borderBottom: '1px solid var(--border)',
      height: '220px',
      backgroundImage,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'flex-end',
      padding: '32px',
      position: 'relative',
      overflow: 'hidden',
      marginTop: '-32px',
      marginLeft: '-32px',
      marginRight: '-32px'
    }}>
      <div style={{ position: 'relative', zIndex: 1, width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <h1 style={{ fontSize: '32px', fontWeight: '800', margin: '0 0 6px', color: 'white', textShadow: '0 2px 8px rgba(0,0,0,0.5)' }}>
            {title}
          </h1>
          <p style={{ margin: 0, fontSize: '16px', color: 'rgba(255,255,255,0.85)', fontWeight: '500', textShadow: '0 1px 4px rgba(0,0,0,0.5)' }}>
            {subtitle}
          </p>
        </div>
        {actions && (
          <div style={{ marginBottom: '6px' }}>
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}

export default function ProfileScreen({ navigate }) {
  const { t, i18n } = useTranslation();
  const isMobilePortrait = useIsMobilePortrait();
  const location = useLocation();
  const { user, updateProfile, updatePassword } = useAuthStore();
  const [helpMenuOpen, setHelpMenuOpen] = useState(false);
  const [showAboutModal, setShowAboutModal] = useState(false);
  const menu = (
    <div style={{ display: 'flex', gap: '8px' }}>
      <button className="menu-dropdown-button" onClick={() => navigate('/')} title={t('booth.returnHome')} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}><HomeIcon size={16} /><span>{t('common.home')}</span></button>
      {/* <div className="menu-dropdown" onMouseLeave={() => setHelpMenuOpen(false)}>
        <button className="menu-dropdown-button" onPointerDown={() => setHelpMenuOpen(!helpMenuOpen)}>Help</button>
        {helpMenuOpen && (
          <div className="menu-dropdown-content" onClick={() => setHelpMenuOpen(false)}>
            <button className="menu-dropdown-item" onClick={() => setShowAboutModal(true)}>
              About iBooth
            </button>
          </div>
        )}
      </div> */}
    </div>
  );

  const isLocalUser = user?.id === 'local';
  const isElectronLocal = isLocalUser && isElectron();
  const requestedSubTab = getRequestedSubTab(location.search);
  const defaultTab = requestedSubTab
    ? (requestedSubTab === 'legal' ? 'legal' : 'printer')
    : isElectronLocal
      ? 'printer'
      : (new URLSearchParams(location.search).get('tab') || 'profile');
  const [activeTab, setActiveTab] = useState(defaultTab);
  const [settingsSubTab, setSettingsSubTab] = useState(
    requestedSubTab && requestedSubTab !== 'legal' ? requestedSubTab : 'hardware'
  );

  const settingsCategories = [
    { id: 'hardware', label: t('settingsTabs.hardware'), icon: Printer },
    { id: 'security', label: t('settingsTabs.security'), icon: Lock },
    { id: 'updates', label: t('update.sidebarTitle'), icon: Download },
    { id: 'legal', label: t('settingsTabs.legal'), icon: FileText }
  ];

  const changelogReleases = useMemo(() => parseChangelog(changelogText), []);
  const [selectedChangelogKey, setSelectedChangelogKey] = useState('');
  const selectedChangelog =
    changelogReleases.find((release) => release.key === selectedChangelogKey) || changelogReleases[0] || null;

  useEffect(() => {
    if (requestedSubTab === 'legal') {
      setActiveTab('legal');
      return;
    }
    if (requestedSubTab) {
      setActiveTab('printer');
      setSettingsSubTab(requestedSubTab);
      return;
    }
    if (isElectronLocal) {
      setActiveTab('printer');
      return;
    }
    const tab = new URLSearchParams(location.search).get('tab');
    if (tab) {
      setActiveTab(tab);
    }
  }, [location.search, isElectronLocal, requestedSubTab]);

  const selectSettingsSubTab = (sub) => {
    if (sub === 'legal') {
      setActiveTab('legal');
    } else {
      setActiveTab('printer');
      setSettingsSubTab(sub);
    }
    navigate(`/profile?tab=printer&sub=${sub}`, { replace: true });
  };

  const selectProfileTab = (tab) => {
    setActiveTab(tab);
    if (isElectron() && location.search) {
      navigate(`/profile?tab=${tab}`, { replace: true });
    }
  };

  // Settings PIN lock state (Electron only)
  const [hasPinConfigured, setHasPinConfigured] = useState(() => (isElectron() ? hasSettingsPin() : false));
  const [isSettingsUnlocked, setIsSettingsUnlocked] = useState(() => !isElectron() || !hasSettingsPin());
  const [pinAction, setPinAction] = useState(null); // 'setup' | 'disable' | null

  // Change PIN state inside Settings (Electron only)
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');
  const [changePinStatus, setChangePinStatus] = useState(null);
  const [isChangingPin, setIsChangingPin] = useState(false);

  const handleSetupPin = async (pin) => {
    await saveSettingsPin(pin);
    setHasPinConfigured(true);
    setIsSettingsUnlocked(true);
    setPinAction(null);
    useStore.getState().showToast(t('profile.pinEnabledToast'), 'success');
  };

  const handleDisablePin = async (pin) => {
    const ok = await verifySettingsPin(pin);
    if (ok) {
      clearSettingsPin();
      setHasPinConfigured(false);
      setIsSettingsUnlocked(true);
      setPinAction(null);
      useStore.getState().showToast(t('profile.pinDisabledToast'), 'success');
    }
    return ok;
  };

  const handleTogglePin = (checked) => {
    setCurrentPin('');
    setNewPin('');
    setConfirmNewPin('');
    setChangePinStatus(null);
    setPinAction(checked ? 'setup' : 'disable');
  };

  const handleVerifyPin = async (pin) => {
    const ok = await verifySettingsPin(pin);
    if (ok) {
      recordSettingsPinLength(pin);
      setIsSettingsUnlocked(true);
    }
    return ok;
  };

  const handleChangePinSubmit = async (e) => {
    e.preventDefault();
    setChangePinStatus(null);
    if (!currentPin.trim()) {
      setChangePinStatus({ type: 'error', message: 'Please enter your current PIN.' });
      return;
    }
    if (!isValidPinFormat(newPin)) {
      setChangePinStatus({ type: 'error', message: 'New PIN must be 4 to 8 digits.' });
      return;
    }
    if (newPin !== confirmNewPin) {
      setChangePinStatus({ type: 'error', message: 'New PINs do not match.' });
      return;
    }
    setIsChangingPin(true);
    try {
      const valid = await verifySettingsPin(currentPin);
      if (!valid) {
        setChangePinStatus({ type: 'error', message: 'Current PIN is incorrect.' });
        return;
      }
      await saveSettingsPin(newPin);
      setCurrentPin('');
      setNewPin('');
      setConfirmNewPin('');
      setChangePinStatus({ type: 'success', message: 'Settings PIN updated successfully.' });
      useStore.getState().showToast('Settings PIN updated.', 'success');
    } catch (err) {
      setChangePinStatus({ type: 'error', message: err?.message || 'Failed to update PIN.' });
    } finally {
      setIsChangingPin(false);
    }
  };

  const handleLockSettings = () => {
    setIsSettingsUnlocked(false);
    setChangePinStatus(null);
  };

  // Profile state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [profileStatus, setProfileStatus] = useState(null);
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordStatus, setPasswordStatus] = useState(null);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  // Printer & export settings (Electron only)
  const printerSettings = useStore((s) => s.printerSettings);
  const setPrinterSettings = useStore((s) => s.setPrinterSettings);
  const cameraSettings = useStore((s) => s.cameraSettings);
  const setCameraSettings = useStore((s) => s.setCameraSettings);
  const exportSettings = useStore((s) => s.exportSettings);
  const setExportSettings = useStore((s) => s.setExportSettings);
  const [availablePrinters, setAvailablePrinters] = useState([]);
  const [availableCameras, setAvailableCameras] = useState([]);
  const [isLoadingCameras, setIsLoadingCameras] = useState(false);
  const [isTestingPrint, setIsTestingPrint] = useState(false);
  const [printCount, setPrintCount] = useState(0);
  const [showResetPrintCount, setShowResetPrintCount] = useState(false);

  const loadPrintCount = async () => {
    if (!window.electronAPI?.print?.getCount) return;
    try {
      setPrintCount(Number(await window.electronAPI.print.getCount()) || 0);
    } catch {
      // Keep the last known count
    }
  };

  const handleResetPrintCount = async () => {
    setShowResetPrintCount(false);
    try {
      setPrintCount(Number(await window.electronAPI.print.resetCount()) || 0);
      useStore.getState().showToast(t('settingsTabs.printCounterResetDone'), 'success');
    } catch (err) {
      useStore.getState().showToast(err?.message || String(err), 'danger');
    }
  };

  useEffect(() => {
    if (isElectron() && activeTab === 'printer' && settingsSubTab === 'hardware') {
      loadPrintCount();
    }
  }, [activeTab, settingsSubTab]);
  const [isTestingCamera, setIsTestingCamera] = useState(false);
  const [cameraTestError, setCameraTestError] = useState('');
  const cameraTestVideoRef = useRef(null);
  const cameraTestStreamRef = useRef(null);
  const [printerOptionsList, setPrinterOptionsList] = useState([]);
  const [isLoadingPrinterOptions, setIsLoadingPrinterOptions] = useState(false);

  const stopCameraTest = () => {
    if (cameraTestStreamRef.current) {
      cameraTestStreamRef.current.getTracks().forEach((track) => track.stop());
      cameraTestStreamRef.current = null;
    }
    if (cameraTestVideoRef.current) {
      cameraTestVideoRef.current.srcObject = null;
    }
    setIsTestingCamera(false);
  };

  const handleToggleCameraTest = async () => {
    if (isTestingCamera) {
      stopCameraTest();
      return;
    }
    setCameraTestError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraTestError(t('settingsTabs.cameraTestError'));
      return;
    }
    try {
      const constraints = { video: { width: 1280, height: 720 }, audio: false };
      if (cameraSettings?.deviceId) {
        constraints.video.deviceId = { exact: cameraSettings.deviceId };
      }
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      cameraTestStreamRef.current = stream;
      setIsTestingCamera(true);
      requestAnimationFrame(() => {
        if (cameraTestVideoRef.current) {
          cameraTestVideoRef.current.srcObject = stream;
        }
      });
    } catch {
      setCameraTestError(t('settingsTabs.cameraTestError'));
      stopCameraTest();
    }
  };

  useEffect(() => {
    return () => {
      if (cameraTestStreamRef.current) {
        cameraTestStreamRef.current.getTracks().forEach((track) => track.stop());
        cameraTestStreamRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (activeTab !== 'printer' || settingsSubTab !== 'hardware') {
      stopCameraTest();
    }
  }, [activeTab, settingsSubTab]);

  const handleTestPrint = async () => {
    if (!isElectron() || !window.electronAPI?.print?.printImage || isTestingPrint) return;
    setIsTestingPrint(true);
    const showToast = useStore.getState().showToast;
    showToast(t('toasts.sendingToPrinter'), 'info');
    try {
      const { canvas, colorMode } = createTestPrintCanvas(printerSettings?.deviceName, useStore.getState().exportSettings);

      await window.electronAPI.print.printImage({
        imagePath: canvas.toDataURL('image/png'),
        silent: Boolean(printerSettings?.enabled && printerSettings?.deviceName),
        deviceName: printerSettings?.enabled ? (printerSettings?.deviceName || '') : '',
        copies: 1,
        colorMode,
        printerOptions:
          printerSettings?.enabled && printerSettings?.deviceName
            ? (printerSettings?.optionsByPrinter?.[printerSettings.deviceName] || {})
            : {}
      });
      showToast(t('toasts.printedSuccess'), 'success');
      loadPrintCount();
    } catch (err) {
      showToast(t('toasts.printFailed', { error: err?.message || err }), 'danger');
    } finally {
      setIsTestingPrint(false);
    }
  };

  const loadAvailableCameras = async (requestPermission = false) => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    setIsLoadingCameras(true);
    try {
      if (requestPermission && navigator.mediaDevices.getUserMedia) {
        const tempStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        tempStream.getTracks().forEach((t) => t.stop());
      }
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices.filter((d) => d.kind === 'videoinput');
      setAvailableCameras(videoDevices);
    } catch {
      // Ignore permission denial or missing camera hardware
    } finally {
      setIsLoadingCameras(false);
    }
  };

  useEffect(() => {
    loadAvailableCameras(false);
  }, []);

  useEffect(() => {
    if (isElectron() && window.electronAPI?.print?.getPrinters) {
      window.electronAPI.print.getPrinters().then(setAvailablePrinters).catch(() => { });
    }
  }, []);

  useEffect(() => {
    const deviceName = printerSettings?.deviceName;
    if (!isElectron() || !printerSettings?.enabled || !deviceName || !window.electronAPI?.print?.getPrinterOptions) {
      setPrinterOptionsList([]);
      setIsLoadingPrinterOptions(false);
      return;
    }

    let cancelled = false;
    setIsLoadingPrinterOptions(true);
    window.electronAPI.print
      .getPrinterOptions(deviceName)
      .then((opts) => {
        if (!cancelled) {
          setPrinterOptionsList(Array.isArray(opts) ? opts : []);
        }
      })
      .catch(() => {
        if (!cancelled) setPrinterOptionsList([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingPrinterOptions(false);
      });

    return () => {
      cancelled = true;
    };
  }, [printerSettings?.enabled, printerSettings?.deviceName]);

  const handlePrinterOptionChange = (optionKey, value) => {
    const deviceName = printerSettings?.deviceName;
    if (!deviceName) return;
    const existingByPrinter = printerSettings?.optionsByPrinter || {};
    const existingForPrinter = { ...(existingByPrinter[deviceName] || {}) };
    if (value) {
      existingForPrinter[optionKey] = value;
    } else {
      delete existingForPrinter[optionKey];
    }
    setPrinterSettings({
      ...printerSettings,
      optionsByPrinter: {
        ...existingByPrinter,
        [deviceName]: existingForPrinter,
      },
    });
  };

  const handleResetPrinterOptions = () => {
    const deviceName = printerSettings?.deviceName;
    if (!deviceName) return;
    const existingByPrinter = { ...(printerSettings?.optionsByPrinter || {}) };
    delete existingByPrinter[deviceName];
    setPrinterSettings({
      ...printerSettings,
      optionsByPrinter: existingByPrinter,
    });
  };

  // User Strips state
  const [userStrips, setUserStrips] = useState([]);
  const [creatorAnalytics, setCreatorAnalytics] = useState(null);
  const [isLoadingStrips, setIsLoadingStrips] = useState(true);

  // Dashboard table sorting state
  const [dashboardSortField, setDashboardSortField] = useState('usage_count'); // 'usage_count' or 'likes_count'  

  // Table filters & pagination state
  const [searchQuery, setSearchQuery] = useState('');
  const [filterFormat, setFilterFormat] = useState('all');
  const [filterSlots, setFilterSlots] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [selectedStrip, setSelectedStrip] = useState(null);
  const [deleteStatus, setDeleteStatus] = useState(null);
  const [stripToDelete, setStripToDelete] = useState(null);
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const resetTemplate = useStore((store) => store.resetTemplate);
  const fetchCreatorAnalytics = useStore((store) => store.fetchCreatorAnalytics);

  const handleOpenAdvanced = (initialTemplate) => {
    if (initialTemplate) {
      setTemplate(initialTemplate);
    } else {
      resetTemplate();
    }
    navigate('/editor', { state: { returnTo: '/profile', isExplicitEdit: true } });
  };

  const fetchTemplatesMethod = useStore((store) => store.fetchTemplates);
  const deleteTemplateMethod = useStore((store) => store.deleteTemplate);
  const setTemplate = useStore((store) => store.setTemplate);
  const setSelectedSlotId = useStore((store) => store.setSelectedSlotId);
  const showToast = useStore((store) => store.showToast);

  const loadTemplateToEditor = (template) => {
    if (!template) return;
    const normalized = normalizeTemplate(template);
    setTemplate(normalized);
    setSelectedSlotId(normalized.slots?.[0]?.id || null);
    navigate('/editor', { state: { returnTo: '/profile?tab=strips', isExplicitEdit: true } });
  };

  const startBoothSession = (template) => {
    if (!template) return;
    const normalized = normalizeTemplate(template);
    setTemplate(normalized);
    setSelectedSlotId(normalized.slots?.[0]?.id || null);
    navigate(`/booth/${normalized.id}`, { state: { returnTo: '/profile?tab=strips' } });
  };

  const handleDeleteTemplate = (templateId, event) => {
    event.stopPropagation();
    setStripToDelete(templateId);
  };

  const confirmDeleteStrip = async () => {
    if (!stripToDelete) return;
    const res = await deleteTemplateMethod(stripToDelete, user?.id);
    if (res.success) {
      setDeleteStatus('Strip deleted successfully.');
      setTimeout(() => setDeleteStatus(null), 3000);
      // re-fetch strips
      const response = await fetchTemplatesMethod(user?.id);
      if (response.success) setUserStrips(response.data);
      if (selectedStrip && selectedStrip.id === stripToDelete) {
        setSelectedStrip(null);
      }
    } else {
      showToast(res.error || 'Failed to delete template', 'error');
    }
    setStripToDelete(null);
  };

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setEmail(user.email || '');

      // Fetch user's strips and analytics
      const fetchStrips = async () => {
        setIsLoadingStrips(true);
        try {
          // Keep old fetch for the 'strips' tab, but also fetch new analytics
          const response = await fetchTemplatesMethod(user.id);
          if (response.success) {
            setUserStrips(response.data);
          }
          const analytics = await fetchCreatorAnalytics(user.id);
          if (analytics) {
            setCreatorAnalytics(analytics);
          }
        } catch (error) {
          console.error("Failed to fetch strips", error);
        } finally {
          setIsLoadingStrips(false);
        }
      };

      fetchStrips();
    }
  }, [user, fetchTemplatesMethod, fetchCreatorAnalytics]);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setIsUpdatingProfile(true);
    setProfileStatus(null);

    const result = await updateProfile({ name, email });

    setIsUpdatingProfile(false);
    if (result.success) {
      setProfileStatus({ type: 'success', message: 'Profile updated successfully.' });
      setTimeout(() => setProfileStatus(null), 3000);
    } else {
      setProfileStatus({ type: 'error', message: result.error });
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();

    if (newPassword !== confirmPassword) {
      setPasswordStatus({ type: 'error', message: 'New passwords do not match.' });
      return;
    }

    setIsUpdatingPassword(true);
    setPasswordStatus(null);

    const result = await updatePassword({
      current_password: currentPassword,
      password: newPassword,
      password_confirmation: confirmPassword
    });

    setIsUpdatingPassword(false);
    if (result.success) {
      setPasswordStatus({ type: 'success', message: 'Password updated successfully.' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setPasswordStatus(null), 3000);
    } else {
      setPasswordStatus({ type: 'error', message: result.error });
    }
  };

  const totalStrips = creatorAnalytics?.totalTemplates || 0;
  const totalUses = creatorAnalytics?.totalUses || 0;
  const totalLikes = creatorAnalytics?.totalLikes || 0;
  const dashboardTimeline = creatorAnalytics?.timeline || [];

  const dashboardTemplates = useMemo(() => {
    const templates = creatorAnalytics?.templates || [];
    return templates.map((strip) => {
      const norm = normalizeTemplate(strip);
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
        ...strip,
        processedFormat: format,
        processedSlotsCount: norm?.slots?.length || 0,
      };
    });
  }, [creatorAnalytics?.templates]);



  const renderLegalPane = () => (
    <motion.div
      key="legal"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="profile-page profile-settings-page"
      style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}
    >
      <HigSettingsPane>
        <HigSettingsHeader
          icon={<FileText size={20} />}
          title={t('settingsTabs.legal')}
          subtitle={t('settingsTabs.legalDesc')}
        />
        <HigSettingsSection title={t('info.legalTitle')} footer={t('settingsTabs.legalDesc')}>
          {LEGAL_DOCS.map((doc) => (
            <HigSettingsRow key={doc.id} label={t(doc.labelKey)} description={t(doc.descKey)}>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => navigate(legalPath(doc.id, i18n.language))}
              >
                {t('info.openBtn')}
              </Button>
            </HigSettingsRow>
          ))}
        </HigSettingsSection>
      </HigSettingsPane>
    </motion.div>
  );

  const renderContent = () => {

    if (activeTab === 'profile') {
      return (
        <motion.div
          key="profile"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          style={{ width: '100%', display: 'flex', flexDirection: 'column' }}
        >
          {/* Hero Section */}
          <ProfileTabHeader 
            title={t('profile.creatorDashboard')}
            subtitle={t('profile.creatorSubtitle', { name: user?.name || t('profile.yourAccount') })} 
          />

          <div style={{ width: '100%' }}>

            {/* Dashboard Bento Section */}
            <div className="profile-dashboard-bento" style={{
              display: 'grid',
              gridTemplateColumns: '1fr 2fr',
              gap: '24px',
              marginBottom: '32px'
            }}>
              {/* Left Column: KPIs */}
              <DashboardKPIs 
                totalStrips={totalStrips}
                totalLikes={totalLikes}
                totalUses={totalUses}
              />

              {/* Right Column: Chart */}
              <DashboardChart timeline={dashboardTimeline} />
            </div>

            <DashboardTemplates 
              templates={dashboardTemplates} 
              sortField={dashboardSortField}
              onSortChange={setDashboardSortField}
              onSelectTemplate={setSelectedStrip}
            />
          </div>
        </motion.div>
      );
    }

    if (activeTab === 'strips') {

      const processedStrips = userStrips.map((strip) => {
        const norm = normalizeTemplate(strip);
        let format = 'Grid';
        if (norm?.type) {
          format = norm.type.charAt(0).toUpperCase() + norm.type.slice(1);
        } else if (norm?.width && norm?.height) {
          const ratio = norm.width / norm.height;
          if (ratio < 0.5) format = 'Strip';
          else if (ratio > 1.2) format = 'Landscape';
          else format = 'Grid';
        }
        const slotsCount = norm?.slots?.length || 0;
        return { ...strip, processedFormat: format, processedSlotsCount: slotsCount };
      });

      const filteredStrips = processedStrips.filter(strip => {
        const matchesSearch = strip.name.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesFormat = filterFormat === 'all' || strip.processedFormat.toLowerCase() === filterFormat.toLowerCase();

        let matchesSlots = true;
        if (filterSlots !== 'all') {
          const count = strip.processedSlotsCount;
          if (filterSlots === '1-2') matchesSlots = count >= 1 && count <= 2;
          else if (filterSlots === '3') matchesSlots = count === 3;
          else if (filterSlots === '4') matchesSlots = count === 4;
          else if (filterSlots === '5+') matchesSlots = count >= 5;
        }
        return matchesSearch && matchesFormat && matchesSlots;
      });

      const totalPages = Math.max(1, Math.ceil(filteredStrips.length / itemsPerPage));
      // Ensure currentPage is within valid range after filtering
      const validCurrentPage = Math.min(currentPage, totalPages);
      if (validCurrentPage !== currentPage && validCurrentPage > 0) {
        setCurrentPage(validCurrentPage);
      }

      const paginatedStrips = filteredStrips.slice((validCurrentPage - 1) * itemsPerPage, validCurrentPage * itemsPerPage);

      return (
        <motion.div
          key="strips"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          style={{ width: '100%', display: 'flex', flexDirection: 'column' }}
        >
          <ProfileTabHeader 
            title={t('profile.myStrips')}
            subtitle={t('profile.stripsCreated', { count: userStrips.length })}
            actions={
              isMobilePortrait ? null : (
                <Button variant="primary" onClick={() => setIsWizardOpen(true)} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Plus size={16} /> Create New Strip
                </Button>
              )
            }
          />
          {/* Your Strips Area */}
          <div>

            {deleteStatus && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                style={{ position: 'fixed', bottom: '24px', right: '24px', background: '#10b981', color: '#fff', padding: '12px 24px', borderRadius: '8px', zIndex: 9999, boxShadow: '0 4px 12px rgba(0,0,0,0.15)', fontWeight: 600 }}
              >
                {deleteStatus}
              </motion.div>
            )}

            {isLoadingStrips ? (
              <div className="profile-empty-card" style={{ padding: '32px' }}>Loading your strips...</div>
            ) : userStrips.length > 0 ? (
              <div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginBottom: '16px', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', background: 'var(--code-bg)', borderRadius: '8px', padding: '6px 12px', flex: '1', minWidth: '200px', maxWidth: '300px', gap: '8px' }}>
                    <Search size={14} style={{ color: 'var(--muted)', filter: 'drop-shadow(0 1px 0 rgba(255,255,255,0.8))' }} />
                    <input
                      type="text"
                      placeholder={t('profile.searchStrips')}
                      value={searchQuery}
                      onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                      style={{ border: 'none', background: 'transparent', outline: 'none', color: 'var(--ink)', fontSize: '13px', width: '100%', textShadow: '0 1px 0 rgba(255,255,255,0.8)' }}
                    />
                    {searchQuery && <X size={14} style={{ cursor: 'pointer', color: 'var(--muted)' }} onClick={() => { setSearchQuery(''); setCurrentPage(1); }} />}
                  </div>

                    <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Filter size={14} style={{ color: 'var(--muted)' }} />
                      <Select
                        value={filterFormat}
                        onChange={(e) => { setFilterFormat(e.target.value); setCurrentPage(1); }}
                      >
                        <option value="all">All Formats</option>
                        <option value="strip">Strip</option>
                        <option value="landscape">Landscape</option>
                        <option value="grid">Grid</option>
                      </Select>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Select
                        value={filterSlots}
                        onChange={(e) => { setFilterSlots(e.target.value); setCurrentPage(1); }}
                      >
                        <option value="all">All Slots</option>
                        <option value="1-2">1-2 Slots</option>
                        <option value="3">3 Slots</option>
                        <option value="4">4 Slots</option>
                        <option value="5+">5+ Slots</option>
                      </Select>
                    </div>
                  </div>
                </div>

                {filteredStrips.length === 0 ? (
                  <div className="profile-empty-card" style={{ padding: '48px 24px', textAlign: 'center', color: 'var(--muted)', background: 'var(--panel)', borderRadius: '8px', border: '1px solid var(--line)' }}>
                    No strips match your search or filters.
                  </div>
                ) : (
                  <>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead style={{ width: '80px' }}>Preview</TableHead>
                          <TableHead>Name</TableHead>
                          <TableHead>Format</TableHead>
                          <TableHead>Slots</TableHead>
                          <TableHead>Created</TableHead>
                          <TableHead style={{ textAlign: 'right' }}>Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {paginatedStrips.map((strip) => {
                          return (
                            <TableRow
                              key={strip.id}
                              onClick={() => setSelectedStrip(strip)}
                              interactive={true}
                            >
                              <TableCell>
                                <div style={{ width: '60px', height: '80px', background: 'var(--bg)', borderRadius: '4px', overflow: 'hidden', border: '1px solid var(--line)' }}>
                                  <TemplateThumbnail template={strip} />
                                </div>
                              </TableCell>
                              <TableCell style={{ fontWeight: '600', color: 'var(--ink)' }}>{strip.name}</TableCell>
                              <TableCell>
                                {strip.processedFormat && (
                                  <span className="catalog-badge" style={{ fontSize: '10px', padding: '2px 6px', background: 'var(--accent-bg)', color: 'var(--accent)', borderRadius: '4px', fontWeight: 700 }}>
                                    {strip.processedFormat}
                                  </span>
                                )}
                              </TableCell>
                              <TableCell style={{ color: 'var(--muted)', fontSize: '14px' }}>
                                {strip.processedSlotsCount}
                              </TableCell>
                              <TableCell style={{ color: 'var(--muted)', fontSize: '14px' }}>
                                {new Date(strip.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
                              </TableCell>
                              <TableCell style={{ textAlign: 'right' }}>
                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                                  <Button
                                    variant="ghost"
                                    onClick={(e) => { e.stopPropagation(); loadTemplateToEditor(strip); }}
                                    style={{ padding: '6px' }}
                                    title={t('profile.editStrip')}
                                  >
                                    <Edit2 size={16} />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    onClick={(e) => handleDeleteTemplate(strip.id, e)}
                                    style={{ padding: '6px', color: '#ef4444' }}
                                    title={t('profile.deleteStrip')}
                                  >
                                    <Trash2 size={16} />
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '16px', flexWrap: 'wrap', gap: '16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '12px', color: 'var(--muted)' }}>Rows per page:</span>
                        <Select
                          value={itemsPerPage}
                          onChange={(e) => { setItemsPerPage(Number(e.target.value)); setCurrentPage(1); }}
                        >
                          <option value={5}>5</option>
                          <option value={10}>10</option>
                          <option value={25}>25</option>
                          <option value={50}>50</option>
                        </Select>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <span style={{ fontSize: '12px', color: 'var(--muted)' }}>
                          Showing {(validCurrentPage - 1) * itemsPerPage + 1} to {Math.min(validCurrentPage * itemsPerPage, filteredStrips.length)} of {filteredStrips.length}
                        </span>

                        <div style={{ display: 'flex', gap: '4px' }}>
                          <button
                            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                            disabled={validCurrentPage === 1}
                            style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid var(--border)', background: validCurrentPage === 1 ? 'var(--bg)' : 'linear-gradient(180deg, var(--bg) 0%, var(--border) 100%)', boxShadow: validCurrentPage === 1 ? 'none' : '0 1px 2px rgba(0,0,0,0.05), inset 0 1px 0 rgba(255,255,255,0.4)', color: validCurrentPage === 1 ? 'var(--muted)' : 'var(--ink)', cursor: validCurrentPage === 1 ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', opacity: validCurrentPage === 1 ? 0.5 : 1 }}
                          >
                            <ChevronLeft size={16} style={{ filter: validCurrentPage === 1 ? 'none' : 'drop-shadow(0 1px 0 rgba(255,255,255,0.8))' }} />
                          </button>
                          <button
                            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                            disabled={validCurrentPage === totalPages}
                            style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid var(--border)', background: validCurrentPage === totalPages ? 'var(--bg)' : 'linear-gradient(180deg, var(--bg) 0%, var(--border) 100%)', boxShadow: validCurrentPage === totalPages ? 'none' : '0 1px 2px rgba(0,0,0,0.05), inset 0 1px 0 rgba(255,255,255,0.4)', color: validCurrentPage === totalPages ? 'var(--muted)' : 'var(--ink)', cursor: validCurrentPage === totalPages ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', opacity: validCurrentPage === totalPages ? 0.5 : 1 }}
                          >
                            <ChevronRight size={16} style={{ filter: validCurrentPage === totalPages ? 'none' : 'drop-shadow(0 1px 0 rgba(255,255,255,0.8))' }} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="profile-empty-state">
                <div className="profile-empty-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', width: '100%' }}>
                  <ImageIcon size={48} opacity={0.3} style={{ color: 'var(--muted)' }} />
                  <div className="profile-empty-title">No strips yet</div>
                  <div className="profile-empty-copy">
                    Your saved photo strips will appear here. Start creating beautiful memories in the editor!
                  </div>
                  <Button variant="primary" style={{ marginTop: '24px' }} onClick={() => setIsWizardOpen(true)}>
                    Go to Editor
                  </Button>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      );
    }

    if (activeTab === 'settings') {
      return (
        <motion.div
          key="settings"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          style={{ width: '100%', display: 'flex', flexDirection: 'column' }}
        >
          <ProfileTabHeader 
            title={t('profile.accountSettings')}
            subtitle={t('profile.accountSubtitle')} 
          />
          <Card style={{ marginBottom: '32px' }}>
            <CardHeader>
              <CardTitle>
                <User size={18} style={{ color: 'var(--accent)' }} /> Profile Information
              </CardTitle>
              <CardDescription>
                Update your account's profile information and email address.
              </CardDescription>
            </CardHeader>

            <CardContent>
              {profileStatus && (
                <div className={`profile-status-message ${profileStatus.type}`}>
                  {profileStatus.message}
                </div>
              )}

              <form onSubmit={handleProfileSubmit} className="profile-settings-form">
                <div className="profile-field">
                  <Label>Name</Label>
                  <Input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
                <div className="profile-field">
                  <Label>Email</Label>
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="profile-form-actions">
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={isUpdatingProfile}
                  >
                    {isUpdatingProfile ? 'Saving...' : 'Save Changes'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>
                <Key size={20} style={{ color: 'var(--accent)' }} /> Update Password
              </CardTitle>
              <CardDescription>
                Ensure your account is using a long, random password to stay secure.
              </CardDescription>
            </CardHeader>

            <CardContent>
              {passwordStatus && (
                <div className={`profile-status-message ${passwordStatus.type}`}>
                  {passwordStatus.message}
                </div>
              )}

              <form onSubmit={handlePasswordSubmit} className="profile-settings-form">
                <div className="profile-field">
                  <Label>Current Password</Label>
                  <Input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                  />
                </div>
                <div className="profile-field">
                  <Label>New Password</Label>
                  <Input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                </div>
                <div className="profile-field">
                  <Label>Confirm Password</Label>
                  <Input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </div>
                <div className="profile-form-actions">
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={isUpdatingPassword}
                  >
                    {isUpdatingPassword ? 'Updating...' : 'Update Password'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </motion.div>
      );
    }

    if (activeTab === 'legal' || settingsSubTab === 'legal') {
      return renderLegalPane();
    }

    if (activeTab === 'printer' && isElectron()) {
      if (!isSettingsUnlocked) {
        return null;
      }

      return (
        <motion.div
          key="printer"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          className="profile-page profile-settings-page"
          style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}
        >
          {/* Compact screen pill bar (visible when sidebar collapses <= 820px) */}
          <div className="hig-mobile-tabs" role="tablist" aria-label="Settings sections">
            {settingsCategories.map((tab) => {
              const Icon = tab.icon;
              const isActive = settingsSubTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`hig-mobile-tab-btn ${isActive ? 'is-active' : ''}`}
                  onClick={() => selectSettingsSubTab(tab.id)}
                >
                  <Icon size={15} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {settingsSubTab === 'hardware' && (
          <HigSettingsPane>
            <HigSettingsHeader
              icon={<Printer size={20} />}
              title={t('settingsTabs.hardware')}
            />

            <HigSettingsSection
              title={t('settingsTabs.printerTitle')}
              footer={t('settingsTabs.printerDesc')}
            >
              <HigSettingsRow
                label={t('settingsTabs.enableAutoPrint')}
                htmlFor="printer-enabled"
              >
                <HigSwitch
                  id="printer-enabled"
                  checked={printerSettings?.enabled || false}
                  onChange={(checked) => setPrinterSettings({ ...printerSettings, enabled: checked })}
                />
              </HigSettingsRow>

              {printerSettings?.enabled && (
                <HigSettingsRow label={t('settingsTabs.selectPrinter')}>
                  <div className="hig-row-control--compact">
                    <Select
                      value={printerSettings?.deviceName || ''}
                      onChange={(e) => setPrinterSettings({ ...printerSettings, deviceName: e.target.value })}
                      style={{ width: '100%' }}
                    >
                      <option value="">-- Select a Printer --</option>
                      {availablePrinters.map((printer) => (
                        <option key={printer.name} value={printer.name}>
                          {printer.name} {printer.isDefault ? '(Default)' : ''}
                        </option>
                      ))}
                    </Select>
                  </div>
                </HigSettingsRow>
              )}

              {printerSettings?.enabled && printerSettings?.deviceName && (
                <HigSettingsRow
                  label={t('settingsTabs.driverOptions')}
                  stacked
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%' }}>
                    {Object.keys(printerSettings?.optionsByPrinter?.[printerSettings.deviceName] || {}).length > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={handleResetPrinterOptions}
                        >
                          {t('profile.resetDefaults')}
                        </Button>
                      </div>
                    )}
                    {isLoadingPrinterOptions ? (
                      <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                        {t('settingsTabs.loadingOptions')}
                      </div>
                    ) : printerOptionsList.length > 0 ? (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: '12px' }}>
                        {printerOptionsList.map((opt) => {
                          const currentValue =
                            printerSettings?.optionsByPrinter?.[printerSettings.deviceName]?.[opt.key] || '';
                          const defaultChoice = opt.choices.find((c) => c.value === opt.defaultValue);
                          const defaultLabel = defaultChoice ? defaultChoice.label : opt.defaultValue;
                          return (
                            <div className="profile-field" key={opt.key} style={{ marginBottom: 0, minWidth: 0 }}>
                              <Label htmlFor={`printer-opt-${opt.key}`}>{opt.label}</Label>
                              <Select
                                id={`printer-opt-${opt.key}`}
                                value={currentValue}
                                onChange={(e) => handlePrinterOptionChange(opt.key, e.target.value)}
                                style={{ width: '100%', minWidth: 0, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis' }}
                              >
                                <option value="">
                                  {defaultLabel ? `Default (${defaultLabel})` : 'Printer Default'}
                                </option>
                                {opt.choices.map((choice) => (
                                  <option key={choice.value} value={choice.value}>
                                    {choice.label}
                                  </option>
                                ))}
                              </Select>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                        {t('settingsTabs.noDriverOptions')}
                      </div>
                    )}
                  </div>
                </HigSettingsRow>
              )}

              <HigSettingsRow label={t('settingsTabs.testPrint')}>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleTestPrint}
                  disabled={isTestingPrint}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <Printer size={14} />
                  {isTestingPrint ? t('settingsTabs.testingPrint') : t('settingsTabs.testPrint')}
                </Button>
              </HigSettingsRow>

              <HigSettingsRow
                label={t('settingsTabs.printCounter')}
                description={t('settingsTabs.printCounterDesc')}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                    {t('settingsTabs.printCounterSheets', { count: printCount })}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowResetPrintCount(true)}
                    disabled={printCount === 0}
                  >
                    {t('settingsTabs.printCounterReset')}
                  </Button>
                </div>
              </HigSettingsRow>
            </HigSettingsSection>

            <HigSettingsSection
              title={t('settingsTabs.cameraTitle')}
              footer={t('settingsTabs.cameraDesc')}
            >
              <HigSettingsRow
                label={t('settingsTabs.selectCamera')}
                htmlFor="default-camera-select"
                description={
                  availableCameras.length > 0 && availableCameras.every((cam) => !cam.label)
                    ? t('settingsTabs.cameraPermissionHint')
                    : undefined
                }
              >
                <div className="hig-row-control--compact">
                  <Select
                    id="default-camera-select"
                    value={cameraSettings?.deviceId || ''}
                    onChange={(e) => {
                      const deviceId = e.target.value;
                      const matched = availableCameras.find((cam) => cam.deviceId === deviceId);
                      if (isTestingCamera) stopCameraTest();
                      setCameraTestError('');
                      setCameraSettings({
                        deviceId,
                        deviceLabel: matched?.label || ''
                      });
                    }}
                    style={{ width: '100%' }}
                  >
                    <option value="">{t('settingsTabs.systemDefaultCam')}</option>
                    {cameraSettings?.deviceId &&
                      !availableCameras.some((cam) => cam.deviceId === cameraSettings.deviceId) && (
                        <option value={cameraSettings.deviceId}>
                          {cameraSettings.deviceLabel || 'Saved Camera'} (Unavailable)
                        </option>
                      )}
                    {availableCameras.map((cam, index) => (
                      <option key={cam.deviceId || index} value={cam.deviceId}>
                        {cam.label || `Camera ${index + 1}`}
                      </option>
                    ))}
                  </Select>
                </div>
              </HigSettingsRow>

              <HigSettingsRow
                label={t('settingsTabs.testCamera')}
                description={cameraTestError ? <span style={{ color: '#dc2626' }}>{cameraTestError}</span> : undefined}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => loadAvailableCameras(true)}
                    disabled={isLoadingCameras}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    <RefreshCw size={14} />
                    {isLoadingCameras ? t('settingsTabs.refreshing') : t('settingsTabs.refreshCameras')}
                  </Button>
                  <Button
                    variant={isTestingCamera ? 'danger' : 'secondary'}
                    size="sm"
                    onClick={handleToggleCameraTest}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    <Camera size={14} />
                    {isTestingCamera ? t('settingsTabs.stopCameraTest') : t('settingsTabs.testCamera')}
                  </Button>
                </div>
              </HigSettingsRow>

              {isTestingCamera && (
                <HigSettingsRow stacked>
                  <div
                    style={{
                      borderRadius: '10px',
                      overflow: 'hidden',
                      border: '1px solid var(--border)',
                      background: '#0f172a',
                      maxWidth: '480px',
                      aspectRatio: '16 / 9'
                    }}
                  >
                    <video
                      ref={cameraTestVideoRef}
                      autoPlay
                      playsInline
                      muted
                      style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)', display: 'block' }}
                    />
                  </div>
                </HigSettingsRow>
              )}
            </HigSettingsSection>

            <HigSettingsSection
              title={t('settingsTabs.exportTitle')}
              action={
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setExportSettings({ ...DEFAULT_EXPORT_SETTINGS })}
                >
                  {t('profile.resetDefaults')}
                </Button>
              }
              footer={exportSettings?.includeBleed ? t('profile.bleedLongHint') : t('settingsTabs.exportDesc')}
            >
              <HigSettingsRow label="Format" htmlFor="export-default-format">
                <div className="hig-row-control--compact">
                  <Select
                    id="export-default-format"
                    value={exportSettings?.format || 'png'}
                    onChange={(e) => setExportSettings({ ...exportSettings, format: e.target.value })}
                    style={{ width: '100%' }}
                  >
                    <option value="png">PNG</option>
                    <option value="jpeg">JPEG</option>
                  </Select>
                </div>
              </HigSettingsRow>

              <HigSettingsRow label="Quality (PPI)" htmlFor="export-default-ppi">
                <div className="hig-row-control--compact">
                  <Select
                    id="export-default-ppi"
                    value={exportSettings?.ppi || 300}
                    onChange={(e) => setExportSettings({ ...exportSettings, ppi: Number(e.target.value) })}
                    style={{ width: '100%' }}
                  >
                    <option value={150}>150 PPI</option>
                    <option value={300}>300 PPI</option>
                    <option value={600}>600 PPI</option>
                  </Select>
                </div>
              </HigSettingsRow>

              <HigSettingsRow label="Color Mode" htmlFor="export-default-colormode">
                <div className="hig-row-control--compact">
                  <Select
                    id="export-default-colormode"
                    value={exportSettings?.colorMode || 'rgb'}
                    onChange={(e) => setExportSettings({ ...exportSettings, colorMode: e.target.value })}
                    style={{ width: '100%' }}
                  >
                    <option value="rgb">RGB (Digital)</option>
                    <option value="cmyk">CMYK (Print)</option>
                  </Select>
                </div>
              </HigSettingsRow>

              <HigSettingsRow
                label="Include Print Bleed by Default"
                htmlFor="export-default-bleed-enabled"
              >
                <HigSwitch
                  id="export-default-bleed-enabled"
                  checked={Boolean(exportSettings?.includeBleed)}
                  onChange={(checked) => setExportSettings({ ...exportSettings, includeBleed: checked })}
                />
              </HigSettingsRow>

              {exportSettings?.includeBleed && (
                <>
                  <HigSettingsRow label={t('preview.bleedMm')} htmlFor="export-default-bleed-mm">
                    <div className="hig-row-control--number">
                      <Input
                        id="export-default-bleed-mm"
                        type="number"
                        min="0"
                        max="25"
                        step="0.5"
                        value={exportSettings?.bleed ?? 2}
                        onChange={(e) => setExportSettings({ ...exportSettings, bleed: Math.max(0, Number(e.target.value) || 0) })}
                      />
                    </div>
                  </HigSettingsRow>
                  <HigSettingsRow label={t('preview.bleedColor')} htmlFor="export-default-bleed-color">
                    <div className="hig-row-control--color">
                      <input
                        id="export-default-bleed-color"
                        type="color"
                        className="hig-color-swatch"
                        value={exportSettings?.bleedColor || '#ffffff'}
                        onChange={(e) => setExportSettings({ ...exportSettings, bleedColor: e.target.value })}
                      />
                      <Input
                        type="text"
                        value={exportSettings?.bleedColor || '#ffffff'}
                        onChange={(e) => setExportSettings({ ...exportSettings, bleedColor: e.target.value })}
                        style={{ flex: 1, minWidth: 0 }}
                      />
                    </div>
                  </HigSettingsRow>
                </>
              )}
            </HigSettingsSection>

          </HigSettingsPane>
          )}

          {settingsSubTab === 'updates' && (
          <HigSettingsPane>
            <HigSettingsHeader
              icon={<Download size={20} />}
              title={t('update.paneTitle')}
            />

            <HigSettingsSection
              title={t('update.checkSectionTitle')}
              footer={t('update.settingsDesc')}
            >
              <HigSettingsRow
                label={t('update.checkButton')}
                description={t('update.currentVersion', { version: packageJson.version })}
              >
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => window.dispatchEvent(new Event('ibooth:check-update'))}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <RefreshCw size={14} />
                  {t('update.checkButton')}
                </Button>
              </HigSettingsRow>
            </HigSettingsSection>

            <HigSettingsSection
              title={t('update.changelogTitle')}
              footer={t('update.changelogDesc')}
            >
              {selectedChangelog ? (
                <>
                  <HigSettingsRow label={t('update.versionLabel')} htmlFor="settings-changelog-version">
                    <Select
                      value={selectedChangelog.key}
                      onChange={(e) => setSelectedChangelogKey(e.target.value)}
                    >
                      {changelogReleases.map((release) => (
                        <option key={release.key} value={release.key}>{release.label}</option>
                      ))}
                    </Select>
                  </HigSettingsRow>
                  <div style={{ padding: '16px 18px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px', flexWrap: 'wrap' }}>
                      <h4 style={{ margin: 0, fontSize: '15px', fontWeight: 600 }}>
                        {selectedChangelog.version}{selectedChangelog.title && selectedChangelog.title !== selectedChangelog.version ? ` — ${selectedChangelog.title}` : ''}
                      </h4>
                      {selectedChangelog.date && (
                        <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{selectedChangelog.date}</span>
                      )}
                    </div>
                    {selectedChangelog.items.length > 0 && (
                      <ul style={{ margin: '10px 0 0', paddingLeft: '20px', fontSize: '13px', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
                        {selectedChangelog.items.map((item, index) => (
                          <li key={index}>{item}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </>
              ) : (
                <div style={{ padding: '16px', fontSize: '13px', color: 'var(--text-secondary)' }}>
                  {t('update.noChangelog')}
                </div>
              )}
            </HigSettingsSection>
          </HigSettingsPane>
          )}

          {settingsSubTab === 'security' && (
          <HigSettingsPane>
            <HigSettingsHeader
              icon={<Key size={20} />}
              title={t('settingsTabs.security')}
            />

            <form onSubmit={handleChangePinSubmit}>
              <HigSettingsSection
                title={t('profile.pinLockTitle')}
                footer={hasPinConfigured ? t('profile.pinLockDesc') : t('profile.pinLockOffDesc')}
              >
                <HigSettingsRow
                  label={t('profile.enablePin')}
                  description={t('profile.enablePinDesc')}
                  htmlFor="settings-pin-enabled"
                >
                  <HigSwitch
                    id="settings-pin-enabled"
                    checked={hasPinConfigured}
                    onChange={handleTogglePin}
                    disabled={isChangingPin}
                  />
                </HigSettingsRow>

                {hasPinConfigured && (
                <>
                <HigSettingsRow label={t('profile.currentPin')} htmlFor="settings-pin-current">
                  <div className="hig-row-control--compact">
                    <Input
                      id="settings-pin-current"
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={8}
                      placeholder={t('profile.enterCurrentPin')}
                      value={currentPin}
                      onChange={(e) => {
                        setCurrentPin(e.target.value.replace(/\D/g, ''));
                        if (changePinStatus) setChangePinStatus(null);
                      }}
                    />
                  </div>
                </HigSettingsRow>

                <HigSettingsRow label={t('profile.newPin')} htmlFor="settings-pin-new">
                  <div className="hig-row-control--compact">
                    <Input
                      id="settings-pin-new"
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={8}
                      placeholder={t('profile.enterNewPin')}
                      value={newPin}
                      onChange={(e) => {
                        setNewPin(e.target.value.replace(/\D/g, ''));
                        if (changePinStatus) setChangePinStatus(null);
                      }}
                    />
                  </div>
                </HigSettingsRow>

                <HigSettingsRow label={t('profile.confirmNewPin')} htmlFor="settings-pin-confirm">
                  <div className="hig-row-control--compact">
                    <Input
                      id="settings-pin-confirm"
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={8}
                      placeholder={t('profile.reenterNewPin')}
                      value={confirmNewPin}
                      onChange={(e) => {
                        setConfirmNewPin(e.target.value.replace(/\D/g, ''));
                        if (changePinStatus) setChangePinStatus(null);
                      }}
                    />
                  </div>
                </HigSettingsRow>

                {changePinStatus && (
                  <HigSettingsRow stacked>
                    <div className={`status-banner ${changePinStatus.type}`}>
                      {changePinStatus.message}
                    </div>
                  </HigSettingsRow>
                )}

                <HigSettingsRow>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', width: '100%' }}>
                    <Button type="button" variant="secondary" onClick={handleLockSettings}>
                      <Lock size={14} style={{ marginRight: '6px' }} /> {t('profile.lockNow')}
                    </Button>
                    <Button type="submit" variant="primary" disabled={isChangingPin || !currentPin || newPin.length < 4}>
                      {isChangingPin ? 'Updating...' : 'Change PIN'}
                    </Button>
                  </div>
                </HigSettingsRow>
                </>
                )}
              </HigSettingsSection>
            </form>
          </HigSettingsPane>
          )}

          {settingsSubTab === 'legal' && renderLegalPane()}
        </motion.div>
      );
    }

    if (activeTab === 'legal') {
      return renderLegalPane();
    }
  };

  return (
    <AppShell
      title={isElectronLocal ? t('common.settings') : t('profile.myAccount')}
      showBackButton={true}
      onBack={() => navigate('/')}
      menu={menu}
      statusBar={<button onClick={() => setShowAboutModal(true)} style={{ background: 'transparent', border: 'none', color: 'inherit', padding: 0, cursor: 'pointer', boxShadow: 'none', minHeight: 'auto', minWidth: 'auto', fontFamily: 'inherit', fontSize: 'inherit' }}>iBooth v{packageJson.version}</button>}
      statusBarRight={<div>Part of <a href="https://arwndoprtma.space" target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'none' }}>arwndoprtma.space</a></div>}
    >
      <main className={`editor-layout profile-layout ${isElectron() ? 'hig-settings-split' : ''}`}>
        <Sidebar className={isElectron() ? 'hig-settings-sidebar' : ''}>
          <SidebarHeader
            title={isElectronLocal ? t('common.settings') : t('profile.myAccount')}
            description={isElectronLocal ? t('profile.settingsDescLocal') : t('profile.myAccountDesc')}
          />
          {!isElectronLocal ? (
            <>
              <SidebarGroup title={t('profile.groupAccount')}>
                <SidebarItem
                  icon={<User size={isElectron() ? 20 : 16} />}
                  title={t('profile.creatorDashboard')}
                  description={t('profile.creatorDesc')}
                  size={isElectron() ? 'lg' : 'default'}
                  active={activeTab === 'profile'}
                  onClick={() => selectProfileTab('profile')}
                />
                <hr style={{ width: '100%', border: 'none', borderTop: '1px solid var(--line)', margin: '4px 0' }} />
                <SidebarItem
                  icon={<ImageIcon size={isElectron() ? 20 : 16} />}
                  title={t('profile.myStrips')}
                  description={t('profile.myStripsDesc')}
                  size={isElectron() ? 'lg' : 'default'}
                  active={activeTab === 'strips'}
                  onClick={() => selectProfileTab('strips')}
                />
                <hr style={{ width: '100%', border: 'none', borderTop: '1px solid var(--line)', margin: '4px 0' }} />
                <SidebarItem
                  icon={<Shield size={isElectron() ? 20 : 16} />}
                  title={t('profile.accountSettings')}
                  description={t('profile.accountSettingsDesc')}
                  size={isElectron() ? 'lg' : 'default'}
                  active={activeTab === 'settings'}
                  onClick={() => selectProfileTab('settings')}
                />
              </SidebarGroup>
              {!isElectron() && (
                <SidebarGroup title={t('profile.groupLegal')}>
                  {LEGAL_DOCS.map((doc) => (
                    <SidebarItem
                      key={doc.id}
                      icon={<FileText size={16} />}
                      title={t(doc.labelKey)}
                      onClick={() => navigate(legalPath(doc.id, i18n.language))}
                    />
                  ))}
                </SidebarGroup>
              )}
              {isElectron() && (
                <SidebarGroup title={t('common.settings')}>
                  {settingsCategories.map((cat) => {
                    const Icon = cat.icon;
                    return (
                      <SidebarItem
                        key={cat.id}
                        icon={<Icon size={20} />}
                        title={cat.label}
                        size="lg"
                        active={cat.id === 'legal' ? activeTab === 'legal' : activeTab === 'printer' && settingsSubTab === cat.id}
                        onClick={() => selectSettingsSubTab(cat.id)}
                      />
                    );
                  })}
                </SidebarGroup>
              )}
            </>
          ) : (
            <SidebarGroup title={t('profile.groupSettings')}>
              {settingsCategories.map((cat) => {
                const Icon = cat.icon;
                return (
                  <SidebarItem
                    key={cat.id}
                    icon={<Icon size={20} />}
                    title={cat.label}
                    size="lg"
                    active={cat.id === 'legal' ? activeTab === 'legal' : activeTab === 'printer' && settingsSubTab === cat.id}
                    onClick={() => selectSettingsSubTab(cat.id)}
                  />
                );
              })}
            </SidebarGroup>
          )}
        </Sidebar>

        <section className="workspace catalog-workspace" style={{ padding: '32px', overflowY: 'auto', flex: 1, position: 'relative' }}>
          <AnimatePresence mode="wait">
            {renderContent()}
          </AnimatePresence>
        </section>
      </main>

      <TemplateDrawer
        template={selectedStrip}
        user={user}
        isAuthenticated={!!user}
        onClose={() => setSelectedStrip(null)}
        onStart={() => {
          startBoothSession(selectedStrip);
          setSelectedStrip(null);
        }}
        onEdit={() => {
          loadTemplateToEditor(selectedStrip);
          setSelectedStrip(null);
        }}
      />

      {showAboutModal && <AboutModal onClose={() => setShowAboutModal(false)} />}

      <Dialog
        isOpen={Boolean(stripToDelete)}
        onClose={() => setStripToDelete(null)}
        title={t('profile.deleteStripTitle')}
        size="sm"
        footer={
          <>
            <Button onClick={() => setStripToDelete(null)}>Cancel</Button>
            <Button variant="danger" onClick={confirmDeleteStrip}>Delete</Button>
          </>
        }
      >
        Are you sure you want to delete this strip? This action cannot be undone.
      </Dialog>
      <Dialog
        isOpen={showResetPrintCount}
        onClose={() => setShowResetPrintCount(false)}
        title={t('settingsTabs.printCounterResetTitle')}
        size="sm"
        footer={
          <>
            <Button onClick={() => setShowResetPrintCount(false)}>{t('common.cancel')}</Button>
            <Button variant="danger" onClick={handleResetPrintCount}>{t('settingsTabs.printCounterReset')}</Button>
          </>
        }
      >
        {t('settingsTabs.printCounterResetMessage', { count: printCount })}
      </Dialog>
      <TemplateCreationWizard
        isOpen={isWizardOpen}
        onClose={() => setIsWizardOpen(false)}
        onOpenAdvanced={handleOpenAdvanced}
      />

      <AnimatePresence>
        {activeTab === 'printer' && isElectron() && hasPinConfigured && !isSettingsUnlocked && (
          <PinLockOverlay
            key="unlock"
            mode="unlock"
            pinLength={getSettingsPinLength()}
            onVerify={handleVerifyPin}
            onCancel={() => {
              if (isElectronLocal) {
                navigate('/');
              } else {
                selectProfileTab('profile');
              }
            }}
          />
        )}
        {activeTab === 'printer' && isElectron() && isSettingsUnlocked && pinAction && (
          <PinLockOverlay
            key={pinAction}
            mode={pinAction}
            pinLength={getSettingsPinLength()}
            onVerify={handleDisablePin}
            onSetup={handleSetupPin}
            onCancel={() => setPinAction(null)}
          />
        )}
      </AnimatePresence>
    </AppShell>
  );
}

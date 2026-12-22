import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { AppShell } from '../components/AppShell';
import { useAuthStore } from '../store/authStore';
import { useStore, normalizeTemplate, getFirstKioskGate, getNextKioskGate } from '../core/useStore';
import { DEFAULT_EXPORT_SETTINGS, DEFAULT_KIOSK_SETTINGS } from '../core/constants.js';
import { User, Settings, Image as ImageIcon, Shield, Key, Search, X, ChevronLeft, ChevronRight, Filter, Edit2, Trash2, Plus, Layout, Camera, BarChart2, Printer, Lock, SlidersHorizontal, Home as HomeIcon, RefreshCw, Maximize2, Minimize2, Eye, Upload, Clock, FileText, QrCode, Palette, RotateCcw } from 'lucide-react';
import { isElectron } from '../core/platform.js';
import { getSettingsPinLength, hasSettingsPin, isValidPinFormat, recordSettingsPinLength, saveSettingsPin, verifySettingsPin } from '../core/settingsPin.js';
import { PinLockOverlay } from '../components/PinLockOverlay.jsx';
import { KioskWelcomeScreen } from '../components/KioskWelcomeScreen.jsx';
import { KioskTermsScreen } from '../components/KioskTermsScreen.jsx';
import { KioskPaymentScreen } from '../components/KioskPaymentScreen.jsx';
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
import packageJson from '../../package.json';


function ProfileTabHeader({ title, subtitle, backgroundImage = 'url(/mainsite_bg.jpg)', actions }) {
  return (
    <div style={{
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
  const { t } = useTranslation();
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
  const defaultTab = isElectronLocal
    ? 'printer'
    : (new URLSearchParams(location.search).get('tab') || 'profile');
  const [activeTab, setActiveTab] = useState(defaultTab);
  const [settingsSubTab, setSettingsSubTab] = useState('hardware');

  useEffect(() => {
    if (isElectronLocal) {
      setActiveTab('printer');
      return;
    }
    const tab = new URLSearchParams(location.search).get('tab');
    if (tab) {
      setActiveTab(tab);
    }
  }, [location.search, isElectronLocal]);

  // Settings PIN lock state (Electron only)
  const [hasPinConfigured, setHasPinConfigured] = useState(() => (isElectron() ? hasSettingsPin() : false));
  const [isSettingsUnlocked, setIsSettingsUnlocked] = useState(() => !isElectron());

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
    useStore.getState().showToast('Settings PIN created.', 'success');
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
  const kioskSettings = useStore((s) => s.kioskSettings);
  const setKioskSettings = useStore((s) => s.setKioskSettings);
  const isKioskActive = useStore((s) => s.isKioskActive);
  const isEditingDisabled = Boolean(isKioskActive && kioskSettings?.disableEditing);
  const exportSettings = useStore((s) => s.exportSettings);
  const setExportSettings = useStore((s) => s.setExportSettings);
  const [availablePrinters, setAvailablePrinters] = useState([]);
  const [availableCameras, setAvailableCameras] = useState([]);
  const [isLoadingCameras, setIsLoadingCameras] = useState(false);
  const [isTestingPrint, setIsTestingPrint] = useState(false);
  const [isTestingCamera, setIsTestingCamera] = useState(false);
  const [cameraTestError, setCameraTestError] = useState('');
  const cameraTestVideoRef = useRef(null);
  const cameraTestStreamRef = useRef(null);
  const [kioskEnabled, setKioskEnabled] = useState(false);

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
      const canvas = document.createElement('canvas');
      canvas.width = 1200;
      canvas.height = 1800;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 16;
      ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

      const colors = ['#6000ff', '#2563eb', '#059669', '#d97706', '#dc2626', '#0f172a'];
      const barW = (canvas.width - 160) / colors.length;
      colors.forEach((c, idx) => {
        ctx.fillStyle = c;
        ctx.fillRect(80 + idx * barW, 180, barW - 8, 220);
      });

      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'center';
      ctx.font = 'bold 76px sans-serif';
      ctx.fillText('iBooth Test Print', canvas.width / 2, 620);

      ctx.fillStyle = '#475569';
      ctx.font = '40px sans-serif';
      ctx.fillText(`Printer: ${printerSettings?.deviceName || 'System Default'}`, canvas.width / 2, 720);
      ctx.fillText(new Date().toLocaleString(), canvas.width / 2, 790);

      ctx.font = '32px sans-serif';
      ctx.fillText('If borders and colors look crisp, printing is ready.', canvas.width / 2, 920);

      await window.electronAPI.print.printImage({
        imagePath: canvas.toDataURL('image/png'),
        silent: Boolean(printerSettings?.enabled && printerSettings?.deviceName),
        deviceName: printerSettings?.enabled ? (printerSettings?.deviceName || '') : '',
        copies: 1,
        printerOptions:
          printerSettings?.enabled && printerSettings?.deviceName
            ? (printerSettings?.optionsByPrinter?.[printerSettings.deviceName] || {})
            : {}
      });
      showToast(t('toasts.printedSuccess'), 'success');
    } catch (err) {
      showToast(t('toasts.printFailed', { error: err?.message || err }), 'danger');
    } finally {
      setIsTestingPrint(false);
    }
  };
  const [isTogglingKiosk, setIsTogglingKiosk] = useState(false);
  const [isPreviewingWelcome, setIsPreviewingWelcome] = useState(false);
  const [isPreviewingTerms, setIsPreviewingTerms] = useState(false);
  const [isPreviewingPayment, setIsPreviewingPayment] = useState(false);
  const setIsKioskActive = useStore((s) => s.setIsKioskActive);
  const kioskStep = useStore((s) => s.kioskStep);
  const setKioskStep = useStore((s) => s.setKioskStep);
  const startKioskSessionTimer = useStore((s) => s.startKioskSessionTimer);
  const extendKioskSessionTimer = useStore((s) => s.extendKioskSessionTimer);
  const clearKioskSessionTimer = useStore((s) => s.clearKioskSessionTimer);
  const resetKioskSessionToStart = useStore((s) => s.resetKioskSessionToStart);

  const handleKioskImageUpload = (event, field) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      useStore.getState().showToast('Please select a valid image file.', 'error');
      return;
    }
    if (file.size > 2.5 * 1024 * 1024) {
      useStore.getState().showToast('Image must be smaller than 2.5 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setKioskSettings({ ...kioskSettings, [field]: reader.result });
      }
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };
  const [printerOptionsList, setPrinterOptionsList] = useState([]);
  const [isLoadingPrinterOptions, setIsLoadingPrinterOptions] = useState(false);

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
    if (isElectron() && window.electronAPI?.kiosk?.get) {
      window.electronAPI.kiosk.get().then((active) => {
        const enabled = Boolean(active);
        setKioskEnabled(enabled);
        setIsKioskActive(enabled);
      }).catch(() => { });
    }
  }, [setIsKioskActive]);

  const handleToggleKioskMode = async () => {
    if (!isElectron() || !window.electronAPI?.kiosk?.set) return;
    setIsTogglingKiosk(true);
    try {
      const nextState = !kioskEnabled;
      const actualState = await window.electronAPI.kiosk.set(nextState);
      const enabled = Boolean(actualState);
      setKioskEnabled(enabled);
      setIsKioskActive(enabled);
      setKioskSettings({ ...kioskSettings, enabled });
      if (enabled) {
        const firstGate = getFirstKioskGate(kioskSettings);
        setKioskStep(firstGate);
        if (firstGate === 'active') {
          startKioskSessionTimer();
        } else {
          clearKioskSessionTimer();
        }
        navigate('/');
      } else {
        setKioskStep('none');
        clearKioskSessionTimer();
      }
    } catch {
      // Ignore IPC errors
    } finally {
      setIsTogglingKiosk(false);
    }
  };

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
            <div style={{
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
              !isEditingDisabled ? (
                <Button variant="primary" onClick={() => setIsWizardOpen(true)} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Plus size={16} /> Create New Strip
                </Button>
              ) : null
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
                                {!isEditingDisabled && (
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
                                )}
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
                  {!isEditingDisabled && (
                    <Button variant="primary" style={{ marginTop: '24px' }} onClick={() => setIsWizardOpen(true)}>
                      Go to Editor
                    </Button>
                  )}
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
          {/* Settings Sub-Tab Bar */}
          <div
            role="tablist"
            aria-label="Settings sections"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              borderBottom: '1px solid var(--border)',
              flexWrap: 'wrap',
              overflow: 'visible'
            }}
          >
            {[
              { id: 'hardware', label: t('settingsTabs.hardware'), icon: Printer },
              { id: 'kiosk', label: t('settingsTabs.kiosk'), icon: Maximize2 },
              { id: 'branding', label: t('settingsTabs.branding'), icon: Palette },
              { id: 'security', label: t('settingsTabs.security'), icon: Lock }
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = settingsSubTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSettingsSubTab(tab.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '12px 18px',
                    minHeight: 'auto',
                    minWidth: 'auto',
                    border: 'none',
                    borderBottom: isActive ? '2px solid var(--accent)' : '2px solid transparent',
                    borderRadius: 0,
                    background: 'transparent',
                    boxShadow: 'none',
                    color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
                    fontSize: '14px',
                    fontWeight: isActive ? 700 : 600,
                    whiteSpace: 'nowrap',
                    cursor: 'pointer',
                    marginBottom: '-1px'
                  }}
                >
                  <Icon size={16} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {settingsSubTab === 'hardware' && (
          <>
          <Card>
            <CardHeader>
              <div>
                <CardTitle>
                  <Printer size={20} style={{ color: 'var(--accent)' }} /> {t('settingsTabs.printerTitle')}
                </CardTitle>
                <CardDescription>
                  {t('settingsTabs.printerDesc')}
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <div className="profile-settings-form">
                <div className="profile-field" style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    id="printer-enabled"
                    checked={printerSettings?.enabled || false}
                    onChange={(e) => setPrinterSettings({ ...printerSettings, enabled: e.target.checked })}
                    style={{ width: 'auto', margin: 0 }}
                  />
                  <Label htmlFor="printer-enabled" style={{ margin: 0, fontWeight: 'normal', cursor: 'pointer' }}>{t('settingsTabs.enableAutoPrint')}</Label>
                </div>

                {printerSettings?.enabled && (
                  <>
                    <div className="profile-field">
                      <Label>{t('settingsTabs.selectPrinter')}</Label>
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

                    {printerSettings?.deviceName && (
                      <div style={{ marginTop: '12px', paddingTop: '16px', borderTop: '1px solid var(--border)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                          <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                            {t('settingsTabs.driverOptions')}
                          </span>
                          {Object.keys(printerSettings?.optionsByPrinter?.[printerSettings.deviceName] || {}).length > 0 && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={handleResetPrinterOptions}
                            >
                              {t('profile.resetDefaults')}
                            </Button>
                          )}
                        </div>

                        {isLoadingPrinterOptions ? (
                          <div style={{ fontSize: '13px', color: 'var(--text-secondary)', padding: '8px 0' }}>
                            {t('settingsTabs.loadingOptions')}
                          </div>
                        ) : printerOptionsList.length > 0 ? (
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '12px' }}>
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
                          <div style={{ fontSize: '13px', color: 'var(--text-secondary)', padding: '4px 0' }}>
                            {t('settingsTabs.noDriverOptions')}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}

                <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end' }}>
                  <Button
                    variant="secondary"
                    onClick={handleTestPrint}
                    disabled={isTestingPrint}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                  >
                    <Printer size={16} />
                    {isTestingPrint ? t('settingsTabs.testingPrint') : t('settingsTabs.testPrint')}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>
                  <Camera size={20} style={{ color: 'var(--accent)' }} /> {t('settingsTabs.cameraTitle')}
                </CardTitle>
                <CardDescription>
                  {t('settingsTabs.cameraDesc')}
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <div className="profile-settings-form">
                <div className="profile-field" style={{ marginBottom: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                    <Label htmlFor="default-camera-select" style={{ margin: 0 }}>{t('settingsTabs.selectCamera')}</Label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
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
                  </div>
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
                  {availableCameras.length > 0 && availableCameras.every((cam) => !cam.label) && (
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '6px' }}>
                      {t('settingsTabs.cameraPermissionHint')}
                    </div>
                  )}
                  {cameraTestError && (
                    <div style={{ fontSize: '12px', color: '#dc2626', marginTop: '8px' }}>
                      {cameraTestError}
                    </div>
                  )}
                  {isTestingCamera && (
                    <div
                      style={{
                        marginTop: '12px',
                        borderRadius: '12px',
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
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
          </>
          )}

          {settingsSubTab === 'kiosk' && (
          <Card>
            <CardHeader>
              <div>
                <CardTitle>
                  {kioskEnabled ? (
                    <Minimize2 size={20} style={{ color: 'var(--accent)' }} />
                  ) : (
                    <Maximize2 size={20} style={{ color: 'var(--accent)' }} />
                  )}{' '}
                  {t('settingsTabs.kioskTitle')}
                </CardTitle>
                <CardDescription>
                  {t('settingsTabs.kioskDesc')}
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                    {t('settingsTabs.status')}{' '}
                    <strong style={{ color: kioskEnabled ? 'var(--accent)' : 'var(--text-primary)' }}>
                      {kioskEnabled ? t('settingsTabs.statusActive') : t('settingsTabs.statusOff')}
                    </strong>
                  </span>
                  <Button
                    variant={kioskEnabled ? 'danger' : 'primary'}
                    onClick={handleToggleKioskMode}
                    disabled={isTogglingKiosk}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                  >
                    {kioskEnabled ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                    {isTogglingKiosk
                      ? t('settingsTabs.updating')
                      : kioskEnabled
                        ? t('settingsTabs.exitKiosk')
                        : t('settingsTabs.enterKiosk')}
                  </Button>
                </div>
                <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {kioskEnabled && kioskStep === 'active' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginRight: '4px' }}>
                        {t('settingsTabs.activeSessionControls')}
                      </span>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          extendKioskSessionTimer(2);
                          useStore.getState().showToast(t('toasts.kioskAdded2m'), 'success');
                        }}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                      >
                        <Clock size={14} /> {t('settingsTabs.add2Min')}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          resetKioskSessionToStart();
                          navigate('/', { replace: true });
                        }}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                      >
                        <RotateCcw size={14} /> {t('settingsTabs.resetToWelcome')}
                      </Button>
                    </div>
                  )}

                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    {t('settingsTabs.shortcutHint')}
                  </div>
                </div>
            </CardContent>
          </Card>
          )}

          {settingsSubTab === 'kiosk' && (
          <Card>
            <CardHeader>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', width: '100%' }}>
                <div>
                  <CardTitle>
                    <Shield size={20} style={{ color: 'var(--accent)' }} /> {t('settingsTabs.kioskControlsTitle')}
                  </CardTitle>
                  <CardDescription>
                    {t('settingsTabs.kioskControlsDesc')}
                  </CardDescription>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setKioskSettings({
                    ...kioskSettings,
                    disableEditing: DEFAULT_KIOSK_SETTINGS.disableEditing,
                    disableLogin: DEFAULT_KIOSK_SETTINGS.disableLogin,
                    disableLanguageSwitch: DEFAULT_KIOSK_SETTINGS.disableLanguageSwitch,
                    disableThemeSwitch: DEFAULT_KIOSK_SETTINGS.disableThemeSwitch,
                    disableTutorial: DEFAULT_KIOSK_SETTINGS.disableTutorial,
                    disableCloudTemplates: DEFAULT_KIOSK_SETTINGS.disableCloudTemplates,
                    disableCatalogFilters: DEFAULT_KIOSK_SETTINGS.disableCatalogFilters,
                    disableTemplateSocial: DEFAULT_KIOSK_SETTINGS.disableTemplateSocial,
                    allowBackToCatalog: DEFAULT_KIOSK_SETTINGS.allowBackToCatalog,
                    disableCameraSelect: DEFAULT_KIOSK_SETTINGS.disableCameraSelect,
                    disableEffects: DEFAULT_KIOSK_SETTINGS.disableEffects,
                    disableRetake: DEFAULT_KIOSK_SETTINGS.disableRetake,
                    disableMirrorToggle: DEFAULT_KIOSK_SETTINGS.disableMirrorToggle,
                    disableTimerControl: DEFAULT_KIOSK_SETTINGS.disableTimerControl,
                    disableAutoMode: DEFAULT_KIOSK_SETTINGS.disableAutoMode,
                    disablePrinting: DEFAULT_KIOSK_SETTINGS.disablePrinting,
                    disableQrShare: DEFAULT_KIOSK_SETTINGS.disableQrShare,
                    allowDirectDownload: DEFAULT_KIOSK_SETTINGS.allowDirectDownload,
                    disableLiveOutputs: DEFAULT_KIOSK_SETTINGS.disableLiveOutputs,
                    disableBackToBooth: DEFAULT_KIOSK_SETTINGS.disableBackToBooth
                  })}
                >
                  {t('settingsTabs.resetDefaults')}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {[
                  {
                    groupTitle: t('settingsTabs.kioskGroupAccess'),
                    items: [
                      { key: 'disableLogin', label: t('settingsTabs.disableLogin'), desc: t('settingsTabs.disableLoginDesc') },
                      { key: 'disableEditing', label: t('settingsTabs.disableEditing'), desc: t('settingsTabs.disableEditingDesc') },
                      { key: 'disableLanguageSwitch', label: t('settingsTabs.disableLanguageSwitch'), desc: t('settingsTabs.disableLanguageSwitchDesc') },
                      { key: 'disableThemeSwitch', label: t('settingsTabs.disableThemeSwitch'), desc: t('settingsTabs.disableThemeSwitchDesc') },
                      { key: 'disableTutorial', label: t('settingsTabs.disableTutorial'), desc: t('settingsTabs.disableTutorialDesc') }
                    ]
                  },
                  {
                    groupTitle: t('settingsTabs.kioskGroupCatalog'),
                    items: [
                      { key: 'disableCloudTemplates', label: t('settingsTabs.disableCloudTemplates'), desc: t('settingsTabs.disableCloudTemplatesDesc') },
                      { key: 'disableCatalogFilters', label: t('settingsTabs.disableCatalogFilters'), desc: t('settingsTabs.disableCatalogFiltersDesc') },
                      { key: 'disableTemplateSocial', label: t('settingsTabs.disableTemplateSocial'), desc: t('settingsTabs.disableTemplateSocialDesc') },
                      { key: 'allowBackToCatalog', label: t('settingsTabs.allowBackToCatalog'), desc: t('settingsTabs.allowBackToCatalogDesc') }
                    ]
                  },
                  {
                    groupTitle: t('settingsTabs.kioskGroupBooth'),
                    items: [
                      { key: 'disableCameraSelect', label: t('settingsTabs.disableCameraSelect'), desc: t('settingsTabs.disableCameraSelectDesc') },
                      { key: 'disableEffects', label: t('settingsTabs.disableEffects'), desc: t('settingsTabs.disableEffectsDesc') },
                      { key: 'disableRetake', label: t('settingsTabs.disableRetake'), desc: t('settingsTabs.disableRetakeDesc') },
                      { key: 'disableMirrorToggle', label: t('settingsTabs.disableMirrorToggle'), desc: t('settingsTabs.disableMirrorToggleDesc') },
                      { key: 'disableTimerControl', label: t('settingsTabs.disableTimerControl'), desc: t('settingsTabs.disableTimerControlDesc') },
                      { key: 'disableAutoMode', label: t('settingsTabs.disableAutoMode'), desc: t('settingsTabs.disableAutoModeDesc') }
                    ]
                  },
                  {
                    groupTitle: t('settingsTabs.kioskGroupPreview'),
                    items: [
                      { key: 'disablePrinting', label: t('settingsTabs.disablePrinting'), desc: t('settingsTabs.disablePrintingDesc') },
                      { key: 'disableQrShare', label: t('settingsTabs.disableQrShare'), desc: t('settingsTabs.disableQrShareDesc') },
                      { key: 'allowDirectDownload', label: t('settingsTabs.allowDirectDownload'), desc: t('settingsTabs.allowDirectDownloadDesc') },
                      { key: 'disableLiveOutputs', label: t('settingsTabs.disableLiveOutputs'), desc: t('settingsTabs.disableLiveOutputsDesc') },
                      { key: 'disableBackToBooth', label: t('settingsTabs.disableBackToBooth'), desc: t('settingsTabs.disableBackToBoothDesc') }
                    ]
                  }
                ].map((group, groupIndex) => (
                  <div
                    key={group.groupTitle}
                    style={{
                      paddingTop: groupIndex > 0 ? '16px' : 0,
                      borderTop: groupIndex > 0 ? '1px solid var(--border)' : 'none',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px'
                    }}
                  >
                    <div style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-secondary)' }}>
                      {group.groupTitle}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {group.items.map((item) => {
                        const inputId = `kiosk-toggle-${item.key}`;
                        return (
                          <label
                            key={item.key}
                            htmlFor={inputId}
                            style={{
                              display: 'flex',
                              alignItems: 'flex-start',
                              gap: '12px',
                              cursor: 'pointer',
                              lineHeight: 1.4,
                              padding: '8px 10px',
                              borderRadius: '8px',
                              border: '1px solid var(--border)',
                              background: 'var(--bg)'
                            }}
                          >
                            <input
                              type="checkbox"
                              id={inputId}
                              checked={Boolean(kioskSettings?.[item.key])}
                              onChange={(e) => setKioskSettings({ ...kioskSettings, [item.key]: e.target.checked })}
                              style={{ width: '16px', height: '16px', margin: '2px 0 0 0', flexShrink: 0 }}
                            />
                            <span style={{ display: 'flex', flexDirection: 'column', gap: '2px', textAlign: 'left' }}>
                              <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                                {item.label}
                              </span>
                              <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                                {item.desc}
                              </span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
          )}

          {settingsSubTab === 'branding' && (
          <Card>
            <CardHeader>
              <div>
                <CardTitle>
                  <ImageIcon size={20} style={{ color: 'var(--accent)' }} /> {t('settingsTabs.welcomeTitle')}
                </CardTitle>
                <CardDescription>
                  {t('settingsTabs.welcomeDesc')}
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <div className="profile-settings-form" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                  <label htmlFor="kiosk-welcome-enabled" style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      id="kiosk-welcome-enabled"
                      checked={Boolean(kioskSettings?.welcomeEnabled)}
                      onChange={(e) => setKioskSettings({ ...kioskSettings, welcomeEnabled: e.target.checked })}
                      style={{ width: 'auto', margin: 0 }}
                    />
                    <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {t('settingsTabs.enableWelcome')}
                    </span>
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setKioskSettings({
                        ...kioskSettings,
                        welcomeTitle: DEFAULT_KIOSK_SETTINGS.welcomeTitle,
                        welcomeSubtitle: DEFAULT_KIOSK_SETTINGS.welcomeSubtitle,
                        welcomeButtonText: DEFAULT_KIOSK_SETTINGS.welcomeButtonText,
                        welcomeLogoUrl: DEFAULT_KIOSK_SETTINGS.welcomeLogoUrl,
                        welcomeBackgroundType: DEFAULT_KIOSK_SETTINGS.welcomeBackgroundType,
                        welcomeBackgroundColor: DEFAULT_KIOSK_SETTINGS.welcomeBackgroundColor,
                        welcomeBackgroundImage: DEFAULT_KIOSK_SETTINGS.welcomeBackgroundImage,
                        welcomeAccentColor: DEFAULT_KIOSK_SETTINGS.welcomeAccentColor,
                        welcomeTextColor: DEFAULT_KIOSK_SETTINGS.welcomeTextColor,
                        welcomeOverlayOpacity: DEFAULT_KIOSK_SETTINGS.welcomeOverlayOpacity
                      })}
                    >
                      {t('settingsTabs.resetDefaults')}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setIsPreviewingWelcome(true)}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <Eye size={14} /> {t('settingsTabs.preview')}
                    </Button>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '12px' }}>
                  <div className="profile-field" style={{ marginBottom: 0 }}>
                    <Label htmlFor="kiosk-welcome-title">{t('settingsTabs.title')}</Label>
                    <Input
                      id="kiosk-welcome-title"
                      type="text"
                      value={kioskSettings?.welcomeTitle ?? ''}
                      onChange={(e) => setKioskSettings({ ...kioskSettings, welcomeTitle: e.target.value })}
                      placeholder="Welcome to the Photobooth"
                    />
                  </div>
                  <div className="profile-field" style={{ marginBottom: 0 }}>
                    <Label htmlFor="kiosk-welcome-button-text">{t('settingsTabs.buttonText')}</Label>
                    <Input
                      id="kiosk-welcome-button-text"
                      type="text"
                      value={kioskSettings?.welcomeButtonText ?? ''}
                      onChange={(e) => setKioskSettings({ ...kioskSettings, welcomeButtonText: e.target.value })}
                      placeholder="Start Photo Session"
                    />
                  </div>
                </div>

                <div className="profile-field" style={{ marginBottom: 0 }}>
                  <Label htmlFor="kiosk-welcome-subtitle">{t('settingsTabs.subtitle')}</Label>
                  <Input
                    id="kiosk-welcome-subtitle"
                    type="text"
                    value={kioskSettings?.welcomeSubtitle ?? ''}
                    onChange={(e) => setKioskSettings({ ...kioskSettings, welcomeSubtitle: e.target.value })}
                    placeholder="Tap anywhere to start your photo session"
                  />
                </div>

                <div className="profile-field" style={{ marginBottom: 0 }}>
                  <Label>{t('settingsTabs.customLogo')}</Label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '8px 12px',
                        borderRadius: '8px',
                        border: '1px solid var(--border)',
                        background: 'var(--bg)',
                        fontSize: '13px',
                        cursor: 'pointer'
                      }}
                    >
                      <Upload size={14} /> {t('settingsTabs.uploadLogo')}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleKioskImageUpload(e, 'welcomeLogoUrl')}
                        style={{ display: 'none' }}
                      />
                    </label>
                    {kioskSettings?.welcomeLogoUrl && (
                      <>
                        <img
                          src={kioskSettings.welcomeLogoUrl}
                          alt="Logo preview"
                          style={{ height: 32, width: 'auto', maxWidth: 80, objectFit: 'contain', borderRadius: 4, border: '1px solid var(--border)', padding: 2 }}
                        />
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setKioskSettings({ ...kioskSettings, welcomeLogoUrl: '' })}
                        >
                          Remove
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '12px' }}>
                  <div className="profile-field" style={{ marginBottom: 0 }}>
                    <Label htmlFor="kiosk-welcome-bg-type">{t('settingsTabs.bgType')}</Label>
                    <Select
                      id="kiosk-welcome-bg-type"
                      value={kioskSettings?.welcomeBackgroundType || 'color'}
                      onChange={(e) => setKioskSettings({ ...kioskSettings, welcomeBackgroundType: e.target.value })}
                      style={{ width: '100%' }}
                    >
                      <option value="color">{t('settingsTabs.solidColor')}</option>
                      <option value="image">{t('settingsTabs.customImage')}</option>
                    </Select>
                  </div>

                  <div className="profile-field" style={{ marginBottom: 0 }}>
                    <Label htmlFor="kiosk-welcome-bg-color">{t('settingsTabs.bgColor')}</Label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <input
                        id="kiosk-welcome-bg-color"
                        type="color"
                        value={kioskSettings?.welcomeBackgroundColor || '#0f172a'}
                        onChange={(e) => setKioskSettings({ ...kioskSettings, welcomeBackgroundColor: e.target.value })}
                        style={{ width: 42, height: 36, padding: 2, borderRadius: 6, border: '1px solid var(--border)', cursor: 'pointer', background: 'transparent' }}
                      />
                      <Input
                        type="text"
                        value={kioskSettings?.welcomeBackgroundColor || '#0f172a'}
                        onChange={(e) => setKioskSettings({ ...kioskSettings, welcomeBackgroundColor: e.target.value })}
                        style={{ flex: 1, minWidth: 0 }}
                      />
                    </div>
                  </div>

                  <div className="profile-field" style={{ marginBottom: 0 }}>
                    <Label htmlFor="kiosk-welcome-accent">{t('settingsTabs.accentColor')}</Label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <input
                        id="kiosk-welcome-accent"
                        type="color"
                        value={kioskSettings?.welcomeAccentColor || '#6d28d9'}
                        onChange={(e) => setKioskSettings({ ...kioskSettings, welcomeAccentColor: e.target.value })}
                        style={{ width: 42, height: 36, padding: 2, borderRadius: 6, border: '1px solid var(--border)', cursor: 'pointer', background: 'transparent' }}
                      />
                      <Input
                        type="text"
                        value={kioskSettings?.welcomeAccentColor || '#6d28d9'}
                        onChange={(e) => setKioskSettings({ ...kioskSettings, welcomeAccentColor: e.target.value })}
                        style={{ flex: 1, minWidth: 0 }}
                      />
                    </div>
                  </div>

                  <div className="profile-field" style={{ marginBottom: 0 }}>
                    <Label htmlFor="kiosk-welcome-text-color">{t('settingsTabs.textColor')}</Label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <input
                        id="kiosk-welcome-text-color"
                        type="color"
                        value={kioskSettings?.welcomeTextColor || '#ffffff'}
                        onChange={(e) => setKioskSettings({ ...kioskSettings, welcomeTextColor: e.target.value })}
                        style={{ width: 42, height: 36, padding: 2, borderRadius: 6, border: '1px solid var(--border)', cursor: 'pointer', background: 'transparent' }}
                      />
                      <Input
                        type="text"
                        value={kioskSettings?.welcomeTextColor || '#ffffff'}
                        onChange={(e) => setKioskSettings({ ...kioskSettings, welcomeTextColor: e.target.value })}
                        style={{ flex: 1, minWidth: 0 }}
                      />
                    </div>
                  </div>
                </div>

                {kioskSettings?.welcomeBackgroundType === 'image' && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '12px', paddingTop: '8px', borderTop: '1px solid var(--border)' }}>
                    <div className="profile-field" style={{ marginBottom: 0 }}>
                      <Label>{t('settingsTabs.bgImage')}</Label>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <label
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '8px 12px',
                            borderRadius: '8px',
                            border: '1px solid var(--border)',
                            background: 'var(--bg)',
                            fontSize: '13px',
                            cursor: 'pointer'
                          }}
                        >
                          <Upload size={14} /> {t('settingsTabs.uploadImage')}
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleKioskImageUpload(e, 'welcomeBackgroundImage')}
                            style={{ display: 'none' }}
                          />
                        </label>
                        {kioskSettings?.welcomeBackgroundImage && (
                          <>
                            <img
                              src={kioskSettings.welcomeBackgroundImage}
                              alt="Background preview"
                              style={{ height: 36, width: 56, objectFit: 'cover', borderRadius: 4, border: '1px solid var(--border)' }}
                            />
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setKioskSettings({ ...kioskSettings, welcomeBackgroundImage: '' })}
                            >
                              Remove
                            </Button>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="profile-field" style={{ marginBottom: 0 }}>
                      <Label htmlFor="kiosk-welcome-overlay">
                        Overlay Darkness ({Math.round((kioskSettings?.welcomeOverlayOpacity ?? 0.45) * 100)}%)
                      </Label>
                      <input
                        id="kiosk-welcome-overlay"
                        type="range"
                        min={0}
                        max={0.85}
                        step={0.05}
                        value={kioskSettings?.welcomeOverlayOpacity ?? 0.45}
                        onChange={(e) => setKioskSettings({ ...kioskSettings, welcomeOverlayOpacity: Number(e.target.value) })}
                        style={{ width: '100%' }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
          )}

          {settingsSubTab === 'kiosk' && (
          <Card>
            <CardHeader>
              <div>
                <CardTitle>
                  <Clock size={20} style={{ color: 'var(--accent)' }} /> {t('settingsTabs.sessionTitle')}
                </CardTitle>
                <CardDescription>
                  {t('settingsTabs.sessionDesc')}
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <div className="profile-settings-form" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '12px' }}>
                  {/* Session Timer */}
                  <div className="profile-field" style={{ marginBottom: 0 }}>
                    <Label htmlFor="kiosk-session-duration">{t('settingsTabs.sessionTimer')}</Label>
                    <Input
                      id="kiosk-session-duration"
                      type="number"
                      min={0}
                      max={180}
                      value={kioskSettings?.sessionDurationMinutes ?? 10}
                      onChange={(e) => setKioskSettings({ ...kioskSettings, sessionDurationMinutes: Math.max(0, Number(e.target.value) || 0) })}
                    />
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                      {t('settingsTabs.sessionTimerHint')}
                    </div>
                  </div>

                  {/* Max Print Copies */}
                  <div className="profile-field" style={{ marginBottom: 0 }}>
                    <Label htmlFor="kiosk-max-print-copies">{t('settingsTabs.maxPrintCopies')}</Label>
                    <Input
                      id="kiosk-max-print-copies"
                      type="number"
                      min={0}
                      max={99}
                      value={kioskSettings?.maxPrintCopies ?? 0}
                      onChange={(e) => setKioskSettings({ ...kioskSettings, maxPrintCopies: Math.max(0, Math.min(99, Number(e.target.value) || 0)) })}
                    />
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                      {t('settingsTabs.maxPrintCopiesHint')}
                    </div>
                  </div>
                </div>

                {/* Terms & Privacy Gate */}
                <div style={{ paddingTop: '16px', borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                    <label htmlFor="kiosk-terms-enabled" style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        id="kiosk-terms-enabled"
                        checked={Boolean(kioskSettings?.termsEnabled)}
                        onChange={(e) => setKioskSettings({ ...kioskSettings, termsEnabled: e.target.checked })}
                        style={{ width: 'auto', margin: 0 }}
                      />
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                        <FileText size={15} /> Require Terms &amp; Privacy Acceptance
                      </span>
                    </label>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setIsPreviewingTerms(true)}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <Eye size={14} /> Preview T&amp;C
                    </Button>
                  </div>
                  <div className="profile-field" style={{ marginBottom: 0 }}>
                    <Label htmlFor="kiosk-terms-title">Screen Title</Label>
                    <Input
                      id="kiosk-terms-title"
                      type="text"
                      value={kioskSettings?.termsTitle ?? ''}
                      onChange={(e) => setKioskSettings({ ...kioskSettings, termsTitle: e.target.value })}
                      placeholder="Terms & Privacy"
                    />
                  </div>
                  <div className="profile-field" style={{ marginBottom: 0 }}>
                    <Label htmlFor="kiosk-terms-custom">Custom Terms &amp; Privacy Markdown (optional)</Label>
                    <textarea
                      id="kiosk-terms-custom"
                      rows={4}
                      value={kioskSettings?.customTermsMarkdown ?? ''}
                      onChange={(e) => setKioskSettings({ ...kioskSettings, customTermsMarkdown: e.target.value })}
                      placeholder="Leave empty to use the built-in iBooth Terms of Service & Privacy Policy."
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1px solid var(--border)',
                        background: 'var(--bg)',
                        color: 'var(--text-primary)',
                        fontSize: '13px',
                        fontFamily: 'inherit',
                        resize: 'vertical',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>
                </div>

                {/* QRIS Payment Mockup */}
                <div style={{ paddingTop: '16px', borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: '1 1 260px' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                        <QrCode size={15} /> {t('settingsTabs.enablePayment')}
                      </span>
                      <span style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                        {kioskSettings?.paymentEnabled ? t('settingsTabs.paymentModeOnDesc') : t('settingsTabs.paymentModeOffDesc')}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <div
                        role="group"
                        aria-label={t('settingsTabs.enablePayment')}
                        style={{
                          display: 'inline-flex',
                          border: '1px solid var(--border)',
                          borderRadius: '10px',
                          padding: '2px',
                          background: 'var(--bg)',
                          gap: '2px'
                        }}
                      >
                        <Button
                          type="button"
                          variant={kioskSettings?.paymentEnabled ? 'primary' : 'ghost'}
                          size="sm"
                          aria-pressed={Boolean(kioskSettings?.paymentEnabled)}
                          onClick={() => setKioskSettings({ ...kioskSettings, paymentEnabled: true })}
                        >
                          {t('settingsTabs.paymentOn')}
                        </Button>
                        <Button
                          type="button"
                          variant={!kioskSettings?.paymentEnabled ? 'primary' : 'ghost'}
                          size="sm"
                          aria-pressed={!kioskSettings?.paymentEnabled}
                          onClick={() => {
                            const nextSettings = { ...kioskSettings, paymentEnabled: false };
                            setKioskSettings(nextSettings);
                            if (kioskStep === 'payment') {
                              const nextStep = getNextKioskGate('payment', nextSettings);
                              setKioskStep(nextStep);
                              if (nextStep === 'active') {
                                startKioskSessionTimer();
                              }
                            }
                          }}
                        >
                          {t('settingsTabs.paymentOff')}
                        </Button>
                      </div>
                      {Boolean(kioskSettings?.paymentEnabled) && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => setIsPreviewingPayment(true)}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                        >
                          <Eye size={14} /> {t('settingsTabs.previewPayment')}
                        </Button>
                      )}
                    </div>
                  </div>
                  {Boolean(kioskSettings?.paymentEnabled) && (
                    <>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '12px' }}>
                        <div className="profile-field" style={{ marginBottom: 0 }}>
                          <Label htmlFor="kiosk-payment-merchant">{t('settingsTabs.merchantName')}</Label>
                          <Input
                            id="kiosk-payment-merchant"
                            type="text"
                            value={kioskSettings?.paymentMerchantName ?? ''}
                            onChange={(e) => setKioskSettings({ ...kioskSettings, paymentMerchantName: e.target.value })}
                            placeholder="iBooth Studio"
                          />
                        </div>
                        <div className="profile-field" style={{ marginBottom: 0 }}>
                          <Label htmlFor="kiosk-payment-amount">{t('settingsTabs.priceIdr')}</Label>
                          <Input
                            id="kiosk-payment-amount"
                            type="number"
                            min={0}
                            step={1000}
                            value={kioskSettings?.paymentAmountIdr ?? 25000}
                            onChange={(e) => setKioskSettings({ ...kioskSettings, paymentAmountIdr: Math.max(0, Number(e.target.value) || 0) })}
                          />
                        </div>
                      </div>
                      <div className="profile-field" style={{ marginBottom: 0 }}>
                        <Label htmlFor="kiosk-payment-subtitle">{t('settingsTabs.paymentInstructions')}</Label>
                        <Input
                          id="kiosk-payment-subtitle"
                          type="text"
                          value={kioskSettings?.paymentSubtitle ?? ''}
                          onChange={(e) => setKioskSettings({ ...kioskSettings, paymentSubtitle: e.target.value })}
                          placeholder="Scan the QRIS code with your e-wallet or mobile banking app"
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
          )}

          {settingsSubTab === 'branding' && (
          <Card>
            <CardHeader>
              <div>
                <CardTitle>
                  <Palette size={20} style={{ color: 'var(--accent)' }} /> {t('settingsTabs.brandingTitle')}
                </CardTitle>
                <CardDescription>
                  {t('settingsTabs.brandingDesc')}
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <div className="profile-settings-form" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setKioskSettings({
                      ...kioskSettings,
                      mainUiBrandName: DEFAULT_KIOSK_SETTINGS.mainUiBrandName,
                      mainUiLogoUrl: DEFAULT_KIOSK_SETTINGS.mainUiLogoUrl,
                      mainUiAccentColor: DEFAULT_KIOSK_SETTINGS.mainUiAccentColor,
                      mainUiTheme: DEFAULT_KIOSK_SETTINGS.mainUiTheme
                    })}
                  >
                    Reset Defaults
                  </Button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '12px' }}>
                  <div className="profile-field" style={{ marginBottom: 0 }}>
                    <Label htmlFor="kiosk-main-brand-name">{t('settingsTabs.brandNameOverride')}</Label>
                    <Input
                      id="kiosk-main-brand-name"
                      type="text"
                      value={kioskSettings?.mainUiBrandName ?? ''}
                      onChange={(e) => setKioskSettings({ ...kioskSettings, mainUiBrandName: e.target.value })}
                      placeholder={t('settingsTabs.brandNamePlaceholder')}
                    />
                  </div>

                  <div className="profile-field" style={{ marginBottom: 0 }}>
                    <Label htmlFor="kiosk-main-theme">{t('settingsTabs.themeOverride')}</Label>
                    <Select
                      id="kiosk-main-theme"
                      value={kioskSettings?.mainUiTheme || 'inherit'}
                      onChange={(e) => setKioskSettings({ ...kioskSettings, mainUiTheme: e.target.value })}
                      style={{ width: '100%' }}
                    >
                      <option value="inherit">{t('settingsTabs.useAppTheme')}</option>
                      <option value="light">{t('settingsTabs.forceLight')}</option>
                      <option value="dark">{t('settingsTabs.forceDark')}</option>
                    </Select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '12px' }}>
                  <div className="profile-field" style={{ marginBottom: 0 }}>
                    <Label>{t('settingsTabs.topbarLogoOverride')}</Label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <label
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '8px 12px',
                          borderRadius: '8px',
                          border: '1px solid var(--border)',
                          background: 'var(--bg)',
                          fontSize: '13px',
                          cursor: 'pointer'
                        }}
                      >
                        <Upload size={14} /> Upload Logo
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleKioskImageUpload(e, 'mainUiLogoUrl')}
                          style={{ display: 'none' }}
                        />
                      </label>
                      {kioskSettings?.mainUiLogoUrl && (
                        <>
                          <img
                            src={kioskSettings.mainUiLogoUrl}
                            alt="Topbar logo preview"
                            style={{ height: 32, width: 'auto', maxWidth: 80, objectFit: 'contain', borderRadius: 4, border: '1px solid var(--border)', padding: 2 }}
                          />
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setKioskSettings({ ...kioskSettings, mainUiLogoUrl: '' })}
                          >
                            Remove
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="profile-field" style={{ marginBottom: 0 }}>
                    <Label htmlFor="kiosk-main-accent">{t('settingsTabs.mainUiAccent')}</Label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <input
                        id="kiosk-main-accent"
                        type="color"
                        value={kioskSettings?.mainUiAccentColor || '#6d28d9'}
                        onChange={(e) => setKioskSettings({ ...kioskSettings, mainUiAccentColor: e.target.value })}
                        style={{ width: 42, height: 36, padding: 2, borderRadius: 6, border: '1px solid var(--border)', cursor: 'pointer', background: 'transparent' }}
                      />
                      <Input
                        type="text"
                        value={kioskSettings?.mainUiAccentColor || '#6d28d9'}
                        onChange={(e) => setKioskSettings({ ...kioskSettings, mainUiAccentColor: e.target.value })}
                        style={{ flex: 1, minWidth: 0 }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
          )}

          {settingsSubTab === 'hardware' && (
          <Card>
            <CardHeader>
              <div>
                <CardTitle>
                  <SlidersHorizontal size={20} style={{ color: 'var(--accent)' }} /> Default Export Settings
                </CardTitle>
                <CardDescription>
                  Pre-configure default format, quality, color mode, and print bleed applied automatically to every photo session.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <div className="profile-settings-form">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '12px' }}>
                  <div className="profile-field" style={{ marginBottom: 0 }}>
                    <Label htmlFor="export-default-format">Format</Label>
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

                  <div className="profile-field" style={{ marginBottom: 0 }}>
                    <Label htmlFor="export-default-ppi">Quality (PPI)</Label>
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

                  <div className="profile-field" style={{ marginBottom: 0 }}>
                    <Label htmlFor="export-default-colormode">Color Mode</Label>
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
                </div>

                <div className="profile-field" style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', marginTop: '4px' }}>
                  <input
                    type="checkbox"
                    id="export-default-bleed-enabled"
                    checked={Boolean(exportSettings?.includeBleed)}
                    onChange={(e) => setExportSettings({ ...exportSettings, includeBleed: e.target.checked })}
                    style={{ width: 'auto', margin: 0 }}
                  />
                  <Label htmlFor="export-default-bleed-enabled" style={{ margin: 0, fontWeight: 'normal', cursor: 'pointer' }}>
                    Include Print Bleed by Default
                  </Label>
                </div>

                {exportSettings?.includeBleed && (
                  <>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '12px' }}>
                      <div className="profile-field" style={{ marginBottom: 0 }}>
                        <Label htmlFor="export-default-bleed-mm">{t('preview.bleedMm')}</Label>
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
                      <div className="profile-field" style={{ marginBottom: 0 }}>
                        <Label htmlFor="export-default-bleed-color">{t('preview.bleedColor')}</Label>
                        <Input
                          id="export-default-bleed-color"
                          type="color"
                          value={exportSettings?.bleedColor || '#ffffff'}
                          onChange={(e) => setExportSettings({ ...exportSettings, bleedColor: e.target.value })}
                          style={{ padding: '4px', height: '42px', cursor: 'pointer' }}
                        />
                      </div>
                    </div>
                    <p style={{ margin: 0, fontSize: '12px', lineHeight: 1.5, color: 'var(--muted)' }}>
                      {t('profile.bleedLongHint')}
                    </p>
                  </>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setExportSettings({ ...DEFAULT_EXPORT_SETTINGS })}
                  >
                    {t('profile.resetDefaults')}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
          )}

          {settingsSubTab === 'security' && (
          <Card>
            <CardHeader>
              <div>
                <CardTitle>
                  <Key size={20} style={{ color: 'var(--accent)' }} /> {t('profile.pinLockTitle')}
                </CardTitle>
                <CardDescription>
                  {t('profile.pinLockDesc')}
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleChangePinSubmit} className="profile-settings-form">
                <div className="profile-field">
                  <Label htmlFor="settings-pin-current">{t('profile.currentPin')}</Label>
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
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                  <div className="profile-field" style={{ marginBottom: 0 }}>
                    <Label htmlFor="settings-pin-new">{t('profile.newPin')}</Label>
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
                  <div className="profile-field" style={{ marginBottom: 0 }}>
                    <Label htmlFor="settings-pin-confirm">{t('profile.confirmNewPin')}</Label>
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
                </div>
                {changePinStatus && (
                  <div className={`status-banner ${changePinStatus.type}`} style={{ marginTop: '4px' }}>
                    {changePinStatus.message}
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                  <Button type="button" variant="secondary" onClick={handleLockSettings}>
                    <Lock size={14} style={{ marginRight: '6px' }} /> {t('profile.lockNow')}
                  </Button>
                  <Button type="submit" variant="primary" disabled={isChangingPin || !currentPin || newPin.length < 4}>
                    {isChangingPin ? 'Updating...' : 'Change PIN'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
          )}
        </motion.div>
      );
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
      <main className="editor-layout" style={{ gridTemplateColumns: '300px 1fr' }}>
        <Sidebar>
          <SidebarHeader
            title={isElectronLocal ? t('common.settings') : t('profile.myAccount')}
            description={isElectronLocal ? t('profile.settingsDescLocal') : t('profile.myAccountDesc')}
          />
          {!isElectronLocal ? (
            <SidebarGroup title={t('profile.groupAccount')}>
              <SidebarItem
                icon={<User size={16} />}
                title={t('profile.creatorDashboard')}
                description={t('profile.creatorDesc')}
                active={activeTab === 'profile'}
                onClick={() => setActiveTab('profile')}
              />
              <hr style={{ width: '100%', border: 'none', borderTop: '1px solid var(--line)', margin: '4px 0' }} />
              <SidebarItem
                icon={<ImageIcon size={16} />}
                title={t('profile.myStrips')}
                description={t('profile.myStripsDesc')}
                active={activeTab === 'strips'}
                onClick={() => setActiveTab('strips')}
              />
              <hr style={{ width: '100%', border: 'none', borderTop: '1px solid var(--line)', margin: '4px 0' }} />
              <SidebarItem
                icon={<Shield size={16} />}
                title={t('profile.accountSettings')}
                description={t('profile.accountSettingsDesc')}
                active={activeTab === 'settings'}
                onClick={() => setActiveTab('settings')}
              />
              {isElectron() && (
                <>
                  <hr style={{ width: '100%', border: 'none', borderTop: '1px solid var(--line)', margin: '4px 0' }} />
                  <SidebarItem
                    icon={<Settings size={16} />}
                    title={t('common.settings')}
                    description={t('profile.printerPinDesc')}
                    active={activeTab === 'printer'}
                    onClick={() => setActiveTab('printer')}
                  />
                </>
              )}
            </SidebarGroup>
          ) : (
            <SidebarGroup title={t('profile.groupSettings')}>
              <SidebarItem
                icon={<Settings size={16} />}
                title={t('common.settings')}
                description={t('profile.printerPinDesc')}
                active={activeTab === 'printer'}
                onClick={() => setActiveTab('printer')}
              />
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
        onEdit={!isEditingDisabled ? () => {
          loadTemplateToEditor(selectedStrip);
          setSelectedStrip(null);
        } : undefined}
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
      <TemplateCreationWizard
        isOpen={isWizardOpen}
        onClose={() => setIsWizardOpen(false)}
        onOpenAdvanced={handleOpenAdvanced}
      />

      <AnimatePresence>
        {activeTab === 'printer' && isElectron() && !isSettingsUnlocked && (
          <PinLockOverlay
            mode={hasPinConfigured ? 'unlock' : 'setup'}
            pinLength={getSettingsPinLength()}
            onVerify={handleVerifyPin}
            onSetup={handleSetupPin}
            onCancel={() => {
              if (isElectronLocal) {
                navigate('/');
              } else {
                setActiveTab('profile');
              }
            }}
          />
        )}
      </AnimatePresence>
      <KioskWelcomeScreen
        isOpen={isPreviewingWelcome}
        isPreview
        settings={kioskSettings}
        onStart={() => setIsPreviewingWelcome(false)}
      />
      <KioskTermsScreen
        isOpen={isPreviewingTerms}
        isPreview
        settings={kioskSettings}
        onAccept={() => setIsPreviewingTerms(false)}
        onBack={() => setIsPreviewingTerms(false)}
      />
      <KioskPaymentScreen
        isOpen={isPreviewingPayment}
        isPreview
        settings={kioskSettings}
        onPaid={() => setIsPreviewingPayment(false)}
        onCancel={() => setIsPreviewingPayment(false)}
      />
    </AppShell>
  );
}

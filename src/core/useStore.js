import { create } from 'zustand';
import { DEFAULT_PRESET_ID, OUTPUT, SESSION_KEY, STORAGE_KEY, THEME_KEY, PRINTER_SETTINGS_KEY, CAMERA_SETTINGS_KEY, DEFAULT_CAMERA_SETTINGS, KIOSK_SETTINGS_KEY, DEFAULT_KIOSK_SETTINGS, EXPORT_SETTINGS_KEY, DEFAULT_EXPORT_SETTINGS, applyTheme, getCanvasPreset, getInitialTheme } from "./constants.js";
import { supabase } from '../utils/supabase.js';
import { useAuthStore } from '../store/authStore.js';
import { useTutorialStore } from '../store/tutorialStore.js';
import { isElectron } from './platform.js';

// Kiosk flow gate helpers
export function getFirstKioskGate(kioskSettings) {
  if (kioskSettings?.welcomeEnabled) return 'welcome';
  if (kioskSettings?.termsEnabled) return 'terms';
  if (kioskSettings?.paymentEnabled) return 'payment';
  return 'active';
}

export function getNextKioskGate(currentStep, kioskSettings) {
  const hasTimer = (Number(kioskSettings?.sessionDurationMinutes) || 0) > 0;
  if (currentStep === 'welcome') {
    if (kioskSettings?.termsEnabled) return 'terms';
    if (kioskSettings?.paymentEnabled) return 'payment';
    return hasTimer ? 'splash' : 'active';
  }
  if (currentStep === 'terms') {
    if (kioskSettings?.paymentEnabled) return 'payment';
    return hasTimer ? 'splash' : 'active';
  }
  if (currentStep === 'payment') {
    return hasTimer ? 'splash' : 'active';
  }
  return 'active';
}

// Utility to generate a unique ID
export function uid() {
  return Math.random().toString(36).substring(2, 9);
}

export function createDefaultTemplate() {
  return {
    id: "default-template",
    name: "Untitled",
    presetId: DEFAULT_PRESET_ID,
    dpi: 300,
    width: OUTPUT.width,
    height: OUTPUT.height,
    bleed: 2,
    frameImage: "",
    slots: [
      { id: uid(), name: "Slot 1", x: 62, y: 80, width: 478, height: 392, rotation: 0, radius: 0, fit: "cover", mirror: true },
      { id: uid(), name: "Slot 2", x: 62, y: 510, width: 478, height: 392, rotation: 0, radius: 0, fit: "cover", mirror: true },
      { id: uid(), name: "Slot 3", x: 62, y: 940, width: 478, height: 392, rotation: 0, radius: 0, fit: "cover", mirror: true },
      { id: uid(), name: "Slot 4", x: 62, y: 1370, width: 478, height: 300, rotation: 0, radius: 0, fit: "cover", mirror: true }
    ]
  };
}

export function normalizeTemplate(template) {
  const presetId = template.presetId || template.preset_id;
  const preset = getCanvasPreset(presetId);
  const slots = Array.isArray(template.slots) ? template.slots : [];
  return {
    ...template,
    presetId: presetId || preset.id,
    dpi: Number(template.dpi) || preset.dpi || 300,
    width: Number(template.width) || preset.width,
    height: Number(template.height) || preset.height,
    bleed: template.bleed !== undefined ? Number(template.bleed) : 2,
    frameImage: template.frameImage || template.frame_image_url || "",
    
    description: template.description || "",
    tags: template.tags || [],
    theme: template.theme || "General",
    colorStyle: template.color_style || "Light",
    photoCount: template.photoCount || slots.length || 3,

    slots: slots.map((slot, index) => ({
      id: slot.id || uid(),
      name: slot.name || `Slot ${index + 1}`,
      x: Number(slot.x) || 0,
      y: Number(slot.y) || 0,
      width: Number(slot.width) || 200,
      height: Number(slot.height) || 200,
      rotation: Number(slot.rotation) || 0,
      radius: Number(slot.radius) || 0,
      fit: slot.fit || "cover",
      mirror: slot.mirror == null ? true : Boolean(slot.mirror)
    }))
  };
}

function loadTemplate() {
  const fallback = createDefaultTemplate();
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved?.slots?.length ? normalizeTemplate(saved) : fallback;
  } catch {
    return fallback;
  }
}

async function deleteFromCloudinary(url) {
  try {
    if (!url) return;
    
    // Extract public ID from Cloudinary URL
    const matches = url.match(/\/upload\/(?:v\d+\/)?([^\s?#]+)\.[a-zA-Z0-9]+(?:[?#]|$)/);
    const publicId = matches ? matches[1] : null;
    if (!publicId) return;

    const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
    const apiKey = import.meta.env.VITE_CLOUDINARY_API_KEY;
    const apiSecret = import.meta.env.VITE_CLOUDINARY_API_SECRET;

    if (!cloudName || !apiKey || !apiSecret) {
      console.warn("Cloudinary credentials missing in .env, skipping Cloudinary deletion.");
      return;
    }

    const cryptoObj = window.crypto || globalThis.crypto;
    if (!cryptoObj || !cryptoObj.subtle) {
      console.error("Web Crypto API (crypto.subtle) is not available (requires secure context HTTPS or localhost). Cannot delete from Cloudinary.");
      return;
    }

    const timestamp = Math.round(new Date().getTime() / 1000);
    const stringToSign = `public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
    
    // Compute SHA-1 signature using Web Crypto API
    const utf8 = new TextEncoder().encode(stringToSign);
    const hashBuffer = await cryptoObj.subtle.digest('SHA-1', utf8);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const signature = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');

    const formData = new FormData();
    formData.append('public_id', publicId);
    formData.append('timestamp', timestamp);
    formData.append('api_key', apiKey);
    formData.append('signature', signature);

    await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`, {
      method: 'POST',
      body: formData
    });
  } catch (error) {
    console.error("Failed to delete from Cloudinary:", error);
  }
}

let toastTimeoutId = null;

export const useStore = create((set, get) => {
  const initialTemplate = loadTemplate();
  const initialTheme = getInitialTheme();
  applyTheme(initialTheme);

  return {
    template: initialTemplate,
    pastTemplates: [],
    futureTemplates: [],
    selectedSlotId: initialTemplate.slots[0]?.id || null,
    zoom: 0.42,
    pan: { x: 0, y: 0 },
    cameraStream: null,
    isKioskActive: false,
    kioskStep: 'none', // 'none' | 'welcome' | 'terms' | 'payment' | 'splash' | 'active'
    kioskSessionEndsAt: null,
    kioskSessionDurationMs: 0,
    kioskGraceUsed: false,
    booth: null,
    previewZoom: 0.44,
    theme: initialTheme,
    toast: { message: '', type: 'info', visible: false, id: null },
    printerSettings: (() => {
      try {
        return JSON.parse(localStorage.getItem(PRINTER_SETTINGS_KEY)) || { enabled: false, deviceName: '', copies: 1 };
      } catch { return { enabled: false, deviceName: '', copies: 1 }; }
    })(),
    cameraSettings: (() => {
      try {
        const saved = JSON.parse(localStorage.getItem(CAMERA_SETTINGS_KEY));
        return saved && typeof saved === 'object' ? { ...DEFAULT_CAMERA_SETTINGS, ...saved } : { ...DEFAULT_CAMERA_SETTINGS };
      } catch { return { ...DEFAULT_CAMERA_SETTINGS }; }
    })(),
    kioskSettings: (() => {
      try {
        const saved = JSON.parse(localStorage.getItem(KIOSK_SETTINGS_KEY));
        return saved && typeof saved === 'object' ? { ...DEFAULT_KIOSK_SETTINGS, ...saved } : { ...DEFAULT_KIOSK_SETTINGS };
      } catch { return { ...DEFAULT_KIOSK_SETTINGS }; }
    })(),
    exportSettings: (() => {
      try {
        const saved = JSON.parse(localStorage.getItem(EXPORT_SETTINGS_KEY));
        return saved && typeof saved === 'object' ? { ...DEFAULT_EXPORT_SETTINGS, ...saved } : { ...DEFAULT_EXPORT_SETTINGS };
      } catch { return { ...DEFAULT_EXPORT_SETTINGS }; }
    })(),
    likedTemplateIds: [],
    userRatings: {},

    fetchUserRatings: async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        
        const { data, error } = await supabase
          .from('template_ratings')
          .select('template_id, rating')
          .eq('user_id', user.id);
          
        if (!error && data) {
          const ratings = {};
          data.forEach(d => ratings[d.template_id] = d.rating);
          set({ userRatings: ratings });
        }
      } catch (err) {
        console.warn('Failed to fetch user ratings:', err);
      }
    },

    rateTemplate: async (templateId, rating) => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          get().showToast('Please log in to rate templates.', 'warning');
          return false;
        }

        // Optimistic update
        set(state => ({ 
          userRatings: { ...state.userRatings, [templateId]: rating } 
        }));

        const { error } = await supabase
          .from('template_ratings')
          .upsert({ 
            user_id: user.id, 
            template_id: templateId, 
            rating: rating,
            updated_at: new Date().toISOString()
          }, { onConflict: 'user_id, template_id' });
          
        if (error) throw error;
        return true;
      } catch (err) {
        get().fetchUserRatings(); // Revert on error
        get().showToast('Failed to save rating.', 'error');
        return false;
      }
    },

    fetchUserLikes: async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        
        const { data, error } = await supabase
          .from('template_likes')
          .select('template_id')
          .eq('user_id', user.id);
          
        if (!error && data) {
          set({ likedTemplateIds: data.map(d => d.template_id) });
        }
      } catch (err) {
        console.warn('Failed to fetch user likes:', err);
      }
    },

    toggleLike: async (templateId) => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          get().showToast('Please log in to like templates.', 'warning');
          return false;
        }

        const isLiked = get().likedTemplateIds.includes(templateId);
        
        if (isLiked) {
          set(state => ({ likedTemplateIds: state.likedTemplateIds.filter(id => id !== templateId) }));
        } else {
          set(state => ({ likedTemplateIds: [...state.likedTemplateIds, templateId] }));
        }

        if (isLiked) {
          await supabase.from('template_likes').delete().match({ user_id: user.id, template_id: templateId });
        } else {
          await supabase.from('template_likes').insert({ user_id: user.id, template_id: templateId });
        }
        
        return true;
      } catch (err) {
        get().fetchUserLikes();
        get().showToast('Failed to update like status.', 'error');
        return false;
      }
    },

    logTemplateEvent: async (templateId, eventType, metadata = {}) => {
      if (!templateId || templateId === 'default-template') return;
      try {
        // Only log if it's a valid UUID (i.e. cloud template)
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
        if (!uuidRegex.test(templateId)) return;

        const { data: { user } } = await supabase.auth.getUser();
        
        await supabase.from('template_events').insert({
          template_id: templateId,
          user_id: user?.id || null,
          event_type: eventType,
          metadata: metadata
        });
      } catch (err) {
        // Silently swallow errors as telemetry is not critical
        console.warn('Failed to log telemetry:', err);
      }
    },

    incrementUsage: async (templateId) => {
      if (!templateId || templateId === 'default-template') return;
      try {
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
        if (!uuidRegex.test(templateId)) return;
        await supabase.rpc('increment_template_usage', { t_id: templateId });
      } catch (err) {
        console.warn('Failed to increment usage:', err);
      }
    },

    fetchCreatorAnalytics: async (userId) => {
      if (!userId) return null;
      try {
        // Fetch all templates owned by the user
        const { data: templates, error: templatesErr } = await supabase
          .from('templates')
          .select('id, name, width, height, slots, usage_count, created_at, frame_image_url, like_count, average_rating, rating_count')
          .eq('owner_id', userId);
          
        if (templatesErr) throw templatesErr;

        if (!templates || templates.length === 0) {
          return { templates: [], timeline: [], totalTemplates: 0, totalUses: 0, totalLikes: 0 };
        }

        // Calculate total uses
        const totalUses = templates.reduce((sum, t) => sum + (t.usage_count || 0), 0);
        
        // Fetch total likes
        const templateIds = templates.map(t => t.id);
        const { data: likes, error: likesErr } = await supabase
          .from('template_likes')
          .select('template_id'); // We could filter by template_id in (templateIds), but let's just fetch and filter locally if not supported.
          
        let likesMap = {};
        let totalLikes = 0;
        if (!likesErr && likes) {
          const userTemplateLikes = likes.filter(l => templateIds.includes(l.template_id));
          totalLikes = userTemplateLikes.length;
          userTemplateLikes.forEach(l => {
            likesMap[l.template_id] = (likesMap[l.template_id] || 0) + 1;
          });
        }

        // Enhance templates with format and likes
        const enhancedTemplates = templates.map(t => {
          let format = 'Grid';
          if (t.type) {
            format = t.type.charAt(0).toUpperCase() + t.type.slice(1);
          } else if (t.width && t.height) {
            const ratio = t.width / t.height;
            if (ratio < 0.5) format = 'Strip';
            else if (ratio > 1.2) format = 'Landscape';
            else format = 'Grid';
          }
          return {
            ...t,
            processedFormat: format,
            likes_count: t.like_count !== undefined ? t.like_count : (likesMap[t.id] || 0),
            average_rating: t.average_rating || 0,
            rating_count: t.rating_count || 0
          };
        });

        // Fetch last 30 days of sessions for timeline
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        
        const { data: sessions, error: sessionsErr } = await supabase
          .from('template_sessions')
          .select('created_at')
          .in('template_id', templateIds)
          .gte('created_at', thirtyDaysAgo.toISOString());

        let timeline = [];
        if (!sessionsErr && sessions) {
          // Group by day
          const grouped = sessions.reduce((acc, session) => {
            const date = new Date(session.created_at);
            const dayStr = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
            acc[dayStr] = (acc[dayStr] || 0) + 1;
            return acc;
          }, {});

          // Fill last 30 days
          for (let i = 29; i >= 0; i--) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            const dayStr = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
            timeline.push({
              name: dayStr,
              Uses: grouped[dayStr] || 0
            });
          }
        }

        return {
          templates: enhancedTemplates,
          timeline,
          totalTemplates: templates.length,
          totalUses,
          totalLikes
        };
      } catch (err) {
        console.warn('Failed to fetch creator analytics:', err);
        return null;
      }
    },

    setTemplate: (template) => {
      set({ template });
      try {
        if (template && template.id !== 'default-template') {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(template));
        }
      } catch {
        // Ignore storage quota errors.
      }
    },
    fetchTemplateById: async (templateId) => {
      if (!templateId || templateId === 'default-template') return null;
      try {
        if (isElectron()) {
          const localTemplates = await window.electronAPI.templates.list();
          const localMatch = localTemplates.find((t) => t.id === templateId);
          if (localMatch) {
            const normalized = normalizeTemplate(localMatch);
            get().setTemplate(normalized);
            return normalized;
          }
        }
        const { data, error } = await supabase
          .from('templates')
          .select('*')
          .eq('id', templateId)
          .maybeSingle();
        if (!error && data) {
          const normalized = normalizeTemplate(data);
          get().setTemplate(normalized);
          return normalized;
        }
      } catch (err) {
        console.warn('Failed to fetch template by ID:', err);
      }
      return null;
    },
    setSelectedSlotId: (id) => set({ selectedSlotId: id }),
    setZoom: (zoom) => set({ zoom }),
    setPan: (pan) => set({ pan }),
    setCameraStream: (stream) => set({ cameraStream: stream }),
    setBooth: (booth) => set({ booth }),
    setPreviewZoom: (previewZoom) => set({ previewZoom }),
    setTheme: (theme) => {
      const nextTheme = theme === 'dark' ? 'dark' : 'light';
      set({ theme: nextTheme });
      try {
        localStorage.setItem(THEME_KEY, nextTheme);
      } catch {
        // Ignore storage failures.
      }
      applyTheme(nextTheme);
    },
    toggleTheme: () => {
      const nextTheme = get().theme === 'dark' ? 'light' : 'dark';
      get().setTheme(nextTheme);
    },

    showToast: (message, type = 'info') => {
      set({ toast: { message, type, visible: true, id: Date.now() } });
      
      if (toastTimeoutId) {
        clearTimeout(toastTimeoutId);
      }
      
      toastTimeoutId = setTimeout(() => {
        set((state) => ({ ...state, toast: { ...state.toast, visible: false } }));
        toastTimeoutId = null;
      }, 5000);
    },

    setPrinterSettings: (settings) => {
      set({ printerSettings: settings });
      try {
        localStorage.setItem(PRINTER_SETTINGS_KEY, JSON.stringify(settings));
      } catch {}
    },

    setCameraSettings: (settings) => {
      const merged = { ...DEFAULT_CAMERA_SETTINGS, ...settings };
      set({ cameraSettings: merged });
      try {
        localStorage.setItem(CAMERA_SETTINGS_KEY, JSON.stringify(merged));
      } catch {}
    },

    setKioskSettings: (settings) => {
      const merged = { ...DEFAULT_KIOSK_SETTINGS, ...settings };
      set({ kioskSettings: merged });
      try {
        localStorage.setItem(KIOSK_SETTINGS_KEY, JSON.stringify(merged));
      } catch {}
    },

    // Another window may have applied a dashboard branding command into shared storage
    syncKioskSettingsFromStorage: () => {
      try {
        const saved = JSON.parse(localStorage.getItem(KIOSK_SETTINGS_KEY));
        if (!saved || typeof saved !== 'object') return;
        const merged = { ...DEFAULT_KIOSK_SETTINGS, ...saved };
        if (JSON.stringify(get().kioskSettings) === JSON.stringify(merged)) return;
        set({ kioskSettings: merged });
      } catch {}
    },

    setIsKioskActive: (active) => {
      const isActive = Boolean(active);
      set({ isKioskActive: isActive });
      useTutorialStore.getState().setKioskSessionMode(isActive);
    },
    setKioskStep: (step) => set({ kioskStep: step }),
    setKioskSessionEndsAt: (endsAt) => set({ kioskSessionEndsAt: endsAt }),
    setKioskGraceUsed: (used) => set({ kioskGraceUsed: Boolean(used) }),
    startKioskSessionTimer: () => {
      const minutes = Number(get().kioskSettings?.sessionDurationMinutes) || 0;
      if (minutes <= 0) {
        set({ kioskSessionEndsAt: null, kioskSessionDurationMs: 0, kioskGraceUsed: false });
        return;
      }
      const durationMs = minutes * 60 * 1000;
      set({
        kioskSessionEndsAt: Date.now() + durationMs,
        kioskSessionDurationMs: durationMs,
        kioskGraceUsed: false
      });
    },
    extendKioskSessionTimer: (extraMinutes = 2) => {
      const addMs = Math.max(0, Number(extraMinutes) || 0) * 60 * 1000;
      if (addMs <= 0) return;
      const { kioskSessionEndsAt, kioskSessionDurationMs } = get();
      const base = kioskSessionEndsAt && kioskSessionEndsAt > Date.now() ? kioskSessionEndsAt : Date.now();
      set({
        kioskSessionEndsAt: base + addMs,
        kioskSessionDurationMs: Math.max(kioskSessionDurationMs, base + addMs - Date.now()),
        kioskGraceUsed: false
      });
    },
    clearKioskSessionTimer: () => set({
      kioskSessionEndsAt: null,
      kioskSessionDurationMs: 0,
      kioskGraceUsed: false
    }),
    resetKioskSessionToStart: () => {
      const { cameraStream, kioskSettings } = get();
      if (cameraStream) {
        cameraStream.getTracks().forEach((track) => track.stop());
      }
      clearFinalSession();
      useTutorialStore.getState().resetForKioskSession();
      const nextStep = getFirstKioskGate(kioskSettings);
      const minutes = Number(kioskSettings?.sessionDurationMinutes) || 0;
      const autoStartTimer = nextStep === 'active' && minutes > 0;
      set({
        cameraStream: null,
        booth: null,
        liveSessionClips: {},
        liveSessionStrip: null,
        liveSessionGif: null,
        kioskStep: nextStep,
        kioskSessionEndsAt: autoStartTimer ? Date.now() + minutes * 60 * 1000 : null,
        kioskSessionDurationMs: autoStartTimer ? minutes * 60 * 1000 : 0,
        kioskGraceUsed: false
      });
    },

    setExportSettings: (settings) => {
      const merged = { ...DEFAULT_EXPORT_SETTINGS, ...settings };
      set({ exportSettings: merged });
      try {
        localStorage.setItem(EXPORT_SETTINGS_KEY, JSON.stringify(merged));
      } catch {}
    },

    resetTemplate: () => {
      localStorage.removeItem(STORAGE_KEY);
      const template = createDefaultTemplate();
      set({ template, selectedSlotId: template.slots[0]?.id || null });
    },

    saveTemplateQuietly: () => {
      const current = get().template;
      const toSave = { ...current, isLocallySaved: true };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
    },

    commitTemplate: () => {
      set((state) => {
        const past = [...state.pastTemplates, structuredClone(state.template)];
        if (past.length > 50) past.shift();
        return {
          pastTemplates: past,
          futureTemplates: []
        };
      });
    },

    undo: () => {
      set((state) => {
        if (state.pastTemplates.length === 0) return state;
        const previous = state.pastTemplates[state.pastTemplates.length - 1];
        const newPast = state.pastTemplates.slice(0, -1);
        return {
          template: previous,
          pastTemplates: newPast,
          futureTemplates: [structuredClone(state.template), ...state.futureTemplates]
        };
      });
      get().saveTemplateQuietly();
    },

    redo: () => {
      set((state) => {
        if (state.futureTemplates.length === 0) return state;
        const next = state.futureTemplates[0];
        const newFuture = state.futureTemplates.slice(1);
        return {
          template: next,
          pastTemplates: [...state.pastTemplates, structuredClone(state.template)],
          futureTemplates: newFuture
        };
      });
      get().saveTemplateQuietly();
    },

    getSelectedSlot: () => {
      const { template, selectedSlotId } = get();
      return template.slots.find((slot) => slot.id === selectedSlotId) || null;
    },

    createBoothSession: () => {
      const { booth, template } = get();
      if (!booth) {
        const newBooth = {
          id: uid(),
          currentIndex: 0,
          captures: template.slots.map(() => null),
          countdownTimer: null,
          countdownCancel: null
        };
        set({ booth: newBooth });
        return newBooth;
      }
      return booth;
    },

    stopCameraStream: () => {
      const { cameraStream } = get();
      if (cameraStream) {
        cameraStream.getTracks().forEach((track) => track.stop());
        set({ cameraStream: null });
      }
    },

    fetchTemplates: async (userId) => {
      try {
        if (isElectron()) {
          const localTemplates = await window.electronAPI.templates.list();
          const normalizedLocal = localTemplates.map(normalizeTemplate);
          
          if (userId && userId !== 'local') {
            // Merge with cloud templates for this user
            const { data, error } = await supabase
              .from('templates')
              .select(`*, profiles!templates_owner_id_fkey(display_name)`)
              .eq('owner_id', userId)
              .order('created_at', { ascending: false });
              
            if (!error && data) {
              const cloudTemplates = data.map(t => {
                const tNormalized = { ...t };
                tNormalized.creator_name = t.profiles?.display_name || 'Unknown User';
                return normalizeTemplate(tNormalized);
              });
              
              const merged = [...normalizedLocal];
              const localIds = new Set(normalizedLocal.map(t => t.id));
              const localCloudIds = new Set(normalizedLocal.map(t => t.cloud_id).filter(Boolean));
              
              cloudTemplates.forEach(ct => {
                if (!localIds.has(ct.id) && !localCloudIds.has(ct.id)) {
                  merged.push(ct);
                }
              });
              
              merged.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
              return { success: true, data: merged };
            }
          }
          
          return { success: true, data: normalizedLocal };
        }

        let query = supabase
          .from('templates')
          .select(`
            *,
            profiles!templates_owner_id_fkey(display_name)
          `)
          .order('created_at', { ascending: false });

        if (userId) {
          query = query.eq('owner_id', userId);
        }

        const { data, error } = await query;
        if (error) throw error;

        // Map data to the normalized format, including creator_name from profiles
        const templates = data.map(t => {
          const tNormalized = { ...t };
          tNormalized.creator_name = t.profiles?.display_name || 'Unknown User';
          return normalizeTemplate(tNormalized);
        });

        return { success: true, data: templates };
      } catch (error) {
        return { success: false, error: error.message };
      }
    },

    fetchCloudTemplates: async () => {
      try {
        let query = supabase
          .from('templates')
          .select(`
            *,
            profiles!templates_owner_id_fkey(display_name)
          `)
          .order('created_at', { ascending: false });

        const { data, error } = await query;
        if (error) throw error;

        const templates = data.map(t => {
          const tNormalized = { ...t };
          tNormalized.creator_name = t.profiles?.display_name || 'Unknown User';
          return normalizeTemplate(tNormalized);
        });

        return { success: true, data: templates };
      } catch (error) {
        return { success: false, error: error.message };
      }
    },

    uploadTemplateToCloud: async (template) => {
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) {
          return { success: false, error: 'You must be logged in to upload to the cloud.' };
        }
        
        let publicUrl = template.frameImage || template.frame_image_url || null;
        
        if (publicUrl && publicUrl.startsWith('data:')) {
          const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
          const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;
          if (!cloudName || !uploadPreset) return { success: false, error: "Cloudinary credentials missing" };
          
          const formData = new FormData();
          formData.append('file', publicUrl);
          formData.append('upload_preset', uploadPreset);
          formData.append('folder', `ibooth/templates/${user.id}`);
          
          const uploadRes = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
            method: 'POST', body: formData,
          });
          
          if (!uploadRes.ok) throw new Error("Cloudinary Upload Error");
          const uploadData = await uploadRes.json();
          publicUrl = uploadData.secure_url || uploadData.url;
        }
        
        const toSave = {
          id: template.id,
          owner_id: user.id,
          name: template.name,
          preset_id: template.presetId,
          dpi: template.dpi,
          width: template.width,
          height: template.height,
          slots: template.slots,
          frame_image_url: publicUrl,
          description: template.description,
          tags: template.tags,
          theme: template.theme,
          color_style: template.colorStyle,
          updated_at: new Date().toISOString(),
          created_at: template.created_at || new Date().toISOString()
        };
        
        const { data, error } = await supabase.from('templates').upsert(toSave, { onConflict: 'id' }).select().single();
        if (error) throw new Error(error.message);
        
        if (isElectron()) {
          await window.electronAPI.templates.delete(template.id);
          return { success: true, data: normalizeTemplate(data) };
        }
        
        return { success: true, data: normalizeTemplate(data) };
      } catch (error) {
        return { success: false, error: error.message };
      }
    },

    saveTemplate: async (template, userId, frameFile = null) => {
      try {
        if (isElectron()) {
          const isCloudTemplate = template.is_cloud || (template.owner_id && template.owner_id !== 'local');
          if (!isCloudTemplate) {
            const finalId = !template.id || template.id === 'default-template' ? crypto.randomUUID() : template.id;
            const toSave = {
              ...template,
              id: finalId,
              owner_id: 'local',
              dirtyForDash: true,
              updated_at: new Date().toISOString()
            };
            if (!toSave.created_at) toSave.created_at = new Date().toISOString();
            
            const savedData = await window.electronAPI.templates.save(toSave);
            const savedTemplate = normalizeTemplate(savedData);
            get().setTemplate(savedTemplate);
            get().saveTemplateQuietly();
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('ibooth:local-templates-changed'));
            }
            return { success: true, data: savedTemplate };
          }
        }

        const {
          data: { user },
          error: authError
        } = await supabase.auth.getUser();

        if (authError || !user) {
          return { success: false, error: 'You must be logged in to save to the cloud.' };
        }
        
        const ownerId = user.id;

        let publicUrl = template.frameImage || template.frame_image_url || null;
        
        // If the publicUrl is a Base64 string, it's a new upload. Upload it to Cloudinary!
        if (publicUrl && publicUrl.startsWith('data:')) {
          const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
          const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;
          
          if (!cloudName || !uploadPreset) {
            return { success: false, error: "Cloudinary credentials missing in .env" };
          }
 
          const formData = new FormData();
          formData.append('file', publicUrl);
          formData.append('upload_preset', uploadPreset);
          formData.append('folder', `ibooth/templates/${ownerId}`);
 
          const uploadRes = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
            method: 'POST',
            body: formData,
          });
 
          if (!uploadRes.ok) {
            const errData = await uploadRes.json();
            return { success: false, error: `Cloudinary Upload Error: ${errData.error?.message || uploadRes.statusText}` };
          }
 
          const uploadData = await uploadRes.json();
          // Use the secure Cloudinary URL
          publicUrl = uploadData.secure_url || uploadData.url;
          
          if (!publicUrl) {
            return { success: false, error: "Cloudinary upload succeeded but no URL was returned." };
          }
        }
 
        // If the template belongs to someone else, we must save it as a new template (remix)
        const isNotOwner = user?.id && (!template.owner_id || template.owner_id !== user.id);
        const finalId = (template.id === 'default-template' || isNotOwner) ? crypto.randomUUID() : template.id;



        const toSave = {
          id: finalId,
          owner_id: ownerId,
          name: template.name,
          preset_id: template.presetId,
          dpi: template.dpi,
          width: template.width,
          height: template.height,
          slots: template.slots,
          frame_image_url: publicUrl,
          description: template.description,
          tags: template.tags,
          theme: template.theme,
          color_style: template.colorStyle,
          updated_at: new Date().toISOString()
        };

        if (template.created_at && !isNotOwner) {
          toSave.created_at = template.created_at;
        }

        const { data, error } = await supabase
          .from('templates')
          .upsert(toSave, { onConflict: 'id' })
          .select()
          .single();

        if (error) return { success: false, error: 'DATABASE_ERROR: ' + error.message };

        const currentUser = useAuthStore.getState().user;
        const savedData = { ...data, creator_name: currentUser?.name || 'Unknown User' };

        const savedTemplate = normalizeTemplate(savedData);
        get().setTemplate(savedTemplate);
        get().saveTemplateQuietly();
        
        return { success: true, data: savedTemplate };
      } catch (error) {
        return { success: false, error: error.message };
      }
    },

      deleteTemplate: async (templateId, userId) => {
        if (!templateId || templateId === 'default-template') return { success: false, error: 'Invalid template ID' };
        try {
          if (isElectron()) {
            const localTemplates = await window.electronAPI.templates.list();
            const isLocal = localTemplates.some(t => t.id === templateId);
            if (isLocal) {
              await window.electronAPI.templates.delete(templateId);
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('ibooth:local-templates-changed'));
              }
              return { success: true };
            }
          }

         // Fetch the template first to get its frame_image_url
         const { data: templateData, error: fetchError } = await supabase
           .from('templates')
           .select('frame_image_url')
           .eq('id', templateId)
           .maybeSingle();

         if (!fetchError && templateData?.frame_image_url) {
           // Delete from Cloudinary (triggers asynchronously so database delete is not blocked)
           deleteFromCloudinary(templateData.frame_image_url);
         }

         const { error } = await supabase
           .from('templates')
           .delete()
           .eq('id', templateId);
           
         if (error) throw error;
         return { success: true };
       } catch (error) {
         return { success: false, error: error.message };
       }
     },

    // In-memory Live Photo session media (never persisted to localStorage)
    sessionMedia: {
      sessionId: null,
      template: null,
      stillCaptures: [],
      liveClips: [],
      livePreviewFrames: [],
      livePreviewSize: null,
      liveReelPreviewFrames: [],
      liveReelPreviewSize: null,
      stillStripBlob: null,
      liveVideoBlob: null,
      liveReelBlob: null,
      loopGifBlob: null,
      shareInfo: null,
    },
    setSessionMedia: (patch) => set((state) => ({
      sessionMedia: { ...state.sessionMedia, ...patch },
    })),
    clearSessionMedia: () => set({
      sessionMedia: {
        sessionId: null,
        template: null,
        stillCaptures: [],
        liveClips: [],
        livePreviewFrames: [],
        livePreviewSize: null,
        liveReelPreviewFrames: [],
        liveReelPreviewSize: null,
        stillStripBlob: null,
        liveVideoBlob: null,
        liveReelBlob: null,
        loopGifBlob: null,
        shareInfo: null,
      },
    }),
  };
});

export function loadFinalSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY)) || {};
  } catch {
    return {};
  }
}

export function storeFinalSession(payload) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(payload));
}

export function clearFinalSession() {
  try {
    const existing = loadFinalSession();
    if (existing?.image && typeof existing.image === 'string' && existing.image.startsWith('blob:')) {
      URL.revokeObjectURL(existing.image);
    }
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage failures.
  }
}
